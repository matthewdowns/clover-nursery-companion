"""How a family connects its Clover, and puts it right again."""

from dataclasses import replace
from ipaddress import ip_address
from unittest.mock import patch

from aiohttp import web
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.clover import config_flow
from custom_components.clover.const import DOMAIN
from homeassistant.config_entries import (
    SOURCE_IGNORE,
    SOURCE_USER,
    SOURCE_ZEROCONF,
    ConfigEntryState,
    ConfigFlowResult,
)
from homeassistant.const import CONF_API_KEY, CONF_HOST, CONF_ID, STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import device_registry as dr


def as_shown(key: str) -> str:
    """A key as a person may type it: in groups, and in capitals."""
    return " ".join(key[at : at + 4] for at in range(0, 32, 4)).upper()


async def hear(hass: HomeAssistant, announced) -> ConfigFlowResult:
    """Let Home Assistant hear a Clover on the network."""
    return await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_ZEROCONF}, data=announced
    )


async def fill_in(
    hass: HomeAssistant, flow: ConfigFlowResult, **typed: str
) -> ConfigFlowResult:
    """Fill in a form."""
    return await hass.config_entries.flow.async_configure(flow["flow_id"], typed)


async def test_found_by_itself(hass: HomeAssistant, family) -> None:
    """Home Assistant hears Clover on the network, and asks only for the key."""
    flow = await hear(hass, family.announced())
    assert flow["type"] is FlowResultType.FORM
    assert flow["step_id"] == "key"
    assert set(flow["data_schema"].schema) == {CONF_API_KEY}

    flow = await fill_in(hass, flow, api_key="0123 4567")
    assert flow["errors"] == {"base": "invalid_auth"}

    key = family.key()
    flow = await fill_in(hass, flow, api_key=as_shown(key))
    assert flow["type"] is FlowResultType.CREATE_ENTRY
    assert flow["title"] == "Clover"
    entry = flow["result"]
    assert entry.unique_id == family.ask("GET", "hello")["storeId"]
    board = family.announced().properties["id"]
    assert entry.data == {CONF_HOST: family.host, CONF_ID: board, CONF_API_KEY: key}
    await hass.async_block_till_done()
    assert hass.states.get("sensor.clover_temperature")

    # Routers' integrations know the same device by the same address.
    (device,) = dr.async_entries_for_config_entry(dr.async_get(hass), entry.entry_id)
    assert device.connections == {(dr.CONNECTION_NETWORK_MAC, board.lower())}


async def test_by_its_address(hass: HomeAssistant, family) -> None:
    """Someone types Clover's address, or pastes it from the browser."""
    key = family.key("room")
    flow = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": SOURCE_USER}
    )
    assert flow["step_id"] == "user"
    for wrong in ("127.0.0.1:1", "http://", "http://["):
        flow = await fill_in(hass, flow, host=wrong, api_key=key)
        assert flow["errors"] == {"base": "cannot_connect"}
    address = f"http://{family.host}/#/room"
    flow = await fill_in(hass, flow, host=address, api_key="f" * 32)
    assert flow["errors"] == {"base": "invalid_auth"}
    flow = await fill_in(hass, flow, host=address, api_key=key)
    assert flow["type"] is FlowResultType.CREATE_ENTRY
    assert flow["data"] == {CONF_HOST: family.host, CONF_API_KEY: key}


@pytest.mark.parametrize("reply", ['{"api": 1}', "[1, 2]", "<html></html>"])
async def test_something_else_there(
    hass: HomeAssistant, socket_enabled, reply, aiohttp_server
) -> None:
    """Another device at that address isn't taken for a Clover."""

    async def answer(request: web.Request) -> web.Response:
        kind = "text/html" if reply.startswith("<") else "application/json"
        return web.Response(text=reply, content_type=kind)

    other = web.Application()
    other.router.add_get("/{path:.*}", answer)
    server = await aiohttp_server(other)
    flow = await hass.config_entries.flow.async_init(
        DOMAIN,
        context={"source": SOURCE_USER},
        data={CONF_HOST: f"127.0.0.1:{server.port}", CONF_API_KEY: "0" * 32},
    )
    assert flow["errors"] == {"base": "cannot_connect"}


async def test_connected_already(hass: HomeAssistant, family, connect) -> None:
    """Connecting the same Clover twice gives the first one the newer key."""
    entry = await connect("room")
    key = family.key("care")
    flow = await hass.config_entries.flow.async_init(
        DOMAIN,
        context={"source": SOURCE_USER},
        data={CONF_HOST: family.host, CONF_API_KEY: key},
    )
    assert flow["reason"] == "already_configured"
    await hass.async_block_till_done()
    assert entry.data[CONF_API_KEY] == key
    assert hass.states.get("sensor.clover_last_feed")
    assert hass.states.get("sensor.clover_temperature") is None


