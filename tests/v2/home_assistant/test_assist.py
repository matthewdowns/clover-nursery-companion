"""What people can say to Assist once Clover is connected."""

from collections.abc import Awaitable, Callable
import re

from homeassistant.core import HomeAssistant

type Say = Callable[[str], Awaitable[str]]

NO_IDEA = "Sorry, I"  # And then one of several reasons


async def test_questions(family, connect, assist: Say) -> None:
    """The answer is a sentence to read aloud."""
    family.name("Wren")
    family.write(
        {"kind": "bottle", "ago": 3600, "d": {"ml": 90}},
        {"kind": "diaper", "ago": 1800, "d": {"what": "wet"}},
        {"kind": "medicine", "ago": 1200, "d": {"name": "Vitamin D"}},
        {"kind": "sleep", "ago": 600, "running": True},
    )
    family.happen("!wait 30")
    await connect("room", "care")

    fed = "Last feed T, bottle, 90 milliliters, 1 hour ago."
    changed = "Last diaper T, wet, 30 minutes ago."
    slept = "Asleep for 10 minutes, since T."
    dosed = "Last medicine: Vitamin D, T, 20 minutes ago."
    day = (
        "Today: 1 feed, 90 milliliters by bottle, 1 diaper."
        " Longest sleep 10 minutes."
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
        "How's the nursery?": "21 degrees, fresh air.",
        "How is the air in the nursery?": "21 degrees, fresh air.",
    }.items():
        said = re.sub(r"\d+:\d\d [ap]m", "T", await assist(sentence))
        assert said == answer, sentence
    # Small talk isn't about the baby.
    assert (await assist("How was your day?")).startswith(NO_IDEA)


async def test_who(family, connect, assist: Say) -> None:
    """A name picks a child. An unknown one, or "she", means all."""
    family.name("Wren")
    family.write({"kind": "diaper"})
    await connect("care", "diaper", "breast", "sleep")
    assert (await assist("When was Ren last changed?")).startswith("Last diaper")
    family.name("Robin")
    for sentence in ("When was she last changed?", "When was the last diaper?"):
        said = await assist(sentence)
        assert said.startswith("Wren's last diaper")
        assert said.endswith("No diapers for Robin yet.")
    said = await assist("When was robin last changed?")
    assert said == "No diapers for Robin yet."

    # An entry has to be for the right one.
    said = await assist("Wet diaper for Rubin")
    assert said == "No child named Rubin. Use Wren or Robin."
    said = await assist("Wet diaper for Robin")
    assert said.startswith("Saved. Wet diaper for Robin, ")
    assert family.log()[0]["child"] == [2]
    for sentence, answer in {
        "Feed left for Robin": "Feed started for Robin, left side, ",
        "Stop the feed for Robin": "Feed ended for Robin: 1 minute on the left.",
        "Robin fell asleep": "Sleep started for Robin, ",
        "Robin woke up": "Sleep ended for Robin after 1 minute.",
        "The baby fell asleep": "Sleep started for Wren, ",
    }.items():
        assert (await assist(sentence)).startswith(answer), sentence


async def test_taps(family, connect, assist: Say) -> None:
    """What's said is in the log, and the answer says how."""
    family.write({"kind": "bottle", "ago": 7200, "d": {"ml": 90}})
    await connect()
    for sentence, answer in {
        "Wet diaper": "Saved. Wet diaper, T.",
        "Log a dirty nappy": "Saved. Wet and dirty diaper, T.",
        "a wet and dirty diaper": "Already saved. Wet and dirty diaper, T.",
        "Log a bottle": "Saved. Bottle, 90 milliliters, T. Same amount as last time.",
        "Feed left": "Feed started, left side, T.",
        "Feeding on the right side.": "Feed started, right side, T.",
        "Stop the feed": "Feed ended: 1 minute on the right.",
        "The baby fell asleep": "Sleep started, T.",
        "The baby is awake": "Sleep ended after 1 minute.",
        "Clover note: smiled at Robin's cat": "Saved: smiled at Robin's cat",
    }.items():
        said = re.sub(r"\d+:\d\d [ap]m", "T", await assist(sentence))
        assert said == answer, sentence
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
    assert (await assist("Wet diaper")).startswith("Saved.")
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert (await assist("Wet diaper")).startswith(NO_IDEA)


async def test_out_of_reach(family, connect, assist: Say) -> None:
    """Without Clover, Assist says that instead of an answer."""
    await connect("care")
    family.unplug()
    said = await assist("When did Wren last eat?")
    assert said == "Can't connect to Clover. Try again"
