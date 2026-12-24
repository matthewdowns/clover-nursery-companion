"""What Home Assistant shows, and what it leaves out."""

from unittest.mock import patch

import pytest

from custom_components.clover.api import CloverClient
from homeassistant.components.light import (
    ATTR_BRIGHTNESS,
    ATTR_BRIGHTNESS_PCT,
    ATTR_EFFECT,
    ATTR_EFFECT_LIST,
    ATTR_RGBW_COLOR,
    DOMAIN as LIGHT_DOMAIN,
    SERVICE_TURN_OFF,
    SERVICE_TURN_ON,
)
from homeassistant.const import ATTR_ENTITY_ID, STATE_OFF, STATE_ON, STATE_UNKNOWN
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.util import dt as dt_util

ROOM = {
    "sensor.clover_air_index",
    "sensor.clover_carbon_dioxide",
    "sensor.clover_humidity",
    "sensor.clover_illuminance",
    "sensor.clover_temperature",
}
CARE = {
    "binary_sensor.clover_sleep",
    "sensor.clover_asleep_or_awake_since",
    "sensor.clover_last_diaper",
    "sensor.clover_last_feed",
}
FLOWERS = {"light.clover_left_flower", "light.clover_right_flower"}
FEEDS = {
    "button.clover_start_feed_left",
    "button.clover_start_feed_right",
    "button.clover_start_or_end_feed",
    "button.clover_end_feed",
}
DIAPERS = {"button.clover_log_dirty_diaper", "button.clover_log_wet_diaper"}
SLEEP = {
    "button.clover_end_sleep",
    "button.clover_start_or_end_sleep",
    "button.clover_start_sleep",
}

HOUR = 3600


def shown(hass: HomeAssistant) -> dict[str, str]:
    """What Home Assistant says about everything it has."""
    return {state.entity_id: state.state for state in hass.states.async_all()}


def moment(at: int) -> str:
    """Clover's time as Home Assistant writes it."""
    return dt_util.utc_from_timestamp(at).isoformat()


async def test_room(hass: HomeAssistant, family, connect, later) -> None:
    """The room's air and light, as Clover measures them now."""
    family.happen("!wait 60")
    await connect("room")
    states = shown(hass)
    assert set(states) == ROOM
    assert states["sensor.clover_temperature"] == "21.5"
    assert states["sensor.clover_humidity"] == "45"
    assert states["sensor.clover_carbon_dioxide"] == "600"
    assert states["sensor.clover_illuminance"] == "119.9"
    assert 0 < int(states["sensor.clover_air_index"]) < 100

    family.happen("!room temperature 19.2", "!room humidity 33", "!wait 11")
    await later()
    assert shown(hass)["sensor.clover_temperature"] == "19.2"
    assert shown(hass)["sensor.clover_humidity"] == "33"


async def test_sensors_that_wake_up(
    hass: HomeAssistant, family, connect, later
) -> None:
    """A sensor that's warming up is unknown, whatever number it gives by then."""
    family.happen("!wait 10")
    await connect("room")
    assert shown(hass)["sensor.clover_carbon_dioxide"] == STATE_UNKNOWN
    assert shown(hass)["sensor.clover_temperature"] == "21.5"
    family.happen("!wait 30")
    await later()
    assert shown(hass)["sensor.clover_carbon_dioxide"] == "600"


async def test_missing_sensors(hass: HomeAssistant, family, connect, later) -> None:
    """A Clover without a sensor has no entity for it, until it gets one."""
    family.happen("!unplug voc", "!unplug light")
    family.unplug()
    family.plug_in()
    family.happen("!wait 30")
    await connect("room")
    here = ROOM - {"sensor.clover_air_index", "sensor.clover_illuminance"}
    assert set(shown(hass)) == here

    family.happen("!plug light", "!wait 60")
    await later()
    assert set(shown(hass)) == here | {"sensor.clover_illuminance"}
    assert shown(hass)["sensor.clover_illuminance"] == "119.9"

    # One that breaks later stays, and says that it doesn't know.
    family.happen("!unplug light", "!wait 30")
    await later()
    assert shown(hass)["sensor.clover_illuminance"] == STATE_UNKNOWN


