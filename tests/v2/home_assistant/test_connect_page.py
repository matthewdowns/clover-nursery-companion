"""Every recipe in docs/v2/connect.md, just as it's written there."""

from collections.abc import Awaitable, Callable
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from textwrap import dedent
from time import strftime
from typing import Any

from conftest import ROOT, Family
import pytest
from pytest_homeassistant_custom_component.common import async_mock_service
import yaml

from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component

PAGE = (ROOT / "docs/v2/connect.md").read_text(encoding="utf-8")
BY_VOICE = ("breast", "bottle", "diaper", "sleep", "care")
# Clover's app reading a copy. It gives the number of versions, or false if anything is wrong with the file.
READ = """
import { readFileSync } from 'node:fs'
const { readBackup } = await import(process.argv[1])
const { ok, file } = await readBackup(new Blob([readFileSync(process.argv[2])]))
console.log(ok && !file.trouble && !file.unreadable && file.versions.length)
"""

needs_node = pytest.mark.skipif(not shutil.which("node"), reason="needs Node.js")


def blocks(language: str) -> list[str]:
    """The page's blocks of code."""
    fenced = rf"^ *```{language}\n(.*?)^ *```$"
    return [dedent(text) for text in re.findall(fenced, PAGE, re.MULTILINE | re.DOTALL)]


def table(first: str) -> list[list[str]]:
    """The rows of the table whose first column has this heading."""
    rows = re.search(rf"^ *\| {first} \|.*\n.*\n((?: *\|.*\n)+)", PAGE, re.MULTILINE)
    assert rows, first
    return [
        [cell.strip() for cell in row.strip().strip("|").split("|")]
        for row in rows[1].splitlines()
    ]


# ---- An iPhone, by the steps on the page ----


