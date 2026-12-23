"""What Home Assistant's buttons write in Clover's log."""

from typing import Any
from unittest.mock import patch

from aiohttp import ClientPayloadError, ClientResponse
import pytest

from custom_components.clover import coordinator
from homeassistant.const import STATE_OFF, STATE_ON
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.util import dt as dt_util

HOUR = 3600


@pytest.mark.parametrize("what", ["wet", "dirty"])
async def test_diaper(hass: HomeAssistant, family, connect, press, what) -> None:
    """A diaper is in the log at once, from the key and at Clover's own time."""
    await hass.config.async_set_time_zone("America/Chicago")
    await connect("diaper")
    before = family.ask("GET", "now")["utc"]
    await press(f"{what}_diaper")
    (entry,) = family.log()
    assert (entry["kind"], entry["d"]) == ("diaper", {"what": what})
    assert (entry["source"], entry["phone"]) == (
        "api",
        family.phones()["Home Assistant"],
    )
    assert before <= entry["at"] <= family.ask("GET", "now")["utc"]
    assert entry["zone"] == -360


async def test_one_diaper(hass: HomeAssistant, family, connect, press) -> None:
    """Wet and dirty within a few seconds are one diaper, as in Clover's app."""
    await connect("diaper")
    await press("wet_diaper")
    await press("wet_diaper")
    assert [one["d"]["what"] for one in family.log()] == ["wet"]
    await press("dirty_diaper")
    await press("wet_diaper")
    assert [one["d"]["what"] for one in family.log()] == ["both"]
    family.happen("!wait 11")
    await press("dirty_diaper")
    assert [one["d"]["what"] for one in family.log()] == ["dirty", "both"]


async def test_feed(hass: HomeAssistant, family, connect, press) -> None:
    """Left, then right, then done: one feed with two sides."""
    await connect("breast", "care")
    await press("feed_left")
    assert hass.states.get("sensor.clover_last_feed_side").state == "left"
    began = family.log()[0]["at"]
    assert (
        hass.states.get("sensor.clover_last_feed").state
        == dt_util.utc_from_timestamp(began).isoformat()
    )
    family.happen("!wait 60")
    await press("feed_left")  # Which changes nothing
    await press("feed_right")
    assert hass.states.get("sensor.clover_last_feed_side").state == "right"
    family.happen("!wait 60")
    await press("stop_feed")
    await press("stop_feed")

    (feed,) = family.log()
    left, right = feed["d"]["sides"]
    assert (left["side"], right["side"]) == ("left", "right")
    assert feed["at"] == left["at"] == began
    assert left["end"] == right["at"] >= began + 60
    assert feed["end"] == right["end"] >= right["at"] + 60
    assert feed["source"] == "api"


async def test_feed_after_a_bottle(hass: HomeAssistant, family, connect, press) -> None:
    """A bottle that's still running ends when the breast feed begins."""
    family.write({"kind": "bottle", "ago": 600, "running": True})
    await connect("breast", "bottle", "care")
    await press("feed_right")
    feed, bottle = family.log()
    assert (bottle["kind"], bottle["end"]) == ("bottle", feed["at"])
    assert (feed["kind"], feed["running"]) == ("breast", True)


async def test_what_the_key_may_not_end(family, connect, press) -> None:
    """A bottle can't be ended by a key that isn't ticked for bottles."""
    family.write({"kind": "bottle", "ago": 600, "running": True})
    await connect("breast", "care")
    with pytest.raises(
        ServiceValidationError, match="isn't Home Assistant's to change"
    ):
        await press("stop_feed")
    assert family.log()[0]["running"]


async def test_sleep(hass: HomeAssistant, family, connect, press) -> None:
    """Asleep starts a sleep, and awake ends it, whoever started it."""
    await connect("sleep", "care")
    await press("asleep")
    assert hass.states.get("binary_sensor.clover_sleep").state == STATE_ON
    await press("asleep")
    family.happen("!wait 60")
    await press("awake")
    assert hass.states.get("binary_sensor.clover_sleep").state == STATE_OFF
    await press("awake")
    (sleep,) = family.log()
    assert sleep["kind"] == "sleep"
    assert sleep["end"] >= sleep["at"] + 60

    family.write({"kind": "sleep", "running": True})
    await press("awake")
    assert "running" not in family.log()[0]


@pytest.mark.parametrize(
    ("forgotten", "button", "stop"),
    [
        ({"kind": "bottle", "ago": 3 * HOUR}, "feed_left", "stop_feed"),
        ({"kind": "sleep", "ago": 15 * HOUR}, "asleep", "awake"),
    ],
)
async def test_forgotten(family, connect, press, forgotten, button, stop) -> None:
    """What nobody ended has to be ended first. Clover never makes up when that was."""
    family.write({**forgotten, "running": True})
    await connect("breast", "bottle", "sleep", "care")
    with pytest.raises(ServiceValidationError, match="End that one first"):
        await press(button)
    assert len(family.log()) == 1
    await press(stop)
    await press(button)
    assert [one.get("running", False) for one in family.log()] == [True, False]


async def test_twins(hass: HomeAssistant, family, connect, press) -> None:
    """The buttons are about the first child. One who sleeps is enough for "asleep"."""
    family.write({"kind": "sleep", "ago": 600, "running": True, "child": [2]})
    await connect("sleep", "care")
    await press("awake")
    assert family.log()[0]["running"]
    await press("asleep")
    assert "child" not in family.log()[0]
    assert len(family.log()) == 2

    await press("awake")
    assert "running" not in family.log()[0]
    assert hass.states.get("binary_sensor.clover_sleep").state == STATE_ON


async def test_lost_reply(family, connect, press) -> None:
    """An entry whose reply was lost is sent again, and is in the log once."""
    await connect("diaper")
    read = ClientResponse.json
    lost = []

    async def lose_the_first(self: ClientResponse, **how: Any) -> Any:
        answer = await read(self, **how)
        if self.method == "POST" and not lost:
            lost.append(answer)
            raise ClientPayloadError("Connection reset")
        return answer

    with patch.object(ClientResponse, "json", lose_the_first), patch("asyncio.sleep"):
        await press("wet_diaper")
    assert lost[0]["results"][0]["result"] == "saved"
    assert len(family.log()) == 1


async def test_press_during_a_restart(family, connect, press) -> None:
    """A press while Clover restarts is in the log a moment later."""
    await connect("diaper")
    family.unplug()

    async def meanwhile(seconds: float) -> None:
        family.plug_in()

    with patch.object(coordinator.asyncio, "sleep", meanwhile):
        await press("wet_diaper")
    assert len(family.log()) == 1


async def test_press_without_clover(
    hass: HomeAssistant, family, connect, press
) -> None:
    """A press that can't reach Clover says so, instead of claiming to be done."""
    await connect("diaper")
    family.unplug()
    with (
        patch.object(coordinator, "PATIENCE", 0),
        pytest.raises(HomeAssistantError, match="Can't reach Clover"),
    ):
        await press("wet_diaper")
    family.plug_in()
    assert family.log() == []
