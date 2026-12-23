"""What all of Clover's entities have in common."""

from collections.abc import Callable, Iterable
from dataclasses import dataclass

from homeassistant.const import CONF_HOST, CONF_ID
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import (
    CONNECTION_NETWORK_MAC,
    DeviceInfo,
    format_mac,
)
from homeassistant.helpers.entity import EntityDescription
from homeassistant.helpers.entity_platform import (
    AddConfigEntryEntitiesCallback,
    async_get_current_platform,
)
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import CloverCoordinator, CloverData


@dataclass(frozen=True, kw_only=True)
class CloverEntityDescription(EntityDescription):
    """Describe an entity, and when a family has it."""

    needs: frozenset[str]  # What has to be ticked for the key
    exists: Callable[[CloverData], bool] = lambda _: True


class CloverEntity(CoordinatorEntity[CloverCoordinator]):
    """Something that Clover shows or does."""

    _attr_has_entity_name = True
    entity_description: CloverEntityDescription

    def __init__(
        self, coordinator: CloverCoordinator, description: CloverEntityDescription
    ) -> None:
        """Put the entity on Clover's device."""
        super().__init__(coordinator)
        entry = coordinator.config_entry
        self.entity_description = description
        # Not Clover's own ID, which changes when a family starts over.
        self._attr_unique_id = f"{entry.entry_id}_{description.key}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)},
            name=entry.title,
            manufacturer="Clover",
            model="Nursery companion",
            sw_version=coordinator.data.version,
            configuration_url=f"http://{entry.data[CONF_HOST]}/",
        )
        if CONF_ID in entry.data:
            self._attr_device_info["connections"] = {
                (CONNECTION_NETWORK_MAC, format_mac(entry.data[CONF_ID]))
            }


@callback
def async_add_what_exists(
    hass: HomeAssistant,
    coordinator: CloverCoordinator,
    async_add_entities: AddConfigEntryEntitiesCallback,
    entities: Iterable[CloverEntity],
) -> None:
    """Add what the key may have, each once this Clover has it too.

    What was ticked before and isn't anymore leaves Home Assistant.
    """
    registry = er.async_get(hass)
    domain = async_get_current_platform().domain
    waiting: list[CloverEntity] = []

    def known(entity: CloverEntity) -> str | None:
        return registry.async_get_entity_id(domain, DOMAIN, str(entity.unique_id))

    for entity in entities:
        if entity.entity_description.needs <= coordinator.data.may:
            waiting.append(entity)
        elif entity_id := known(entity):
            registry.async_remove(entity_id)

    @callback
    def add() -> None:
        ready = [
            entity
            for entity in waiting
            if entity.entity_description.exists(coordinator.data) or known(entity)
        ]
        for entity in ready:
            waiting.remove(entity)
        async_add_entities(ready)

    add()
    coordinator.config_entry.async_on_unload(coordinator.async_add_listener(add))
