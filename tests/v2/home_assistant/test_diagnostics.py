"""What a family can send to somebody who helps them."""

import json

from custom_components.clover.diagnostics import async_get_config_entry_diagnostics
from homeassistant.core import HomeAssistant


async def test_diagnostics(hass: HomeAssistant, family, connect) -> None:
    """It tells about Clover, and nothing about the family."""
    family.write({"kind": "diaper", "d": {"what": "wet"}})
    entry = await connect("room", "care", "lights")
    told = await async_get_config_entry_diagnostics(hass, entry)
    assert told["may"] == ["care", "lights", "room"]
    assert told["version"] == family.ask("GET", "hello")["version"]
    assert told["room"]["temperatureC"]["quality"] == "good"
    assert set(told["lights"]["flowers"]) == {"left", "right"}
    text = json.dumps(told)
    assert "diaper" not in text
    for secret in (entry.data["api_key"], entry.unique_id, family.host):
        assert secret not in text
