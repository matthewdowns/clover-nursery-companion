"""Asleep or awake."""

from dataclasses import dataclass
from typing import override

from homeassistant.components.binary_sensor import (
    BinarySensorEntity,
    BinarySensorEntityDescription,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import CloverConfigEntry
from .entity import CloverEntity, CloverEntityDescription, async_add_what_exists

PARALLEL_UPDATES = 0


@dataclass(frozen=True, kw_only=True)
class CloverBinarySensorEntityDescription(
    BinarySensorEntityDescription, CloverEntityDescription
):
    """Describe a binary sensor."""


SLEEP = CloverBinarySensorEntityDescription(
    key="sleep", translation_key="sleep", needs=frozenset({"care"})
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: CloverConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the sensor for sleep, if the key may see it."""
    coordinator = entry.runtime_data
    async_add_what_exists(
        hass, coordinator, async_add_entities, [CloverSleep(coordinator, SLEEP)]
    )


class CloverSleep(CloverEntity, BinarySensorEntity):
    """On while the log says that the baby is asleep."""

    entity_description: CloverBinarySensorEntityDescription

    @property
    @override
    def is_on(self) -> bool | None:
        """Return whether they're asleep, or None if nobody wrote it down."""
        sleep = self.coordinator.data.sleep
        return sleep.asleep if sleep else None
