"""What Home Assistant's buttons write in Clover's log."""

from unittest.mock import patch

from aiohttp import ClientPayloadError, ClientResponse
import pytest

from custom_components.clover import api
from homeassistant.const import STATE_OFF, STATE_ON
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.util import dt as dt_util

HOUR = 3600


@pytest.mark.parametrize("what", ["wet", "dirty"])
async def test_diaper(family, connect, press, what) -> None:
    """A diaper is in the log at once, from the key and at Clover's own time."""
    await connect("diaper")
    before = family.ask("GET", "now")["utc"]
    await press(f"log_{what}_diaper")
    (entry,) = family.log()
    assert (entry["kind"], entry["d"]) == ("diaper", {"what": what})
    assert (entry["source"], entry["phone"]) == (
        "api",
        family.phones()["Home Assistant"],
    )
    assert before <= entry["at"] <= family.ask("GET", "now")["utc"]


async def test_one_diaper(family, connect, press) -> None:
    """Wet and dirty within a minute are one diaper."""
    await connect("diaper")
    for button, what in (("wet", "wet"), ("wet", "wet"), ("dirty", "both")):
        await press(f"log_{button}_diaper")
        assert [one["d"]["what"] for one in family.log()] == [what]
    family.happen("!wait 60")
    await press("log_dirty_diaper")
    assert [one["d"]["what"] for one in family.log()] == ["dirty", "both"]


async def test_feed(hass: HomeAssistant, family, connect, press) -> None:
    """Left, then right, then done: one feed with two sides."""
    await connect("breast", "care")
    await press("start_feed_left")
    assert hass.states.get("sensor.clover_last_feed_side").state == "left"
    began = family.log()[0]["at"]
    assert (
        hass.states.get("sensor.clover_last_feed").state
        == dt_util.utc_from_timestamp(began).isoformat()
    )
    family.happen("!wait 60")
    await press("start_feed_left")  # Which changes nothing
    await press("start_feed_right")
    assert hass.states.get("sensor.clover_last_feed_side").state == "right"
    family.happen("!wait 60")
    await press("end_feed")
    await press("end_feed")

    (feed,) = family.log()
    left, right = feed["d"]["sides"]
    assert (left["side"], right["side"]) == ("left", "right")
    assert feed["at"] == left["at"] == began
    assert left["end"] == right["at"] >= began + 60
    assert feed["end"] == right["end"] >= right["at"] + 60


async def test_sleep(hass: HomeAssistant, family, connect, press) -> None:
    """One starts a sleep, and one ends it, whoever started it."""
    await connect("sleep", "care")
    await press("start_sleep")
    assert hass.states.get("binary_sensor.clover_sleep").state == STATE_ON
    family.happen("!wait 60")
    await press("start_sleep")
    await press("end_sleep")
    assert hass.states.get("binary_sensor.clover_sleep").state == STATE_OFF
    (sleep,) = family.log()
    assert sleep["end"] >= sleep["at"] + 60

    family.write({"kind": "sleep", "running": True})
    await press("end_sleep")
    assert "running" not in family.log()[0]


@pytest.mark.parametrize(
    ("kind", "button"), [("breast", "start_or_end_feed"), ("sleep", "start_or_end_sleep")]
)
async def test_one_button_for_both(family, connect, press, kind, button) -> None:
    """A press starts it, and another ends it. The key needs nothing but the kind."""
    await connect(kind)
    await press(button)
    assert family.log()[0]["running"]
    family.happen("!wait 600")
    await press(button)
    (entry,) = family.log()
    assert entry["kind"] == kind
    assert entry["end"] >= entry["at"] + 600


async def test_bottle(family, connect, press) -> None:
    """A bottle is as large as the last one."""
    family.write({"kind": "bottle", "ago": 3 * HOUR, "d": {"ml": 90}})
    await connect("bottle")
    await press("log_bottle")
    assert (family.log()[0]["d"], len(family.log())) == ({"ml": 90}, 2)


@pytest.mark.parametrize(
    ("forgotten", "button", "stop"),
    [
        ({"kind": "breast", "ago": 3 * HOUR}, "start_feed_left", "end_feed"),
        ({"kind": "sleep", "ago": 15 * HOUR}, "start_sleep", "end_sleep"),
    ],
)
async def test_forgotten(family, connect, press, forgotten, button, stop) -> None:
    """What nobody ended has to be ended first. Clover never makes up when that was."""
    family.write({**forgotten, "running": True})
    await connect("breast", "sleep", "care")
    with pytest.raises(ServiceValidationError, match="and has no end time. Add"):
        await press(button)
    assert len(family.log()) == 1
    await press(stop)
    await press(button)
    assert [one.get("running", False) for one in family.log()] == [True, False]


async def test_twins(hass: HomeAssistant, family, connect, press) -> None:
    """The buttons are about the first child. One who sleeps is enough for "asleep"."""
    family.write({"kind": "sleep", "ago": 600, "running": True, "child": [2]})
    await connect("sleep", "care")
    await press("end_sleep")
    assert family.log()[0]["running"]
    await press("start_sleep")
    assert "child" not in family.log()[0]
    assert len(family.log()) == 2

    await press("end_sleep")
    assert "running" not in family.log()[0]
    assert hass.states.get("binary_sensor.clover_sleep").state == STATE_ON


async def test_lost_reply(family, connect, press) -> None:
    """A press whose answer was lost is sent again, and is in the log once."""
    await connect("sleep")
    read = ClientResponse.text
    lost = []

    async def lose_the_first(self: ClientResponse) -> str:
        said = await read(self)
        if self.method == "POST" and not lost:
            lost.append(said)
            raise ClientPayloadError("Connection reset")
        return said

    with patch.object(ClientResponse, "text", lose_the_first), patch("asyncio.sleep"):
        await press("start_or_end_sleep")
    assert "Sleep started" in lost[0]
    (entry,) = family.log()
    assert entry["running"]


async def test_press_during_a_restart(family, connect, press) -> None:
    """A press while Clover restarts is in the log a moment later."""
    await connect("diaper")
    family.unplug()

    async def meanwhile(seconds: float) -> None:
        family.plug_in()

    with patch.object(api.asyncio, "sleep", meanwhile):
        await press("log_wet_diaper")
    assert len(family.log()) == 1


async def test_press_without_clover(family, connect, press) -> None:
    """A press that can't reach Clover says so, instead of claiming to be done."""
    await connect("diaper")
    family.unplug()
    with (
        patch.object(api, "PATIENCE", 0),
        pytest.raises(HomeAssistantError, match="Can't connect to Clover"),
    ):
        await press("log_wet_diaper")
    family.plug_in()
    assert family.log() == []