async def test_what_was_last(hass: HomeAssistant, family, connect, later) -> None:
    """When the last feed began and on which side, and when the last diaper was."""
    await connect("care")
    assert set(shown(hass)) == CARE
    assert set(shown(hass).values()) == {STATE_UNKNOWN}

    now = family.ask("GET", "now")["utc"]
    left = {"side": "left", "at": now - 3 * HOUR, "end": now - 2 * HOUR - 1800}
    right = {"side": "right", "at": now - 2 * HOUR - 1800, "end": now - 2 * HOUR}
    family.write(
        {"kind": "diaper", "at": now - 4 * HOUR, "d": {"what": "both"}},
        {
            "kind": "breast",
            "at": now - 3 * HOUR,
            "end": now - 2 * HOUR,
            "d": {"sides": [left, right]},
        },
    )
    await later()
    states = shown(hass)
    assert states["sensor.clover_last_diaper"] == moment(now - 4 * HOUR)
    assert states["sensor.clover_last_feed"] == moment(now - 3 * HOUR)
    assert states["sensor.clover_last_feed_side"] == "right"

    # A bottle has no side.
    family.write({"kind": "bottle", "at": now - HOUR, "d": {"ml": 90}})
    await later()
    assert shown(hass)["sensor.clover_last_feed"] == moment(now - HOUR)
    assert shown(hass)["sensor.clover_last_feed_side"] == STATE_UNKNOWN


@pytest.mark.parametrize(
    ("sleeps", "state", "since"),
    [
        pytest.param([{"ago": HOUR, "running": True}], STATE_ON, HOUR, id="asleep"),
        pytest.param(
            [{"ago": 3 * HOUR, "took": 2 * HOUR}], STATE_OFF, HOUR, id="awake"
        ),
        pytest.param(
            [
                {"ago": 2 * HOUR, "running": True},
                {"ago": HOUR, "took": 600, "child": [2]},
            ],
            STATE_ON,
            2 * HOUR,
            id="one twin asleep",
        ),
        pytest.param(
            [{"ago": 15 * HOUR, "running": True}],
            STATE_UNKNOWN,
            None,
            id="forgot to say awake",
        ),
        pytest.param(
            [{"ago": 15 * HOUR, "took": 2 * HOUR}],
            STATE_UNKNOWN,
            None,
            id="forgot to say asleep",
        ),
        pytest.param([{"ago": HOUR}], STATE_UNKNOWN, None, id="never said how long"),
    ],
)
async def test_sleep(
    hass: HomeAssistant, family, connect, sleeps, state, since
) -> None:
    """Asleep or awake and since when, unless the log is too old to tell."""
    now = family.ask("GET", "now")["utc"]
    family.write(*({"kind": "sleep", **sleep} for sleep in sleeps))
    await connect("care")
    assert shown(hass)["binary_sensor.clover_sleep"] == state
    told = shown(hass)["sensor.clover_asleep_or_awake_since"]
    if since is None:
        assert told == STATE_UNKNOWN
    else:
        # The simulator's clock may tick while the test writes.
        assert told in (moment(now - since), moment(now - since + 1))


@pytest.mark.parametrize(
    ("ticked", "entities"),
    [
        ("diaper", DIAPERS),
        ("sleep care", SLEEP | CARE),
        ("breast bottle", FEEDS | {"button.clover_log_bottle"}),
        ("lights", FLOWERS),
        ("medicine note", set()),
    ],
)
async def test_what_is_ticked(hass: HomeAssistant, connect, ticked, entities) -> None:
    """What isn't ticked for the key isn't there, and nothing complains."""
    await connect(*ticked.split())
    assert set(shown(hass)) == entities


