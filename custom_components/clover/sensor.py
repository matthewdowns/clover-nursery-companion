"""The room's air and light, and when things were last."""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Any, override

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorEntityDescription,
    SensorStateClass,
)
from homeassistant.const import LIGHT_LUX, PERCENTAGE, UnitOfRatio, UnitOfTemperature
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from .coordinator import CloverConfigEntry, CloverData
from .entity import CloverEntity, CloverEntityDescription, async_add_what_exists

PARALLEL_UPDATES = 0

ROOM = frozenset({"room"})
CARE = frozenset({"care"})


@dataclass(frozen=True, kw_only=True)
class CloverSensorEntityDescription(SensorEntityDescription, CloverEntityDescription):
    """Describe a sensor."""

    value: Callable[[CloverData], float | str | datetime | None]


def _began(entry: dict[str, Any] | None) -> datetime | None:
    return dt_util.utc_from_timestamp(entry["at"]) if entry else None


def _side(data: CloverData) -> str | None:
    """Return the side that the last feed is on, or ended on. A bottle has none."""
    feed = data.last("feed") or {}
    sides = feed.get("d", {}).get("sides")
    return sides[-1]["side"] if sides else None


SENSORS = (
    CloverSensorEntityDescription(
        key="temperature",
        needs=ROOM,
        exists=lambda data: data.has_reading("temperatureC"),
        value=lambda data: data.reading("temperatureC"),
        device_class=SensorDeviceClass.TEMPERATURE,
        native_unit_of_measurement=UnitOfTemperature.CELSIUS,
        state_class=SensorStateClass.MEASUREMENT,
    ),
    CloverSensorEntityDescription(
        key="humidity",
        needs=ROOM,
        exists=lambda data: data.has_reading("humidityPercent"),
        value=lambda data: data.reading("humidityPercent"),
        device_class=SensorDeviceClass.HUMIDITY,
        native_unit_of_measurement=PERCENTAGE,
        state_class=SensorStateClass.MEASUREMENT,
    ),
    CloverSensorEntityDescription(
        key="co2",
        needs=ROOM,
        exists=lambda data: data.has_reading("co2Ppm"),
        value=lambda data: data.reading("co2Ppm"),
        device_class=SensorDeviceClass.CO2,
        native_unit_of_measurement=UnitOfRatio.PARTS_PER_MILLION,
        state_class=SensorStateClass.MEASUREMENT,
    ),
    CloverSensorEntityDescription(
        key="air_index",
        translation_key="air_index",
        needs=ROOM,
        exists=lambda data: data.has_reading("vocIndex"),
        value=lambda data: data.reading("vocIndex"),
        state_class=SensorStateClass.MEASUREMENT,
    ),
    CloverSensorEntityDescription(
        key="illuminance",
        needs=ROOM,
        exists=lambda data: data.has_reading("lux"),
        value=lambda data: data.reading("lux"),
        device_class=SensorDeviceClass.ILLUMINANCE,
        native_unit_of_measurement=LIGHT_LUX,
        state_class=SensorStateClass.MEASUREMENT,
    ),
    CloverSensorEntityDescription(
        key="last_feed",
        translation_key="last_feed",
        needs=CARE,
        value=lambda data: _began(data.last("feed")),
        device_class=SensorDeviceClass.TIMESTAMP,
    ),
    CloverSensorEntityDescription(
        key="last_feed_side",
        translation_key="last_feed_side",
        needs=CARE,
        exists=lambda data: _side(data) is not None,
        value=_side,
        device_class=SensorDeviceClass.ENUM,
        options=["left", "right"],
    ),
    CloverSensorEntityDescription(
        key="last_diaper",
        translation_key="last_diaper",
        needs=CARE,
        value=lambda data: _began(data.last("diaper")),
        device_class=SensorDeviceClass.TIMESTAMP,
    ),
    CloverSensorEntityDescription(
        key="sleep_since",
        translation_key="sleep_since",
        needs=CARE,
        value=lambda data: data.sleep.since if data.sleep else None,
        device_class=SensorDeviceClass.TIMESTAMP,
    ),
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: CloverConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the sensors that the key may see."""
    coordinator = entry.runtime_data
    async_add_what_exists(
        hass,
        coordinator,
        async_add_entities,
        [CloverSensor(coordinator, description) for description in SENSORS],
    )


class CloverSensor(CloverEntity, SensorEntity):
    """A reading of the room, or when something was last."""

    entity_description: CloverSensorEntityDescription

    @property
    @override
    def native_value(self) -> float | str | datetime | None:
        """Return what Clover said, or None if that's missing or old."""
        return self.entity_description.value(self.coordinator.data)
