"""From a Clover on the home network to a key that opens it."""

import asyncio
from collections.abc import Mapping
import re
from typing import Any, override

import probatio
from yarl import URL

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult
from homeassistant.const import CONF_API_KEY, CONF_HOST, CONF_ID
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import TextSelector, TextSelectorConfig
from homeassistant.helpers.service_info.zeroconf import ZeroconfServiceInfo

from .api import CloverAuthError, CloverClient, CloverConnectionError
from .const import DOMAIN

TEXT = TextSelector(TextSelectorConfig(autocomplete="off"))
HOST: dict[probatio.Marker, Any] = {probatio.Required(CONF_HOST): TEXT}
KEY: dict[probatio.Marker, Any] = {probatio.Required(CONF_API_KEY): TEXT}


class CloverConfigFlow(ConfigFlow, domain=DOMAIN):
    """Connect a family's Clover."""

    def __init__(self) -> None:
        """Begin with nothing."""
        self._data: dict[str, Any] = {}  # What this flow has found out
        self._entry: ConfigEntry | None = None  # The Clover it puts right

    @override
    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask where Clover is, when it wasn't found by itself."""
        return await self._async_form("user", {**HOST, **KEY}, user_input)

    @override
    async def async_step_zeroconf(
        self, discovery_info: ZeroconfServiceInfo
    ) -> ConfigFlowResult:
        """Meet a Clover on the network, or a known one at a new address."""
        address = URL.build(
            scheme="http", host=discovery_info.host, port=discovery_info.port
        )
        self._data = {
            CONF_HOST: address.host_port_subcomponent,
            CONF_ID: discovery_info.properties.get("id"),
        }
        for entry in self._async_current_entries():
            # Known without asking, since it may still be starting
            if CONF_ID in entry.data and entry.data[CONF_ID] == self._data[CONF_ID]:
                await self.async_set_unique_id(entry.unique_id)
                self._abort_if_unique_id_configured(updates=self._data)

        client = CloverClient(async_get_clientsession(self.hass), self._data[CONF_HOST])
        for _ in range(5):
            try:
                hello = await client.hello()
                break
            except CloverConnectionError:
                await asyncio.sleep(2)
        else:
            return self.async_abort(reason="cannot_connect")
        await self.async_set_unique_id(hello["storeId"])
        self._abort_if_unique_id_configured(updates=self._data)
        self.context["configuration_url"] = str(address)
        return await self.async_step_key()

    async def async_step_key(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for a key to the Clover that was found."""
        return await self._async_form("key", KEY, user_input)

    async def async_step_reauth(
        self, entry_data: Mapping[str, Any]
    ) -> ConfigFlowResult:
        """Begin again after the key was removed, or the family started over."""
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for a new key."""
        self._entry = self._get_reauth_entry()
        return await self._async_form("reauth_confirm", KEY, user_input)

    async def async_step_reconfigure(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for Clover's new address."""
        self._entry = self._get_reconfigure_entry()
        return await self._async_form("reconfigure", HOST, user_input)

    async def _async_form(
        self,
        step_id: str,
        fields: dict[probatio.Marker, Any],
        typed: dict[str, Any] | None,
    ) -> ConfigFlowResult:
        """Show a form until what's typed opens a Clover, then keep that."""
        errors: dict[str, str] = {}
        if typed is not None:
            if not (error := await self._async_try(typed)):
                return self._keep()
            errors["base"] = error
        host = self._known.get(CONF_HOST, "clover.local")
        return self.async_show_form(
            step_id=step_id,
            data_schema=self.add_suggested_values_to_schema(
                probatio.Schema(fields), typed or {CONF_HOST: host}
            ),
            description_placeholders={"host": host},
            errors=errors,
        )

    @property
    def _known(self) -> dict[str, Any]:
        return {**(self._entry.data if self._entry else {}), **self._data}

    async def _async_try(self, typed: dict[str, Any]) -> str | None:
        """Return what's wrong, or nothing if the key opens the Clover there."""
        try:
            if host := typed.get(CONF_HOST):
                # It may be a whole address, pasted from a browser.
                url = URL(host if "://" in host else f"http://{host}")
                self._data[CONF_HOST] = url.host_port_subcomponent or ""
            if key := typed.get(CONF_API_KEY):
                # Spaces make a key easier to read and to type.
                self._data[CONF_API_KEY] = re.sub(r"[\s-]", "", key).lower()
            hello = await CloverClient(
                async_get_clientsession(self.hass),
                self._known[CONF_HOST],
                self._known[CONF_API_KEY],
            ).hello()
        except CloverAuthError:
            return "invalid_auth"
        except CloverConnectionError, ValueError:
            return "cannot_connect"
        await self.async_set_unique_id(hello["storeId"], raise_on_progress=False)
        return None

    def _keep(self) -> ConfigFlowResult:
        """Keep the address and the key, for a new Clover or a known one."""
        if not self._entry:
            self._abort_if_unique_id_configured(updates=self._data)
            return self.async_create_entry(title="Clover", data=self._data)
        for other in self._async_current_entries():
            if other is not self._entry and other.unique_id == self.unique_id:
                return self.async_abort(reason="already_configured")
        return self.async_update_reload_and_abort(
            self._entry, unique_id=self.unique_id, data_updates=self._data
        )
