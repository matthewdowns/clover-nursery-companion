"""The real Home Assistant beside a simulated Clover that runs the real firmware."""

from collections.abc import Awaitable, Callable, Generator
from datetime import timedelta
from ipaddress import ip_address
import os
from pathlib import Path
import subprocess
import sys
from typing import Any

import pytest
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)
from web_test import Clover

from custom_components.clover.const import DOMAIN
from homeassistant.const import ATTR_ENTITY_ID, CONF_API_KEY, CONF_HOST
from homeassistant.core import HomeAssistant
from homeassistant.helpers.service_info.zeroconf import ZeroconfServiceInfo
from homeassistant.util import dt as dt_util

ROOT = Path(__file__).resolve().parents[3]
EVERYTHING = [
    "room",
    "care",
    "lights",
    "breast",
    "bottle",
    "tube",
    "solids",
    "pump",
    "diaper",
    "sleep",
    "medicine",
    "temperature",
    "bath",
    "tummy",
    "note",
    "custom",
]


class Family:
    """A Clover at home, and Robin's phone, which is a parent's."""

    def __init__(self, program: str, folder: Path) -> None:
        """Set Clover up."""
        self.clover = Clover(program, folder)
        self._done = 0
        self.happen("!wait 3", "!ntp")  # Until it's on Wi-Fi and knows the time
        join = {"code": self.clover.code(), "name": "Robin's phone"}
        _, headers, _ = self.clover.ask("POST", "/api/v2/join", body=join)
        self.phone = {"Cookie": headers["set-cookie"].split(";")[0]}

    @property
    def host(self) -> str:
        """Clover's address."""
        return self.clover.host

    def happen(self, *lines: str) -> None:
        """Let something happen in the simulator, and wait until it has."""
        self._done += 1
        for line in (*lines, f"!lookup done-{self._done}"):
            self.clover.type(line)
        self.clover.said(rf"done-{self._done} is")

    def unplug(self) -> None:
        """Cut Clover's power."""
        self.clover.type("!reset power")
        self.clover.process.wait()

    def plug_in(self, *, elsewhere: bool = False) -> None:
        """Give it power again, perhaps with another address from the router."""
        if elsewhere:
            self.clover = Clover(self.clover.program, None, after=self.clover)
        else:
            self.clover.boot(self.clover)

    def ask(self, method: str, path: str, body: Any = None) -> dict[str, Any]:
        """Ask Clover something from Robin's phone."""
        status, _, reply = self.clover.ask(method, f"/api/v2/{path}", self.phone, body)
        assert status == 200, (path, reply)
        return reply

    def key(self, *may: str) -> str:
        """Make a key for Home Assistant that may do this, or everything."""
        wish = {"name": "Home Assistant", "may": may or EVERYTHING}
        return self.ask("POST", "access/key", wish)["key"]

    def phones(self) -> dict[str, int]:
        """The numbers of the phones and keys that Clover knows, by their names."""
        return {
            one["name"]: one["phone"] for one in self.ask("GET", "access")["phones"]
        }

    def log(self) -> list[dict[str, Any]]:
        """What's in the log, newest first."""
        return self.ask("GET", "entries")["entries"]

    def write(self, *entries: dict[str, Any]) -> None:
        """Log something from Robin's phone, that began some seconds ago."""
        now = self.ask("GET", "now")["utc"]
        count = len(self.log())
        changes = []
        for number, entry in enumerate(entries, start=count + 1):
            at = now - entry.pop("ago", 0)
            if "took" in entry:
                entry["end"] = at + entry.pop("took")
            entry = {"id": f"{0x10000 + number:016x}", "at": at, **entry}
            changes.append({"op": "create", "entry": entry})
        for result in self.ask("POST", "changes", {"changes": changes})["results"]:
            assert result["result"] == "saved", result

    def announced(self) -> ZeroconfServiceInfo:
        """What Home Assistant hears from Clover on the network."""
        said = self.clover.said(r"announces (_clover\._tcp) with id=(\S+)")
        return ZeroconfServiceInfo(
            ip_address=ip_address("127.0.0.1"),
            ip_addresses=[ip_address("127.0.0.1")],
            port=self.clover.port,
            hostname="clover.local.",
            type=f"{said[1]}.local.",
            name=f"clover.{said[1]}.local.",
            properties={"id": said[2]},
        )


@pytest.fixture(scope="session")
def simulator(tmp_path_factory: pytest.TempPathFactory) -> str:
    """The simulated Clover's program. CLOVER_SIM names one that's compiled already."""
    if program := os.environ.get("CLOVER_SIM"):
        return program
    build = [sys.executable, ROOT / "tools/v2.py", "sim", "--build"]
    folder = tmp_path_factory.mktemp("sim")
    said = subprocess.check_output([*build, folder], text=True)
    return said.strip().splitlines()[-1]


@pytest.fixture
def family(simulator: str, tmp_path: Path, socket_enabled: None) -> Generator[Family]:
    """A family with a Clover of its own."""
    family = Family(simulator, tmp_path)
    yield family
    family.clover.close()


@pytest.fixture(autouse=True)
def _custom_integrations(enable_custom_integrations: None) -> None:
    """Let Home Assistant find the integration in this repository."""


@pytest.fixture
def connect(
    hass: HomeAssistant, family: Family
) -> Callable[..., Awaitable[MockConfigEntry]]:
    """Connect the family's Clover with a key that may do this, or everything."""

    async def connect(*may: str) -> MockConfigEntry:
        entry = MockConfigEntry(
            domain=DOMAIN,
            title="Clover",
            unique_id=family.ask("GET", "hello")["storeId"],
            data={CONF_HOST: family.host, CONF_API_KEY: family.key(*may)},
        )
        entry.add_to_hass(hass)
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
        return entry

    return connect


@pytest.fixture
def later(hass: HomeAssistant) -> Callable[[], Awaitable[None]]:
    """Let Home Assistant ask Clover again, as it does twice a minute."""

    async def later() -> None:
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=31))
        await hass.async_block_till_done(wait_background_tasks=True)

    return later


@pytest.fixture
def press(hass: HomeAssistant) -> Callable[[str], Awaitable[None]]:
    """Press one of Clover's buttons in Home Assistant."""

    async def press(name: str) -> None:
        button = {ATTR_ENTITY_ID: f"button.clover_{name}"}
        await hass.services.async_call("button", "press", button, blocking=True)

    return press