def filled(fields: str, **variables: Any) -> dict[str, Any]:
    """What Get Contents of URL makes of the fields on the page."""
    body: dict[str, Any] = {}
    inside: list[Any] = [body]
    for line in fields.splitlines():
        field = re.fullmatch(r"( *)(Item \d|\S+) +([A-Z][a-z]+)(?: +(\S.*))?", line)
        assert field, line
        indent, key, kind, text = field.groups()
        value: Any = {"Array": [], "Dictionary": {}, "Text": text}.get(kind)
        if kind != "Text" and text:
            value = json.loads(
                re.sub(r"\[(.+?)\]", lambda m: str(variables[m[1]]), text)
            )
        elif text:
            value = re.sub(r"\[(.+?)\]", lambda m: str(variables[m[1]]), text)
        del inside[len(indent) // 2 + 1 :]
        if isinstance(inside[-1], list):
            inside[-1].append(value)
        else:
            inside[-1][key] = value
        inside.append(value)
    return body


def found(reply: dict[str, Any], path: str) -> Any:
    """What Get Dictionary Value finds."""
    value: Any = reply
    for key in path.split("."):
        value = value.get(key) if value else None
    return "" if value is None else value


class IPhone:
    """An iPhone that sends what the page's shortcuts send, by curl."""

    def __init__(self, family: Family, *may: str) -> None:
        """Take a new key."""
        self.key = family.key(*may)
        self.host = family.host

    def ask(self, path: str, *curl: str) -> str:
        """Get Contents of URL."""
        address = f"http://clover.local/api/v2/{path}"
        assert f"`{address}`" in PAGE
        address = address.replace("clover.local", self.host)
        return subprocess.check_output(["curl", "-s", *curl, address], text=True)

    def get(self, path: str) -> dict[str, Any]:
        """Ask with the key."""
        return json.loads(self.ask(path, "-H", f"Authorization: Bearer {self.key}"))

    def send(self, fields: str, **variables: Any) -> bool:
        """Send the fields. Afterwards, If Text contains `saved`."""
        said = self.ask(
            "changes",
            *("-X", "POST"),
            *("-H", f"Authorization: Bearer {self.key}"),
            *("-H", "X-Clover: 1"),
            *("-H", "Content-Type: application/json"),
            *("-d", json.dumps(filled(fields, **variables))),
        )
        return "saved" in said


WET, AWAKE, LEFT = (one for one in blocks("text") if one.startswith("changes "))


def test_the_first_shortcut(family) -> None:
    """Hey Siri, wet diaper."""
    phone = IPhone(family, "diaper")
    utc = json.loads(phone.ask("hello"))["utc"]
    assert phone.send(WET, **{"Dictionary Value": utc})
    (entry,) = family.log()
    assert (entry["kind"], entry["d"]) == ("diaper", {"what": "wet"})
    assert (entry["at"], entry["source"]) == (utc, "shortcut")
    # The same tap once more
    assert not phone.send(WET, **{"Dictionary Value": utc})
    assert len(family.log()) == 1


@pytest.mark.parametrize(
    ("kind", "inside", "beside"),
    [pytest.param(*row[1:], id=row[0]) for row in table("Shortcut")],
)
def test_its_copies(family, kind: str, inside: str, beside: str) -> None:
    """The shortcuts that differ in a few words."""
    field = r"`(\w+)` \((\w+)\): `(.+)`"
    fields = WET.replace("diaper", kind.strip("`"))
    if one := re.fullmatch(field, inside):
        fields = re.sub(r"what +Text +wet", "{}  {}  {}".format(*one.groups()), fields)
    else:
        fields = re.sub(r"\n +d +Dictionary\n.+", "", fields)
    if one := re.fullmatch(field, beside):
        key, type_, value = one.groups()
        fields = re.sub(
            r"( +)(kind .+)", rf"\1\2\n\1{key}  {type_}  {value}", fields, count=1
        )

    phone = IPhone(family, "diaper", "bottle", "sleep")
    utc = json.loads(phone.ask("hello"))["utc"]
    assert phone.send(fields, **{"Dictionary Value": utc})
    (entry,) = family.log()
    assert entry["kind"] == kind.strip("`")
    for cell in (inside, beside):
        if one := re.fullmatch(field, cell):
            key, _, value = one.groups()
            assert str({**entry, **entry["d"]}[key]).lower() == value


def test_awake_and_feeds(family) -> None:
    """The shortcuts that look first at what's running."""
    phone = IPhone(family, *BY_VOICE)

    def run(fields: str, path: str) -> bool:
        family.happen("!wait 2")
        now = phone.get("now")
        return phone.send(fields, Time=now["utc"], Running=found(now, path))

    right = re.sub(r"left$", "right", LEFT, flags=re.MULTILINE)
    feed = "last.feed.id"
    assert run(LEFT, feed)  # The very first feed
    assert not run(LEFT, feed)
    assert run(right, feed)
    assert run(AWAKE, feed)
    assert not run(AWAKE, feed)
    (entry,) = family.log()
    assert [one["side"] for one in entry["d"]["sides"]] == ["left", "right"]
    assert entry["end"] == entry["d"]["sides"][1]["end"]
    assert run(right, feed)  # Another one
    assert [one["side"] for one in family.log()[0]["d"]["sides"]] == ["right"]
    assert run(AWAKE, feed)

    assert not run(AWAKE, "last.sleep.id")
    family.write({"kind": "sleep", "running": True})
    assert run(AWAKE, "last.sleep.id")
    assert not run(AWAKE, "last.sleep.id")
    assert "end" in family.log()[0]


def test_when_did_she_last_eat(family) -> None:
    """The shortcut that answers, and the times that it can say."""
    phone = IPhone(family, "care")
    assert found(phone.get("now"), "last.feed.at") == ""  # No feed is written down yet.
    family.write(
        {"kind": "bottle", "ago": 5400, "d": {"ml": 90}},
        {"kind": "diaper", "ago": 600, "d": {"what": "wet"}},
        {"kind": "sleep", "ago": 300, "running": True},
    )
    now = phone.get("now")
    assert 5400 <= found(now, "utc") - found(now, "last.feed.at") < 5410
    named = set(re.findall(r"`(last\.\w+\.\w+)`", PAGE))
    assert named >= {"last.feed.at", "last.diaper.at", "last.sleep.at"}
    assert all(found(now, path) for path in named)


# ---- An Android phone ----


@needs_node
def test_android_stickers(family) -> None:
    """The script, with each sticker's address."""
    (script,) = blocks("js")
    addresses = [
        re.search(r"clover\?what=(\w+)", row[1])[1] for row in table("Sticker")
    ]
    key = family.key(*BY_VOICE)

    def tap(what: str, key: str = key) -> str:
        here = script.replace("YOUR KEY", key).replace("clover.local", family.host)
        app = ["node", Path(__file__).with_name("http_shortcuts.cjs"), what]
        return subprocess.check_output(app, input=here, text=True).strip()

    shown = []
    for what in addresses:
        shown.append(tap(what))
        family.happen("!wait 2")
    assert shown == [
        *("Feed left, saved", "Feed right, saved", "Stop feed, saved", "Bottle, saved"),
        *("Wet, saved", "Dirty, saved", "Asleep, saved", "Awake, saved"),
    ]
    log = family.log()
    assert [entry["kind"] for entry in log] == [
        *("sleep", "diaper", "diaper", "bottle", "breast")
    ]
    assert not any("running" in entry for entry in log)
    assert {entry["source"] for entry in log} == {"nfc"}

    assert tap("awake") == "Nothing new was saved"
    assert tap("wet", family.key("care", "sleep")) == "Nothing new was saved"
    assert tap("wet", "0" * 32) == "Not saved: This phone hasn't joined Clover."
    family.unplug()
    assert tap("wet").startswith("Not saved: Clover didn't answer.")


# ---- Home Assistant ----


@pytest.fixture
def automate(hass: HomeAssistant) -> Callable[[str], Awaitable[None]]:
    """Set up one of the page's automations by its name."""

    async def automate(alias: str) -> None:
        (config,) = [
            one
            for one in map(yaml.safe_load, blocks("yaml"))
            if one.get("alias") == alias
        ]
        assert await async_setup_component(hass, "automation", {"automation": config})
        await hass.async_block_till_done()
        assert [one.name for one in hass.states.async_all("automation")] == [alias]

    return automate


async def test_humidifier(
    hass: HomeAssistant, family, connect, automate, later
) -> None:
    """It runs while the air is dry, and rests when Clover can't tell."""
    await connect("room")
    on = async_mock_service(hass, "switch", "turn_on")
    off = async_mock_service(hass, "switch", "turn_off")
    await automate("Humidifier when the nursery is dry")

    for humidity, calls in ((40, (0, 0)), (30, (1, 0)), (40, (1, 0)), (50, (1, 1))):
        family.happen(f"!room humidity {humidity}", "!wait 30")
        await later()
        assert (len(on), len(off)) == calls, humidity
    family.unplug()
    await later()
    assert (len(on), len(off)) == (1, 2)
    assert on[0].data == off[0].data == {"entity_id": ["switch.humidifier"]}


async def test_diaper_button(hass: HomeAssistant, family, connect, automate) -> None:
    """One press is wet, two are dirty."""
    await connect("diaper")
    button = "event.changing_table_button"
    hass.states.async_set(button, "unknown")
    await automate("Diaper button by the changing table")

    async def pressed(event_type: str, at: str) -> None:
        hass.states.async_set(button, at, {"event_type": event_type})
        await hass.async_block_till_done()

    await pressed("press", "2026-12-23T03:05:00.000+00:00")
    (entry,) = family.log()
    assert entry["d"] == {"what": "wet"}
    family.happen("!wait 60")
    await pressed("long_press", "2026-12-23T03:06:00.000+00:00")
    assert len(family.log()) == 1
    await pressed("double_press", "2026-12-23T03:07:00.000+00:00")
    assert family.log()[0]["d"] == {"what": "dirty"}


async def test_hallway(hass: HomeAssistant, family, connect, automate, later) -> None:
    """The lamp is dim while the baby sleeps, and left alone otherwise."""
    await connect("care")
    dimmed = async_mock_service(hass, "light", "turn_on")
    hass.states.async_set("light.hallway", "off")
    await automate("Dim hallway while the baby sleeps")

    async def lamp(state: str) -> None:
        hass.states.async_set("light.hallway", state)
        await hass.async_block_till_done()

    await lamp("on")
    assert not dimmed
    family.write({"kind": "sleep", "running": True})
    await later()
    assert len(dimmed) == 1
    await lamp("off")
    await lamp("on")
    assert len(dimmed) == 2
    assert dimmed[1].data == {"entity_id": ["light.hallway"], "brightness_pct": 10}


async def test_log_example(hass: HomeAssistant, family, connect) -> None:
    """The action as an automation would call it."""
    (action,) = [one for one in map(yaml.safe_load, blocks("yaml")) if "action" in one]
    await connect("bottle")
    domain, name = action["action"].split(".")
    await hass.services.async_call(domain, name, action["data"], blocking=True)
    (entry,) = family.log()
    assert (entry["kind"], entry["d"]["ml"], entry["note"]) == (
        "bottle",
        90,
        "Took it all",
    )
    assert entry["end"] - entry["at"] == 900


# ---- Scripts ----


def shell(text: str, family: Family, key: str) -> str:
    """Run a block in a shell, with the simulated Clover's address and a real key."""
    text = text.replace("YOUR KEY", key).replace("clover.local", family.host)
    return subprocess.check_output(["sh", "-c", text], text=True)


def test_scripts(family) -> None:
    """Reading the room, and logging."""
    room, diaper, _ = blocks("sh")
    family.happen("!wait 30")
    now = json.loads(shell(room, family, family.key("room")))
    (example,) = map(json.loads, blocks("json"))
    for name, reading in example["room"].items():
        assert now["room"][name].keys() == reading.keys()
    assert '"result":"saved"' in shell(diaper, family, family.key("diaper"))
    (entry,) = family.log()
    assert (entry["kind"], entry["d"]) == ("diaper", {"what": "wet"})


@needs_node
def test_nightly_copy(family, tmp_path: Path) -> None:
    """A computer is let in once, and then makes a copy each time."""
    person = {"kind": "person", "d": {"json": '{"name":"Robin"}'}}
    family.write(person, {"kind": "note", "note": "Lächelt heute"})
    copy = blocks("sh")[2].replace("python3", f"'{sys.executable}'")
    command = copy.replace("~/", f"'{tmp_path}'/").strip() + f" --address {family.host}"
    home = {**os.environ, "HOME": str(tmp_path), "XDG_CONFIG_HOME": str(tmp_path)}
    how = {"shell": True, "cwd": ROOT, "env": home, "text": True}

    with subprocess.Popen(command, stdout=subprocess.PIPE, **how) as asking:
        said = asking.stdout.readline() + asking.stdout.readline()
        (asked,) = family.ask("GET", "access")["requests"]
        assert asked["name"] in said
        assert asked["phrase"] in said
        allow = {"request": asked["request"], "person": 1}
        family.ask("POST", "access/allow", allow)
        assert "0 20 * * * " in asking.stdout.read()
    assert asking.returncode == 0
    family.write({"kind": "bath"})
    subprocess.check_output(command, **how)

    (file,) = (tmp_path / "Clover copies").iterdir()
    assert file.name == strftime("clover-%Y-%m-%d.jsonl")
    head, *entries, _ = map(json.loads, file.read_text(encoding="utf-8").splitlines())
    everything = family.ask("GET", "changes?versions=all")
    assert head["storeId"] == everything["storeId"]
    assert entries == everything["entries"]
    app = ["node", "--input-type=module", "-e", READ, ROOT / "app/src/core/backup.ts"]
    assert subprocess.check_output([*app, file], text=True).strip() == "3"

    family.ask("POST", "access/remove", {"phone": family.phones()["Nightly copy"]})
    refused = subprocess.run(command, check=False, capture_output=True, **how)
    assert refused.returncode == 1
    assert refused.stderr.startswith("Clover doesn't know this computer.")
