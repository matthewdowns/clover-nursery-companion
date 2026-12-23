"""Hears from Clover how things are, and tells it what happened."""

import asyncio
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime, timedelta
from operator import itemgetter
from secrets import token_hex
from time import time
from typing import Any, NamedTuple, override

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_API_KEY, CONF_HOST
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import (
    ConfigEntryAuthFailed,
    HomeAssistantError,
    ServiceValidationError,
)
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util

from .api import CloverAuthError, CloverClient, CloverConnectionError, CloverError
from .const import DOMAIN, LOGGER

UPDATE_INTERVAL = timedelta(seconds=30)

# How long to go on trying after somebody pressed a button. A restart takes a few seconds.
PATIENCE = 20

# Older than this, a reading isn't how the room is now.
READING_FRESH = 120

# After this long, somebody forgot to write down what came next.
ASLEEP_AT_MOST = 14 * 3600
AWAKE_AT_MOST = 12 * 3600

type CloverConfigEntry = ConfigEntry[CloverCoordinator]
type Changes = list[dict[str, Any]]


class Sleep(NamedTuple):
    """Asleep or awake, and since when."""

    asleep: bool
    since: datetime


@dataclass(frozen=True, kw_only=True)
class CloverData:
    """What Clover said. It leaves out of `now` what the key may not see."""

    version: str
    utc: int
    may: frozenset[str]
    now: dict[str, Any]

    def has_reading(self, name: str) -> bool:
        """Say whether Clover has the sensor for this."""
        return bool(self.now["room"][name]["quality"] != "missing")

    def reading(self, name: str) -> float | None:
        """Return a reading, unless it's missing, still warming up or old."""
        reading = self.now["room"][name]
        if reading["quality"] not in ("good", "reduced"):
            return None
        value: float = reading["value"]
        return value if reading["age"] <= READING_FRESH else None

    def last(self, what: str) -> dict[str, Any] | None:
        """Return the last feed, diaper or sleep."""
        last: dict[str, Any] | None = self.now["last"][what]
        return last

    def running(self, *kinds: str) -> dict[str, Any] | None:
        """Return what the first child is in the middle of."""
        for entry in self.now["running"]:
            if entry["kind"] in kinds and 1 in entry.get("child", [1]):
                return dict(entry)
        return None

    @property
    def sleep(self) -> Sleep | None:
        """Return asleep or awake, or None if nobody can say. One twin's sleep counts."""
        asleep = [entry for entry in self.now["running"] if entry["kind"] == "sleep"]
        last = max(asleep, key=itemgetter("at"), default=self.last("sleep"))
        if not last:
            return None
        since = last["at"] if asleep else last.get("end")
        if since is None or self.utc - since > (
            ASLEEP_AT_MOST if asleep else AWAKE_AT_MOST
        ):
            return None
        return Sleep(bool(asleep), dt_util.utc_from_timestamp(since))

    @property
    def flowers(self) -> dict[str, dict[str, Any]]:
        """Return the flower lamps by their side."""
        flowers: dict[str, dict[str, Any]] = self.now["lights"]["flowers"]
        return flowers


def new_entry(kind: str, at: int, **fields: Any) -> dict[str, Any]:
    """Return the change that adds an entry to the log."""
    local = dt_util.as_local(dt_util.utc_from_timestamp(at))
    zone = (local.utcoffset() or timedelta()) // timedelta(minutes=1)
    entry = {"id": token_hex(8), "kind": kind, "at": at, "zone": zone, **fields}
    return {"op": "create", "entry": entry}


@contextmanager
def in_words() -> Iterator[None]:
    """Turn Clover's errors into ones that Home Assistant shows to people."""
    try:
        yield
    except CloverConnectionError as error:
        raise HomeAssistantError(
            translation_domain=DOMAIN, translation_key="out_of_reach"
        ) from error
    except CloverError as error:
        raise HomeAssistantError(
            translation_domain=DOMAIN,
            translation_key="said_no",
            translation_placeholders={"say": str(error)},
        ) from error


class CloverCoordinator(DataUpdateCoordinator[CloverData]):
    """Asks Clover how things are twice a minute, and at once after a button."""

    config_entry: CloverConfigEntry

    def __init__(self, hass: HomeAssistant, entry: CloverConfigEntry) -> None:
        """Remember which Clover this is about."""
        super().__init__(
            hass,
            LOGGER,
            config_entry=entry,
            name=entry.title,
            update_interval=UPDATE_INTERVAL,
        )
        self.client = CloverClient(
            async_get_clientsession(hass),
            entry.data[CONF_HOST],
            entry.data[CONF_API_KEY],
        )
        self.diaper: dict[str, Any] | None = None  # The last one logged from here

    @override
    async def _async_update_data(self) -> CloverData:
        """Ask for what the key may see."""
        try:
            hello = await self.client.hello()
            may = frozenset(hello["you"]["may"])
            now = {}
            if may & {"room", "care"}:
                now = await self.client.now()
            elif "lights" in may:
                now = {"lights": await self.client.lights()}
        except CloverAuthError as error:
            raise ConfigEntryAuthFailed(
                translation_domain=DOMAIN, translation_key="signed_out"
            ) from error
        except CloverError as error:
            raise UpdateFailed(
                translation_domain=DOMAIN,
                translation_key="out_of_reach",
                retry_after=error.retry_after,
            ) from error

        if self.data and (may, hello["version"]) != (self.data.may, self.data.version):
            # Somebody changed what's ticked for the key, or updated Clover.
            self.hass.config_entries.async_schedule_reload(self.config_entry.entry_id)
            return self.data
        return CloverData(
            version=hello["version"], utc=hello["utc"] or int(time()), may=may, now=now
        )

    async def async_log(self, changes: Callable[[CloverCoordinator], Changes]) -> None:
        """Log what follows from how things are right now, and show it at once."""
        until = self.hass.loop.time() + PATIENCE
        await self.async_refresh()
        while not self.last_update_success:
            if self.hass.loop.time() > until:
                raise HomeAssistantError(
                    translation_domain=DOMAIN, translation_key="out_of_reach"
                ) from self.last_exception
            await asyncio.sleep(2)
            await self.async_refresh()

        if not (wanted := changes(self)):
            return
        with in_words():
            results = await self.client.change(wanted)
        await self.async_refresh()
        for result in results:
            if result["result"] not in ("saved", "same"):
                field = result.get("field", "")
                raise ServiceValidationError(
                    translation_domain=DOMAIN,
                    translation_key=(
                        "not_ticked" if field == "kind" else result["result"]
                    ),
                    translation_placeholders={"field": field},
                )
            if result["entry"]["kind"] == "diaper":
                self.diaper = result["entry"]
