"""Restarts, lost keys and wrong names: what Home Assistant makes of them."""

from datetime import timedelta
import logging
import socket

from aiohttp.resolver import AsyncResolver
from pytest_homeassistant_custom_component.common import async_fire_time_changed

from custom_components.clover.const import DOMAIN, LOGGER
from homeassistant.config_entries import SOURCE_REAUTH, SOURCE_USER, ConfigEntryState
from homeassistant.const import (
    ATTR_ENTITY_ID,
    CONF_API_KEY,
    CONF_HOST,
    STATE_ON,
    STATE_UNAVAILABLE,
    STATE_UNKNOWN,
)
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util


async def test_restart(hass: HomeAssistant, family, connect, later, caplog) -> None:
    """While Clover is away nothing is claimed. It comes back by itself."""
    family.write({"kind": "diaper", "d": {"what": "wet"}})
    await connect("care", "diaper")
    before = hass.states.get("sensor.clover_last_diaper").state
    family.unplug()
    await later()
    await later()
    for state in hass.states.async_all():
        assert state.state == STATE_UNAVAILABLE
    # Said once, not twice a minute
    (complaint,) = [
        one
        for one in caplog.records
        if one.levelno >= logging.WARNING and one.name == LOGGER.name
    ]
    assert "Can't connect to Clover" in complaint.message

    family.plug_in()
    await later()
    assert hass.states.get("sensor.clover_last_diaper").state == before
    assert hass.states.get("button.clover_log_wet_diaper").state == STATE_UNKNOWN


async def test_starting_over(hass: HomeAssistant, family, connect, later) -> None:
    """While Clover erases its log, Home Assistant waits before it asks for a key."""
    await connect("care")
    token = family.ask("POST", "erase", {})["token"]
    family.ask("POST", "erase", {"token": token})
    assert family.clover.ask("GET", "/api/v2/hello")[2]["state"] == "erasing"
    await later()
    assert hass.states.get("binary_sensor.clover_sleep").state == STATE_UNAVAILABLE
    assert not hass.config_entries.flow.async_progress()

    family.happen("!wait 5")
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=3))
    await hass.async_block_till_done(wait_background_tasks=True)
    (flow,) = hass.config_entries.flow.async_progress()
    assert flow["context"]["source"] == SOURCE_REAUTH


async def test_not_there_at_first(hass: HomeAssistant, family, connect) -> None:
    """Home Assistant started first. It tries again by itself."""
    entry = await connect("room")
    await hass.config_entries.async_unload(entry.entry_id)
    family.unplug()
    await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_RETRY
    family.plug_in()
    await hass.config_entries.async_reload(entry.entry_id)
    assert entry.state is ConfigEntryState.LOADED


async def test_removed_key(hass: HomeAssistant, family, connect, later) -> None:
    """A key that was removed leads to Home Assistant's own way to sign in again."""
    entry = await connect("room")
    family.ask("POST", "access/remove", {"phone": family.phones()["Home Assistant"]})
    await later()
    assert hass.states.get("sensor.clover_temperature").state == STATE_UNAVAILABLE
    (flow,) = hass.config_entries.flow.async_progress()
    assert flow["context"]["source"] == SOURCE_REAUTH
    assert flow["context"]["entry_id"] == entry.entry_id

    # The same if Home Assistant starts only then.
    hass.config_entries.flow.async_abort(flow["flow_id"])
    await hass.config_entries.async_reload(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_ERROR
    (flow,) = hass.config_entries.flow.async_progress()
    assert flow["context"]["source"] == SOURCE_REAUTH


async def test_other_ticks(hass: HomeAssistant, family, connect, later) -> None:
    """What a parent ticks comes, and what they untick goes for good."""
    await connect("room", "diaper")
    phone = family.phones()["Home Assistant"]
    family.ask("POST", "access/change", {"phone": phone, "may": ["room", "lights"]})
    await later()
    await hass.async_block_till_done(wait_background_tasks=True)
    assert hass.states.get("light.clover_left_flower")
    assert hass.states.get("button.clover_log_wet_diaper") is None
    assert not er.async_get(hass).async_get("button.clover_log_wet_diaper")
    assert hass.states.get("sensor.clover_temperature")


async def test_name_of_the_router(hass: HomeAssistant, family, monkeypatch) -> None:
    """A router may call Clover something that Clover doesn't answer to."""
    find = socket.getaddrinfo

    def look_up(name, *args, **kwargs):
        return find("127.0.0.1" if name == "nursery.lan" else name, *args, **kwargs)

    async def resolve(self, host, port=0, family=socket.AF_INET):
        found = {"hostname": host, "host": "127.0.0.1", "port": port}
        return [{**found, "family": socket.AF_INET, "proto": 0, "flags": 0}]

    monkeypatch.setattr(socket, "getaddrinfo", look_up)
    monkeypatch.setattr(AsyncResolver, "resolve", resolve)
    host = f"nursery.lan:{family.clover.port}"
    status, _, _ = family.clover.ask("GET", "/api/v2/hello", {"Host": host})
    assert status == 421

    flow = await hass.config_entries.flow.async_init(
        DOMAIN,
        context={"source": SOURCE_USER},
        data={CONF_HOST: host, CONF_API_KEY: family.key("room", "lights")},
    )
    assert flow["type"] is FlowResultType.CREATE_ENTRY
    assert flow["data"][CONF_HOST] == host
    await hass.async_block_till_done()
    flower = {ATTR_ENTITY_ID: "light.clover_left_flower"}
    await hass.services.async_call("light", "turn_on", flower, blocking=True)
    assert hass.states.get("light.clover_left_flower").state == STATE_ON
