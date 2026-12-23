"""Buttons that write in the log, as the ones in Clover's app do."""

from collections.abc import Callable
from dataclasses import dataclass
from typing import override

from homeassistant.components.button import ButtonEntity, ButtonEntityDescription
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .coordinator import (
    ASLEEP_AT_MOST,
    Changes,
    CloverConfigEntry,
    CloverCoordinator,
    new_entry,
)
from .entity import CloverEntity, CloverEntityDescription, async_add_what_exists

PARALLEL_UPDATES = 1

FEEDS = ("breast", "bottle", "tube")

# After this long, somebody forgot to end it. Clover's app asks about it then.
FEEDING_AT_MOST = 2 * 3600

# Wet and then dirty, or one of them twice, is one diaper if it's this close.
ONE_DIAPER = 10


def _stop(clover: CloverCoordinator, *kinds: str) -> Changes:
    """End what's running, if anything is."""
    if not (entry := clover.data.running(*kinds)):
        return []
    end = clover.data.utc
    return [{"op": "stop", "id": entry["id"], "base": entry["rev"], "end": end}]


def _feed(clover: CloverCoordinator, side: str) -> Changes:
    """Start on this side, or change over to it."""
    at = clover.data.utc
    sides = [{"side": side, "at": at}]
    start = new_entry("breast", at, running=True, d={"sides": sides})
    entry = clover.data.running(*FEEDS)
    if not entry or at - entry["at"] > FEEDING_AT_MOST:
        # Clover refuses if one was forgotten. Only a person knows when it ended.
        return [start]
    if not (before := entry["d"].get("sides")):
        return [*_stop(clover, *FEEDS), start]
    if before[-1]["side"] == side:
        return []
    return [{"op": "switch", "id": entry["id"], "side": side, "at": at}]


def _asleep(clover: CloverCoordinator) -> Changes:
    at = clover.data.utc
    entry = clover.data.running("sleep")
    if entry and at - entry["at"] <= ASLEEP_AT_MOST:
        return []
    return [new_entry("sleep", at, running=True)]


def _diaper(clover: CloverCoordinator, what: str) -> Changes:
    at, last = clover.data.utc, clover.diaper
    if not last or at - last["at"] > ONE_DIAPER:
        return [new_entry("diaper", at, d={"what": what})]
    if last["d"].get("what") in (what, "both"):
        return []
    both = {"d": {"what": "both"}}
    return [{"op": "edit", "id": last["id"], "base": last["rev"], "set": both}]


@dataclass(frozen=True, kw_only=True)
class CloverButtonEntityDescription(ButtonEntityDescription, CloverEntityDescription):
    """Describe a button."""

    changes: Callable[[CloverCoordinator], Changes]


# To change sides or to stop, Home Assistant has to see what's running.
FEED = frozenset({"breast", "care"})
SLEEP = frozenset({"sleep", "care"})
DIAPER = frozenset({"diaper"})

BUTTONS = (
    CloverButtonEntityDescription(
        key="feed_left",
        translation_key="feed_left",
        needs=FEED,
        changes=lambda clover: _feed(clover, "left"),
    ),
    CloverButtonEntityDescription(
        key="feed_right",
        translation_key="feed_right",
        needs=FEED,
        changes=lambda clover: _feed(clover, "right"),
    ),
    CloverButtonEntityDescription(
        key="stop_feed",
        translation_key="stop_feed",
        needs=FEED,
        changes=lambda clover: _stop(clover, *FEEDS),
    ),
    CloverButtonEntityDescription(
        key="wet",
        translation_key="wet",
        needs=DIAPER,
        changes=lambda clover: _diaper(clover, "wet"),
    ),
    CloverButtonEntityDescription(
        key="dirty",
        translation_key="dirty",
        needs=DIAPER,
        changes=lambda clover: _diaper(clover, "dirty"),
    ),
    CloverButtonEntityDescription(
        key="asleep",
        translation_key="asleep",
        needs=SLEEP,
        changes=_asleep,
    ),
    CloverButtonEntityDescription(
        key="awake",
        translation_key="awake",
        needs=SLEEP,
        changes=lambda clover: _stop(clover, "sleep"),
    ),
)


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
        """Log it, going by what's running at this moment."""
        await self.coordinator.async_log(self.entity_description.changes)
