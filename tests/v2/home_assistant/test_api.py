"""Clover's answers when it can't or won't, as the client takes them."""

import pytest

from custom_components.clover.api import (
    CloverAuthError,
    CloverClient,
    CloverConnectionError,
    CloverError,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession


async def test_refusals(hass: HomeAssistant, family) -> None:
    """A lost key, something the key may not do, and a moment's patience."""
    session = async_get_clientsession(hass)
    with pytest.raises(CloverAuthError, match="hasn't joined"):
        await CloverClient(session, family.host, "0" * 32).now()
    with pytest.raises(CloverError, match="needs a parent's phone") as refusal:
        await CloverClient(session, family.host, family.key("room")).lights()
    assert refusal.value.retry_after is None

    # While Clover is being reset, everything else has to wait.
    token = family.ask("POST", "erase", {})["token"]
    phone = family.phone["Cookie"].partition("=")[2]
    family.ask("POST", "erase", {"token": token})
    with pytest.raises(CloverConnectionError, match="being reset") as wait:
        await CloverClient(session, family.host, phone).now()
    assert wait.value.retry_after == 5
