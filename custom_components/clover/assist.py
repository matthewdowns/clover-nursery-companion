"""What people can say to Assist: "When did Wren last eat?" or "Wet diaper"."""

from functools import partial
from typing import Any

from homeassistant.const import CONF_COMMAND, CONF_ID, CONF_PLATFORM
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers.script import ScriptRunResult
from homeassistant.helpers.trigger import (
    async_initialize_triggers,
    async_validate_trigger_config,
)

from .const import DOMAIN, LOGGER
from .coordinator import CloverConfigEntry, CloverCoordinator

# Clover's word for it, what has to be ticked for the key, and how people say it.
# {child} is any name, and {text} whatever comes.
QUESTIONS = (
    (
        "feed",
        "care",
        [
            "when did {child} last (eat|feed|nurse)",
            "when was {child} last fed",
            "when was (the|{child}'s) last (feed|feeding|bottle)",
        ],
    ),
    (
        "diaper",
        "care",
        [
            "when was {child} last changed",
            "when was (the|{child}'s) last (diaper|nappy) [change]",
        ],
    ),
    (
        "sleep",
        "care",
        [
            "is {child} (asleep|sleeping|awake)",
            "how long has {child} been (asleep|sleeping|awake|up)",
            "when did {child} (fall asleep|wake up)",
        ],
    ),
    (
        "medicine",
        "care",
        [
            "what medicine (has|did) {child} (had|have|get) [today]",
            "when did {child} last (have|get) [any|some|the] medicine",
            "when was (the|{child}'s) last (medicine|dose)",
        ],
    ),
    ("day", "care", ["how was (the|{child}'s) day"]),
    ("room", "room", ["(how is|how's) the [air in the] nursery"]),
)
TAPS = (
    ("wet", "diaper", ["[log] [a] wet (diaper|nappy) [for {child}]"]),
    ("dirty", "diaper", ["[log] [a] dirty (diaper|nappy) [for {child}]"]),
    ("both", "diaper", ["[log] [a] wet and dirty (diaper|nappy) [for {child}]"]),
    ("bottle", "bottle", ["log a bottle [for {child}]"]),
    ("left", "breast", ["feed[ing] [on the] left [side] [for {child}]"]),
    ("right", "breast", ["feed[ing] [on the] right [side] [for {child}]"]),
    ("stop", "breast", ["stop [the] feed[ing] [for {child}]"]),
    ("asleep", "sleep", ["the baby is asleep", "{child} fell asleep"]),
    ("awake", "sleep", ["the baby is awake", "{child} woke up"]),
    ("note", "note", ["clover note {text}", "note for clover {text}"]),
)


async def _ask(clover: CloverCoordinator, about: str, child: str | None = None) -> str:
    try:
        return await clover.async_ask(about, child)
    except ServiceValidationError:
        # They said "she", or the name was misheard. Every answer says whom it's about.
        return await clover.async_ask(about)


async def async_setup_assist(hass: HomeAssistant, entry: CloverConfigEntry) -> None:
    """Let Assist answer and log, as far as it's ticked for the key."""
    if "conversation" not in hass.config.components:
        return
    clover = entry.runtime_data

    async def answer(tell: Any, variables: dict[str, Any]) -> ScriptRunResult:
        heard = variables["trigger"]
        try:
            said = await tell(heard["id"], **heard["slots"])
        except HomeAssistantError as error:
            said = str(error)
        return ScriptRunResult(said, None, {})

    for sentences, tell in (
        (QUESTIONS, partial(_ask, clover)),
        (TAPS, clover.async_log),
    ):
        config = [
            {CONF_PLATFORM: "conversation", CONF_ID: word, CONF_COMMAND: spoken}
            for word, needs, spoken in sentences
            if needs in clover.data.may
        ]
        stop = await async_initialize_triggers(
            hass,
            await async_validate_trigger_config(hass, config),
            partial(answer, tell),
            DOMAIN,
            entry.title,
            LOGGER.log,
        )
        if stop:
            entry.async_on_unload(stop)
