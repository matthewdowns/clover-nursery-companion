"""The two actions: one asks, and one logs everything that a button can't."""

from datetime import UTC, datetime
from typing import Any

import pytest

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.util import dt as dt_util


async def log(hass: HomeAssistant, **what: Any) -> None:
    """Call the action."""
    await hass.services.async_call("clover", "log", what, blocking=True)


async def test_bottle(hass: HomeAssistant, family, connect) -> None:
    """A bottle, with how much was in it."""
    await connect("bottle")
    await log(
        hass, kind="bottle", details={"ml": 90, "contents": "milk"}, note="Took it all"
    )
    (entry,) = family.log()
    assert (entry["kind"], entry["d"]) == ("bottle", {"ml": 90, "contents": "milk"})
    assert (entry["note"], entry["source"]) == ("Took it all", "api")
    assert "end" not in entry


async def test_times(hass: HomeAssistant, family, connect) -> None:
    """With a duration it ended now, or it began at the time that's given."""
    await hass.config.async_set_time_zone("America/Chicago")
    await connect()
    now = dt_util.utcnow().timestamp()
    await log(hass, kind="tummy", duration={"minutes": 10})
    (tummy,) = family.log()
    assert tummy["end"] - tummy["at"] == 600
    assert int(now) <= tummy["end"] <= now + 10

    # Without a zone, a time is Home Assistant's own. Chicago is five hours behind in summer.
    await log(hass, kind="bath", at="2025-07-04 18:00:00", duration="00:15:00")
    bath = family.log()[-1]
    assert bath["at"] == datetime(2025, 7, 4, 23, tzinfo=UTC).timestamp()
    assert bath["end"] - bath["at"] == 900


async def test_second_child(hass: HomeAssistant, family, connect) -> None:
    """A twin has a log of their own."""
    await connect("diaper")
    await log(hass, kind="diaper", details={"what": "wet"}, child=2)
    assert family.log()[0]["child"] == [2]


async def test_refused(hass: HomeAssistant, family, connect) -> None:
    """What Clover won't take, and why."""
    await connect("bottle")
    with pytest.raises(ServiceValidationError, match="key can't log entries of this type"):
        await log(hass, kind="medicine", details={"name": "Vitamin D"})
    with pytest.raises(ServiceValidationError, match="Invalid value for ml"):
        await log(hass, kind="bottle", details={"ml": -90})
    with pytest.raises(ServiceValidationError, match="Invalid value for flavor"):
        await log(hass, kind="bottle", details={"flavor": "sweet"})
    with pytest.raises(cv.probatio.Invalid):
        await log(hass, kind="nap")
    assert family.log() == []


async def test_ask(hass: HomeAssistant, family, connect) -> None:
    """An answer in plain words, for a message or a speaker."""
    family.name("Wren", "Robin")
    family.write({"kind": "diaper", "d": {"what": "wet"}})
    await connect("care")

    async def ask(**about: str) -> str:
        answer = await hass.services.async_call(
            "clover", "ask", about, blocking=True, return_response=True
        )
        return answer["answer"]

    both = await ask(about="diaper")
    assert both.startswith("Wren's last diaper ")
    assert ", wet, just now. " in both
    assert both.endswith("No diapers for Robin yet.")
    alone = "No diapers for Robin yet."
    assert await ask(about="diaper", child="Robin") == alone
    assert await ask(about="diaper", child="2") == alone
    with pytest.raises(ServiceValidationError, match="This key has no access to the room"):
        await ask(about="room")
    with pytest.raises(ServiceValidationError, match="No child named Ash"):
        await ask(about="diaper", child="Ash")


async def test_which_clover(hass: HomeAssistant, connect) -> None:
    """The actions are there without a Clover, and say that there's none."""
    entry = await connect("note")
    await log(hass, kind="note", note="Slept through", config_entry_id=entry.entry_id)
    await hass.config_entries.async_remove(entry.entry_id)
    with pytest.raises(HomeAssistantError):
        await log(hass, kind="note", note="Slept through")