async def test_device(hass: HomeAssistant, family, connect) -> None:
    """Everything is on one device, which leads to Clover's own app."""
    entry = await connect()
    devices = dr.async_entries_for_config_entry(dr.async_get(hass), entry.entry_id)
    assert len(devices) == 1
    device = devices[0]
    assert device.name == "Clover"
    assert device.sw_version == family.ask("GET", "hello")["version"]
    assert device.configuration_url == f"http://{family.host}/"


async def light(hass: HomeAssistant, service: str, **how) -> None:
    """Turn the left flower on or off."""
    flower = {ATTR_ENTITY_ID: "light.clover_left_flower", **how}
    await hass.services.async_call(LIGHT_DOMAIN, service, flower, blocking=True)


async def test_flowers(hass: HomeAssistant, family, connect, later) -> None:
    """The flowers are lamps with a color, a level and two effects."""
    await connect("lights")

    def flower():
        return family.ask("GET", "lights")["flowers"]["left"]

    await light(hass, SERVICE_TURN_ON)
    state = hass.states.get("light.clover_left_flower")
    assert state.state == STATE_ON
    assert state.attributes[ATTR_BRIGHTNESS] == 102  # 40 of 100
    assert state.attributes[ATTR_RGBW_COLOR] == (255, 120, 0, 0)
    assert state.attributes[ATTR_EFFECT] == "off"
    assert state.attributes[ATTR_EFFECT_LIST] == ["off", "night", "breathing"]
    assert flower()["scene"] == "steady"

    how = {ATTR_BRIGHTNESS_PCT: 60, ATTR_RGBW_COLOR: (0, 40, 200, 10)}
    await light(hass, SERVICE_TURN_ON, **how, **{ATTR_EFFECT: "breathing"})
    assert (flower()["scene"], flower()["level"]) == ("breathing", 60)
    assert flower()["colour"] == [0, 40, 200, 10]
    state = hass.states.get("light.clover_left_flower")
    assert state.attributes[ATTR_EFFECT] == "breathing"
    assert state.attributes[ATTR_BRIGHTNESS] == 153

    # A new level keeps the effect. Clover's flowers don't go below 10.
    await light(hass, SERVICE_TURN_ON, **{ATTR_BRIGHTNESS_PCT: 1})
    assert (flower()["scene"], flower()["level"]) == ("breathing", 10)
    await light(hass, SERVICE_TURN_ON, **{ATTR_EFFECT: "night"})
    assert flower()["scene"] == "night"

    await light(hass, SERVICE_TURN_OFF)
    assert flower()["scene"] == "off"
    assert shown(hass)["light.clover_left_flower"] == STATE_OFF

    # Someone lights the other one on a phone.
    family.ask("POST", "lights", {"flower": "right", "scene": "steady"})
    await later()
    assert shown(hass)["light.clover_right_flower"] == STATE_ON


async def test_flower_that_clover_refuses(hass: HomeAssistant, family, connect) -> None:
    """Home Assistant says why a flower stayed as it was."""
    await connect("lights")
    phone = family.phones()["Home Assistant"]
    family.ask("POST", "access/change", {"phone": phone, "may": ["room"]})
    with pytest.raises(HomeAssistantError, match="This needs a parent's phone"):
        await light(hass, SERVICE_TURN_ON)
    family.unplug()
    with pytest.raises(HomeAssistantError, match="Can't connect to Clover"):
        await light(hass, SERVICE_TURN_ON)


async def test_one_flower(hass: HomeAssistant, connect) -> None:
    """A Clover that was built with one flower has only the left one."""
    lights = CloverClient.lights

    async def one(self, **wish):
        answer = await lights(self, **wish)
        del answer["flowers"]["right"]
        return answer

    with patch.object(CloverClient, "lights", one):
        await connect("lights")
    assert set(shown(hass)) == {"light.clover_left_flower"}
