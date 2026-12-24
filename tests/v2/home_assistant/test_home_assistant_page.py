"""Everything to paste or to say in docs/v2/home-assistant.md, just as it's written there."""

from collections.abc import AsyncGenerator, Awaitable, Callable
from datetime import timedelta
import re
from typing import Any

from conftest import Page, ticked
import pytest
from pytest_homeassistant_custom_component.common import (
    async_fire_time_changed,
    async_mock_service,
)
import yaml

from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

PAGE = Page("home-assistant.md")
AUTOMATIONS = {
    one.get("alias"): one for one in map(yaml.safe_load, PAGE.blocks("yaml"))
}


async def test_what_you_get(hass: HomeAssistant, family, connect) -> None:
    """Each tick brings the buttons that the page names."""
    for ticks, what in PAGE.table("Selected for the key"):
        if not (buttons := re.fullmatch("Buttons?: (.+)", what)):
            continue
        entry = await connect(*ticked(ticks))
        there = {state.name for state in hass.states.async_all("button")}
        assert there == {f"Clover {name}" for name in buttons[1].split(", ")}
        await hass.config_entries.async_remove(entry.entry_id)
        await hass.async_block_till_done()


async def test_say_it_to_assist(family, connect, assist) -> None:
    """What people say, and Assist's answers, in the order of the page."""
    family.afternoon()
    await connect()
    for say, answer in PAGE.table("Say"):
        assert await assist(say.strip('"')) == answer
    (more,) = PAGE.find(r"^(.+) work too\.")
    for say, answer in zip(
        more.split('"')[1::2],
        ("Saved.", "Feed ended", "Sleep started"),
        strict=True,
    ):
        assert (await assist(say)).startswith(answer), say
    family.name("Robin")
    (named,) = PAGE.find(r"add the name: \"(.+)\"\.$")
    said = [await assist(say) for say in named.split('" or "')]
    assert said == [
        "Saved. Wet diaper for Robin, 2:10 pm.",
        "Sleep started for Robin, 2:10 pm.",
    ]


@pytest.fixture
async def automate(
    hass: HomeAssistant,
) -> AsyncGenerator[Callable[[str], Awaitable[None]]]:
    """Set up one of the page's automations by its name."""

    async def automate(alias: str) -> None:
        config = {"automation": AUTOMATIONS[alias]}
        assert await async_setup_component(hass, "automation", config)
        await hass.async_block_till_done()
        assert [one.name for one in hass.states.async_all("automation")] == [alias]

    yield automate
    everything = {"entity_id": "all"}
    await hass.services.async_call("automation", "turn_off", everything, blocking=True)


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


async def test_the_day(hass: HomeAssistant, family, connect, automate) -> None:
    """At eight in the evening, one phone gets the day in two sentences."""
    family.afternoon()
    await connect("care")
    sent = async_mock_service(hass, "notify", "send_message")
    await automate("The day in one message")
    eight = dt_util.find_next_time_expression_time(dt_util.now(), [0], [0], [20])
    async_fire_time_changed(hass, eight - timedelta(minutes=1))
    await hass.async_block_till_done(wait_background_tasks=True)
    assert not sent
    async_fire_time_changed(hass, eight)
    await hass.async_block_till_done(wait_background_tasks=True)
    (day,) = (row[1] for row in PAGE.table("Say") if "day" in row[0])
    assert sent[0].data == {"entity_id": ["notify.robins_phone"], "message": day}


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
    action: dict[str, Any] = AUTOMATIONS[None]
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
