"""The action that logs anything the key may log."""

from datetime import timedelta
from typing import Any

import probatio

from homeassistant.const import ATTR_CONFIG_ENTRY_ID
from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.service import async_get_config_entry
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .coordinator import Changes, CloverConfigEntry, CloverCoordinator, new_entry

SERVICE_LOG = "log"

ATTR_KIND = "kind"
ATTR_AT = "at"
ATTR_DURATION = "duration"
ATTR_DETAILS = "details"
ATTR_NOTE = "note"
ATTR_CHILD = "child"

KINDS = [
    "breast",
    "bottle",
    "tube",
    "solids",
    "pump",
    "diaper",
    "sleep",
    "medicine",
    "temperature",
    "bath",
    "tummy",
    "note",
    "custom",
]

LOG_SCHEMA = probatio.Schema(
    {
        probatio.Optional(ATTR_CONFIG_ENTRY_ID): str,
        probatio.Required(ATTR_KIND): probatio.In(KINDS),
        probatio.Optional(ATTR_AT): cv.datetime,
        probatio.Optional(ATTR_DURATION): cv.positive_time_period,
        probatio.Optional(ATTR_DETAILS): dict,
        probatio.Optional(ATTR_NOTE): cv.string,
        probatio.Optional(ATTR_CHILD): cv.positive_int,
    }
)


async def _async_log(call: ServiceCall) -> None:
    """Log something that has happened."""
    entry: CloverConfigEntry = async_get_config_entry(
        call.hass, DOMAIN, call.data.get(ATTR_CONFIG_ENTRY_ID)
    )

    def changes(clover: CloverCoordinator) -> Changes:
        fields: dict[str, Any] = {}
        took: timedelta | None = call.data.get(ATTR_DURATION)
        length = int(took.total_seconds()) if took else 0
        if at := call.data.get(ATTR_AT):
            start = int(dt_util.as_utc(at).timestamp())
        else:
            start = clover.data.utc - length
        if took:
            fields["end"] = start + length
        if details := call.data.get(ATTR_DETAILS):
            fields["d"] = details
        if note := call.data.get(ATTR_NOTE):
            fields["note"] = note
        if child := call.data.get(ATTR_CHILD):
            fields["child"] = [child]
        return [new_entry(call.data[ATTR_KIND], start, **fields)]

    await entry.runtime_data.async_log(changes)


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Set up the action."""
    hass.services.async_register(DOMAIN, SERVICE_LOG, _async_log, schema=LOG_SCHEMA)
