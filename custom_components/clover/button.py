"""Buttons that write in the log. Each says one word, and Clover works out the rest."""

from dataclasses import dataclass
from typing import override

from homeassistant.components.button import ButtonEntity, ButtonEntityDescription
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import CloverConfigEntry
from .entity import CloverEntity, CloverEntityDescription, async_add_what_exists

PARALLEL_UPDATES = 1


@dataclass(frozen=True, kw_only=True)
class CloverButtonEntityDescription(ButtonEntityDescription, CloverEntityDescription):
    """Describe a button."""

    what: str


# What it's called here, Clover's word for it, and what has to be ticked for the key
BUTTONS = [
    CloverButtonEntityDescription(
        key=key, translation_key=key, what=what, needs=frozenset({kind})
    )
    for key, what, kind in (
        ("feed_left", "left", "breast"),
        ("feed_right", "right", "breast"),
        ("stop_feed", "stop", "breast"),
        ("feed", "feed", "breast"),
        ("bottle", "bottle", "bottle"),
        ("wet", "wet", "diaper"),
        ("dirty", "dirty", "diaper"),
        ("asleep", "asleep", "sleep"),
        ("awake", "awake", "sleep"),
        ("sleep", "sleep", "sleep"),
    )
]


async def async_setup_entry(
    hass: HomeAssistant,
    entry: CloverConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the buttons for what the key may log."""
    coordinator = entry.runtime_data
    async_add_what_exists(
        hass,
        coordinator,
        async_add_entities,
        [CloverButton(coordinator, description) for description in BUTTONS],
    )


class CloverButton(CloverEntity, ButtonEntity):
    """A button that writes one thing in the log."""

    entity_description: CloverButtonEntityDescription

    @override
    async def async_press(self) -> None:
        """Log it."""
        await self.coordinator.async_log(self.entity_description.what)
