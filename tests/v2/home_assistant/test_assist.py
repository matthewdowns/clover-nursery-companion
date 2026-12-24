"""What people can say to Assist once Clover is connected."""

from collections.abc import Awaitable, Callable
import re

from homeassistant.core import HomeAssistant

type Say = Callable[[str], Awaitable[str]]

NO_IDEA = "Sorry, I"  # And then one of several reasons


async def test_questions(family, connect, assist: Say) -> None:
    """The answer is what somebody in the next room would say."""
    family.name("Wren")
    family.write(
        {"kind": "bottle", "ago": 3600, "d": {"ml": 90}},
        {"kind": "diaper", "ago": 1800, "d": {"what": "wet"}},
        {"kind": "medicine", "ago": 1200, "d": {"name": "Vitamin D"}},
        {"kind": "sleep", "ago": 600, "running": True},
    )
    family.happen("!wait 30")
    await connect("room", "care")

    fed = "Wren ate an hour ago, at T. A bottle, 90 milliliters."
    changed = "Wren had a wet diaper 30 minutes ago, at T."
    slept = "Wren has been asleep since T, so 10 minutes."
    dosed = "Wren had Vitamin D 20 minutes ago, at T."
    day = (
        "Today Wren ate once, 90 milliliters in all, and had one diaper."
        " The longest sleep was 10 minutes."
    )
    for sentence, answer in {
        "When did Wren last eat?": fed,
        "when did the baby last nurse": fed,
        "When was Wren last fed?": fed,
        "When was the last bottle?": fed,
        "When was Wren's last feeding?": fed,
        "When was Wren last changed?": changed,
        "When was the baby’s last nappy change?": changed,
        "When was the last diaper?": changed,
        "Is Wren asleep?": slept,
        "Is the baby awake?": slept,
        "How long has Wren been sleeping?": slept,
        "When did Wren wake up?": slept,
        "What medicine has Wren had today?": dosed,
        "When did Wren last have any medicine?": dosed,
        "When was the last dose?": dosed,
        "How was the day?": day,
        "How was Wren's day?": day,
        "How's the nursery?": "21 degrees, and the air is fresh.",
        "How is the air in the nursery?": "21 degrees, and the air is fresh.",
    }.items():
        said = re.sub(r"\d+:\d\d", "T", await assist(sentence))
        assert said == answer, sentence
    # Small talk isn't about the baby.
    assert (await assist("How was your day?")).startswith(NO_IDEA)


async def test_who(family, connect, assist: Say) -> None:
    """A name picks a child. One that Clover doesn't know, or "she", means all."""
    family.name("Wren")
    family.write({"kind": "diaper"})
    await connect("care", "diaper", "breast", "sleep")
    assert (await assist("When was Ren last changed?")).startswith("Wren had")
    family.name("Robin")
    for sentence in ("When was she last changed?", "When was the last diaper?"):
        said = await assist(sentence)
        assert said.startswith("Wren had")
        assert said.endswith("No diaper is written down for Robin yet.")
    said = await assist("When was robin last changed?")
    assert said == "No diaper is written down for Robin yet."

    # What's written down has to be the right one's.
    said = await assist("Wet diaper for Rubin")
    assert said == "Clover doesn't know a child called Rubin. It knows Wren and Robin."
    assert (await assist("Wet diaper for Robin")).startswith("Got it. A wet diaper for")
    assert family.log()[0]["child"] == [2]
    for sentence, answer in {
        "Feed left for Robin": "Robin's eating on the left side, since",
        "Stop the feed for Robin": "Robin ate for a minute, on the left side.",
        "Robin fell asleep": "Robin's asleep, since",
        "Robin woke up": "Robin's awake, after a minute of sleep.",
        "The baby fell asleep": "Wren's asleep, since",
    }.items():
        assert (await assist(sentence)).startswith(answer), sentence


async def test_taps(family, connect, assist: Say) -> None:
    """What's said is in the log, and the answer says how."""
    family.write({"kind": "bottle", "ago": 7200, "d": {"ml": 90}})
    await connect()
    for sentence, answer in {
        "Wet diaper": "Got it. A wet diaper for the baby, at T.",
        "Log a dirty nappy": "Got it. A wet and dirty diaper for the baby, at T.",
        "a wet and dirty diaper": "Already written down. A wet and dirty diaper",
        "Log a bottle": "Got it. A bottle for the baby, 90 milliliters like last time",
        "Feed left": "The baby's eating on the left side, since T.",
        "Feeding on the right side.": "The baby's eating on the right side, since T.",
        "Stop the feed": "The baby ate for a minute, on the right side.",
        "The baby fell asleep": "The baby's asleep, since T.",
        "The baby is awake": "The baby's awake, after a minute of sleep.",
        "Clover note: smiled at Robin's cat": "Written down: smiled at Robin's cat",
    }.items():
        said = re.sub(r"\d+:\d\d", "T", await assist(sentence))
        assert said.startswith(answer), sentence
    assert {entry["kind"] for entry in family.log()} == {
        *("diaper", "bottle", "breast", "sleep", "note")
    }


async def test_only_what_is_ticked(
    hass: HomeAssistant, family, connect, assist: Say
) -> None:
    """Assist doesn't take up what the key can't do, nor anything once it's gone."""
    entry = await connect("diaper")
    for sentence in ("When did Wren last eat?", "How's the nursery?", "Feed left"):
        assert (await assist(sentence)).startswith(NO_IDEA)
    assert (await assist("Wet diaper")).startswith("Got it.")
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert (await assist("Wet diaper")).startswith(NO_IDEA)


async def test_out_of_reach(family, connect, assist: Say) -> None:
    """Without Clover, Assist says that instead of an answer."""
    await connect("care")
    family.unplug()
    said = await assist("When did Wren last eat?")
    assert said == "Can't reach Clover. Try again in a moment"
