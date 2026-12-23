"""What helps to find a fault, without anything about the family."""

from typing import Any

from homeassistant.core import HomeAssistant

from .coordinator import CloverConfigEntry


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: CloverConfigEntry
) -> dict[str, Any]:
    """Return what Clover is and what it can do. The log and the key stay out."""
    clover = entry.runtime_data
    return {
        "answers": clover.last_update_success,
        "found_by_itself": "id" in entry.data,
        "version": clover.data.version,
        "may": sorted(clover.data.may),
        "room": clover.data.now.get("room"),
        "lights": clover.data.now.get("lights"),
    }