async def test_ignored(hass: HomeAssistant, family) -> None:
    """A Clover that someone ignored doesn't ask again."""
    MockConfigEntry(
        domain=DOMAIN,
        source=SOURCE_IGNORE,
        unique_id=family.ask("GET", "hello")["storeId"],
    ).add_to_hass(hass)
    flow = await hear(hass, family.announced())
    assert flow["reason"] == "already_configured"


async def test_new_address(hass: HomeAssistant, family, connect, later) -> None:
    """The router gives Clover another address, and Home Assistant follows."""
    entry = await connect("room")
    # It was added by hand, so this is the first time it's heard.
    flow = await hear(hass, family.announced())
    assert flow["reason"] == "already_configured"
    await hass.async_block_till_done()
    assert entry.data[CONF_ID] == family.announced().properties["id"]

    family.unplug()
    await later()
    assert hass.states.get("sensor.clover_temperature").state == STATE_UNAVAILABLE
    family.plug_in(elsewhere=True)
    assert entry.data[CONF_HOST] != family.host
    with patch.object(config_flow, "CloverClient", side_effect=AssertionError):
        flow = await hear(hass, family.announced())
    assert flow["reason"] == "already_configured"
    await hass.async_block_till_done()
    assert entry.data[CONF_HOST] == family.host
    assert hass.states.get("sensor.clover_temperature").state != STATE_UNAVAILABLE


async def test_heard_while_it_starts(hass: HomeAssistant, family) -> None:
    """Clover announces itself a moment before it can answer."""
    announced = family.announced()
    family.unplug()

    async def meanwhile(seconds: float) -> None:
        family.plug_in()

    with patch.object(config_flow.asyncio, "sleep", meanwhile):
        flow = await hear(hass, announced)
    assert flow["step_id"] == "key"

    # One that goes away again is let go.
    family.unplug()
    gone = replace(announced, ip_address=ip_address("127.0.0.1"), port=1)
    with patch.object(config_flow.asyncio, "sleep"):
        flow = await hear(hass, gone)
    assert flow["reason"] == "cannot_connect"


async def test_new_key(hass: HomeAssistant, family, connect, later) -> None:
    """After the key was removed, a new one is all that's needed."""
    entry = await connect("room")
    family.ask("POST", "access/remove", {"phone": family.phones()["Home Assistant"]})
    await later()
    (flow,) = hass.config_entries.flow.async_progress()
    assert flow["step_id"] == "reauth_confirm"
    flow = await fill_in(hass, flow, api_key=entry.data[CONF_API_KEY])
    assert flow["errors"] == {"base": "invalid_auth"}
    key = family.key("room")
    flow = await fill_in(hass, flow, api_key=key)
    assert flow["reason"] == "reauth_successful"
    await hass.async_block_till_done()
    assert entry.data == {CONF_HOST: family.host, CONF_API_KEY: key}
    assert hass.states.get("sensor.clover_temperature").state == "21.5"


async def start_over(family) -> None:
    """Erase the family's log, and every key with it."""
    token = family.ask("POST", "erase", {})["token"]
    family.ask("POST", "erase", {"token": token})
    family.happen("!wait 5")


async def test_started_over(hass: HomeAssistant, family, connect, later) -> None:
    """A family starts over. With a new key, everything here stays as it was."""
    entry = await connect("room", "care")
    before = entry.unique_id
    await start_over(family)
    assert family.ask("GET", "hello")["storeId"] != before
    await later()
    # Clover announces itself after a restart. It's still the same one.
    flow = await hear(hass, family.announced())
    assert flow["step_id"] == "key"
    hass.config_entries.flow.async_abort(flow["flow_id"])

    (flow,) = hass.config_entries.flow.async_progress()
    flow = await fill_in(hass, flow, api_key=family.key("room", "care"))
    assert flow["reason"] == "reauth_successful"
    await hass.async_block_till_done()
    assert entry.unique_id == family.ask("GET", "hello")["storeId"]
    assert entry.state is ConfigEntryState.LOADED
    assert hass.states.get("binary_sensor.clover_sleep")


async def test_started_over_and_connected_twice(
    hass: HomeAssistant, family, connect, later
) -> None:
    """Someone connected it anew instead of giving the old one a new key."""
    await connect("room")
    await start_over(family)
    await later()
    await connect("room")
    (flow,) = hass.config_entries.flow.async_progress()
    flow = await fill_in(hass, flow, api_key=family.key("room"))
    assert flow["reason"] == "already_configured"


async def test_address_by_hand(hass: HomeAssistant, family, connect) -> None:
    """Where Home Assistant can't hear Clover, someone types the new address."""
    entry = await connect("room")
    family.unplug()
    family.plug_in(elsewhere=True)
    flow = await entry.start_reconfigure_flow(hass)
    assert flow["step_id"] == "reconfigure"
    flow = await fill_in(hass, flow, host="127.0.0.1:1")
    assert flow["errors"] == {"base": "cannot_connect"}
    flow = await fill_in(hass, flow, host=family.host)
    assert flow["reason"] == "reconfigure_successful"
    await hass.async_block_till_done()
    assert entry.data[CONF_HOST] == family.host
    assert entry.state is ConfigEntryState.LOADED
