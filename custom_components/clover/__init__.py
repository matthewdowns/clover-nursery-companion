"""Clover, the nursery companion that families build themselves."""

from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType

from .assist import async_setup_assist
from .const import DOMAIN
from .coordinator import CloverConfigEntry, CloverCoordinator
from .services import async_setup_services

PLATFORMS = [Platform.BINARY_SENSOR, Platform.BUTTON, Platform.LIGHT, Platform.SENSOR]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Set up the actions, which are there even while Clover isn't."""
    async_setup_services(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: CloverConfigEntry) -> bool:
    """Set up a family's Clover."""
    coordinator = CloverCoordinator(hass, entry)
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await async_setup_assist(hass, entry)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: CloverConfigEntry) -> bool:
    """Let go of a family's Clover."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
