"""Clover's two flower lamps."""

from dataclasses import dataclass, replace
from typing import Any, override

from homeassistant.components.light import (
    ATTR_BRIGHTNESS,
    ATTR_EFFECT,
    ATTR_RGBW_COLOR,
    EFFECT_OFF,
    ColorMode,
    LightEntity,
    LightEntityDescription,
    LightEntityFeature,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import CloverConfigEntry, in_words
from .entity import CloverEntity, CloverEntityDescription, async_add_what_exists

PARALLEL_UPDATES = 1

LIGHTS = frozenset({"lights"})
EFFECTS = ["night", "breathing"]
DIMMEST = 10  # Percent


@dataclass(frozen=True, kw_only=True)
class CloverLightEntityDescription(LightEntityDescription, CloverEntityDescription):
    """Describe a flower."""

    side: str


FLOWERS = (
    CloverLightEntityDescription(
        key="left_flower",
        translation_key="left_flower",
        needs=LIGHTS,
        exists=lambda data: "left" in data.flowers,
        side="left",
    ),
    CloverLightEntityDescription(
        key="right_flower",
        translation_key="right_flower",
        needs=LIGHTS,
        exists=lambda data: "right" in data.flowers,
        side="right",
    ),
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: CloverConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the flowers, if the key may light them."""
    coordinator = entry.runtime_data
    async_add_what_exists(
        hass,
        coordinator,
        async_add_entities,
        [CloverFlower(coordinator, description) for description in FLOWERS],
    )


class CloverFlower(CloverEntity, LightEntity):
    """A flower, as somebody asked for it. Clover may hold it lower at night."""

    entity_description: CloverLightEntityDescription
    _attr_color_mode = ColorMode.RGBW
    _attr_supported_color_modes = {ColorMode.RGBW}
    _attr_supported_features = LightEntityFeature.EFFECT
    _attr_effect_list = [EFFECT_OFF, *EFFECTS]

    @property
    def _flower(self) -> dict[str, Any]:
        return self.coordinator.data.flowers.get(self.entity_description.side, {})

    @property
    @override
    def available(self) -> bool:
        """Return whether Clover answers, and still has this flower."""
        return super().available and bool(self._flower)

    @property
    @override
    def is_on(self) -> bool:
        """Return whether somebody lit it. The glow of a feed isn't that."""
        return bool(self._flower["scene"] != "off")

    @property
    @override
    def brightness(self) -> int:
        """Return Clover's percent on Home Assistant's scale."""
        level: int = self._flower["level"]
        return round(level * 255 / 100)

    @property
    @override
    def rgbw_color(self) -> tuple[int, int, int, int]:
        """Return red, green, blue and white."""
        red, green, blue, white = self._flower["colour"]
        return red, green, blue, white

    @property
    @override
    def effect(self) -> str:
        """Return the scene, unless it's plain light."""
        scene: str = self._flower["scene"]
        return scene if scene in EFFECTS else EFFECT_OFF

    @override
    async def async_turn_on(self, **kwargs: Any) -> None:
        """Light the flower. What isn't asked for stays as it was."""
        effect = kwargs.get(ATTR_EFFECT, self.effect)
        wish: dict[str, Any] = {"scene": "steady" if effect == EFFECT_OFF else effect}
        if ATTR_RGBW_COLOR in kwargs:
            wish["colour"] = list(kwargs[ATTR_RGBW_COLOR])
        if ATTR_BRIGHTNESS in kwargs:
            wish["level"] = max(DIMMEST, round(kwargs[ATTR_BRIGHTNESS] * 100 / 255))
        await self._async_set(**wish)

    @override
    async def async_turn_off(self, **kwargs: Any) -> None:
        """Put the flower out. It remembers its color."""
        await self._async_set(scene="off")

    async def _async_set(self, **wish: Any) -> None:
        with in_words():
            lights = await self.coordinator.client.lights(
                flower=self.entity_description.side, **wish
            )
        data = self.coordinator.data
        self.coordinator.async_set_updated_data(
            replace(data, now={**data.now, "lights": lights})
        )
