"""The actions: one asks Clover, and one logs anything that the key may log."""

from datetime import timedelta
from secrets import token_hex
from typing import Any

import probatio

from homeassistant.const import ATTR_CONFIG_ENTRY_ID
from homeassistant.core import (
    HomeAssistant,
    ServiceCall,
    ServiceResponse,
    SupportsResponse,
    callback,
)
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.service import async_get_config_entry
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .coordinator import CloverConfigEntry, CloverCoordinator, in_words

SERVICE_ASK = "ask"
SERVICE_LOG = "log"

ATTR_ABOUT = "about"
ATTR_KIND = "kind"
ATTR_AT = "at"
ATTR_DURATION = "duration"
ATTR_DETAILS = "details"
ATTR_NOTE = "note"
ATTR_CHILD = "child"

QUESTIONS = ["feed", "diaper", "sleep", "medicine", "day", "room"]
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

ASK_SCHEMA = probatio.Schema(
    {
        probatio.Optional(ATTR_CONFIG_ENTRY_ID): str,
        probatio.Required(ATTR_ABOUT): probatio.In(QUESTIONS),
        probatio.Optional(ATTR_CHILD): cv.string,
    }
)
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


def _clover(call: ServiceCall) -> CloverCoordinator:
    entry: CloverConfigEntry = async_get_config_entry(
        call.hass, DOMAIN, call.data.get(ATTR_CONFIG_ENTRY_ID)
    )
    return entry.runtime_data


async def _async_ask(call: ServiceCall) -> ServiceResponse:
    """Get an answer in plain words."""
    about, child = call.data[ATTR_ABOUT], call.data.get(ATTR_CHILD)
    return {"answer": await _clover(call).async_ask(about, child)}


async def _async_log(call: ServiceCall) -> None:
    """Log something that has happened."""
    clover = _clover(call)
    took: timedelta = call.data.get(ATTR_DURATION, timedelta())
    began = dt_util.as_utc(call.data.get(ATTR_AT, dt_util.utcnow() - took))
    entry: dict[str, Any] = {
        "id": token_hex(8),
        "kind": call.data[ATTR_KIND],
        "at": int(began.timestamp()),
    }
    if took:
        entry["end"] = int((began + took).timestamp())
    if details := call.data.get(ATTR_DETAILS):
        entry["d"] = details
    if note := call.data.get(ATTR_NOTE):
        entry["note"] = note
    if child := call.data.get(ATTR_CHILD):
        entry["child"] = [child]

    with in_words():
        result = await clover.client.create(entry)
    if result["result"] not in ("saved", "same"):
        field = result.get("field", "")
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="not_ticked" if field == "kind" else result["result"],
            translation_placeholders={"field": field},
        )
    await clover.async_refresh()


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Set up the actions."""
    hass.services.async_register(
        DOMAIN,
        SERVICE_ASK,
        _async_ask,
        schema=ASK_SCHEMA,
        supports_response=SupportsResponse.ONLY,
    )
    hass.services.async_register(DOMAIN, SERVICE_LOG, _async_log, schema=LOG_SCHEMA)
