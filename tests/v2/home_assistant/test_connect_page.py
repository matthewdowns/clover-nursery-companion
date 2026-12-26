"""Every recipe in docs/v2/connect.md, just as it's written there."""

import json
import os
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import sys
from time import strftime
from typing import Any

from conftest import ROOT, Family, Page, ticked
import pytest

PAGE = Page("connect.md")
WET, EATEN, NOTE, ROOM = PAGE.quotes()
# What the app ticks for Siri, and whatever the page adds. The app's own test says the same: `screens-settings.test.ts`.
FOR_SIRI = "**Breastfeed** **Bottle** **Diaper** **Sleep** **Note** **Latest entries**"
FOR_SIRI += PAGE.find(r"^2\. Tap \*\*Log by voice: Siri\*\*\.( .+)$")[0]
# Clover's app reading a copy. It gives the number of versions, or false if anything is wrong with the file.
READ = """
import { readFileSync } from 'node:fs'
const { readBackup } = await import(process.argv[1])
const { ok, file } = await readBackup(new Blob([readFileSync(process.argv[2])]))
console.log(ok && !file.trouble && !file.unreadable && file.versions.length)
"""


def curl(family: Family, *words: str) -> str:
    """Clover's answer, if it's a yes."""
    here = [word.replace("clover.local", family.host) for word in words]
    program = ["curl", "-sS", "-f", *here]
    return subprocess.run(program, check=True, capture_output=True, text=True).stdout


# ---- An iPhone, by the steps on the page ----


class IPhone:
    """An iPhone that sends what the page's shortcuts send."""

    URL = PAGE.find(r"As its URL, type `(\S+)`")[0]
    METHOD = PAGE.find(r"\*\*Method:\*\* `(\w+)`")[0]
    HEADER = PAGE.find(r"\*\*Headers:\*\* .* type `(\w+)`")[0]
    FIELD = PAGE.find(r"\*\*Request Body:\*\* .* `(\w+)` on the left and `wet` on")[0]
    ASK_URL = PAGE.find(r"the method to `GET` and the URL to `(\S+)feed`")[0]

    def __init__(self, family: Family, ticks: str = FOR_SIRI) -> None:
        """Copy the key."""
        self.family = family
        self.key = f"{self.HEADER}: {family.key(*ticked(ticks))}"

    def log(self, word: str, **more: Any) -> str:
        """Run Get Contents of URL with this word, and other fields beside it."""
        body = ["--json", json.dumps({self.FIELD: word, **more})]
        return curl(self.family, "-X", self.METHOD, "-H", self.key, *body, self.URL)

    def ask(self, word: str) -> str:
        """Run it as a question."""
        return curl(self.family, "-H", self.key, self.ASK_URL + word)


def test_hey_siri(family) -> None:
    """The first shortcut, and what comes of it."""
    family.afternoon()
    phone = IPhone(family)
    assert phone.log("wet") == WET
    assert phone.log("wet") == WET.replace("Saved.", "Already saved.")
    entry, *_ = family.log()
    assert (entry["kind"], entry["d"]) == ("diaper", {"what": "wet"})


def test_more_to_say(family) -> None:
    """Each word in the table, with no more ticked than the page says."""
    family.afternoon()
    siri = IPhone(family)
    said = {}
    for _, words, does in PAGE.table("Shortcut \\| Instead of `wet`"):
        phone = IPhone(family, does) if "The key needs" in does else siri
        for word in re.findall(r"`(\w+)`", words):
            said[word] = phone.log(word)
    assert said["both"] == "Saved. Wet and dirty diaper, 2:10 pm."
    assert said["bottle"].endswith("3 ounces, 2:10 pm. Same amount as last time.")
    assert said["stop"].startswith("Feed ended")
    assert said["sleep"].startswith("Sleep ended after 20 minutes.")

    # They're all the words there are, besides the one on the page's first shortcut and the one for a note.
    with pytest.raises(subprocess.CalledProcessError):
        siri.log("wett")
    _, _, known = family.clover.ask("POST", "/api/v2/log", family.phone, {"what": "?"})
    words = re.split(", | or ", known.decode().rstrip(".").split("Use ")[1])
    assert {*words} == {"wet", "note", *said}


def test_size_and_child(family) -> None:
    """The fields that can stand beside the word."""
    family.afternoon()
    family.name("Robin")
    phone = IPhone(family)
    size, other = PAGE.find(
        r"a \*\*Number\*\* field with `(\w+)` on the left, or `(\w+)`"
    )
    assert phone.log("bottle", **{size: 4})== "Saved. Bottle for Wren, 4 ounces, 2:10 pm."
    assert phone.log("bottle", **{other: 90})== "Saved. Bottle for Wren, 3 ounces, 2:10 pm."
    (child,) = PAGE.find(r"a \*\*Text\*\* field with `(\w+)` on the left and the name")
    assert "diaper for Robin" in phone.log("wet", **{child: "robin"})


def test_ask_clover(family) -> None:
    """The questions and their answers."""
    family.afternoon()
    siri = IPhone(family)
    assert siri.ask("feed") == EATEN
    answers = {
        "feed": "Last feed ",
        "diaper": "Last diaper ",
        "sleep": "Asleep for ",
        "medicine": "Last medicine: ",
        "day": "Today: ",
        "room": "72 degrees, ",
    }
    for _, word in PAGE.table("Shortcut \\| Word"):
        phone = IPhone(family, word) if "The key needs" in word else siri
        about = re.match(r"`(\w+)`", word)[1]
        assert phone.ask(about).startswith(answers.pop(about)), about
    assert not answers


def test_tell_clover(family) -> None:
    """A note in one's own words."""
    family.afternoon()
    (note, text) = PAGE.find(r"change `wet` to `(\w+)`, and add .* with `(\w+)` on the")
    said = IPhone(family).log(note, **{text: "Smiled at the cat"})
    assert said == NOTE
    assert family.log()[0]["note"] == "Smiled at the cat"


# ---- An Android phone ----


def test_android_stickers(family) -> None:
    """One shortcut from the pasted command, and the word from each sticker."""
    family.afternoon()
    (command,) = (one for one in PAGE.blocks("sh") if "{{what}}" in one)
    command = command.replace("YOUR KEY", family.key(*ticked(FOR_SIRI)))
    name = PAGE.find(r"Name it `(\w+)`")[0]
    address = PAGE.find(r"Type `(\S+)wet`")[0]
    assert address == f"http-shortcuts://{name}?what="

    def tap(word: str) -> str:
        program, *words = shlex.split(command)
        assert program == "curl"
        filled = [one.replace("{{what}}", word) for one in words]
        # The app calls the body plain text.
        return curl(family, *filled, "-H", "Content-Type: text/plain")

    assert tap("wet") == WET
    assert family.log()[0]["source"] == "nfc"
    others = PAGE.find(r"the word at the end is one from .*, such as (.+)\.$")[0]
    for word in re.findall(r"`(\w+)`", others):
        assert word in tap(word).lower(), word

    # A short message has room for a number, not for the reason.
    wrong, unticked = PAGE.find(r"with (\d+), the key is wrong.+ with (\d+), the key isn't allowed")
    for key, status in (("0" * 32, wrong), (family.key("sleep"), unticked)):
        command = re.sub("Authorization: .{32}", f"Authorization: {key}", command)
        with pytest.raises(subprocess.CalledProcessError) as refused:
            tap("wet")
        assert f"error: {status}" in refused.value.stderr


# ---- A computer ----


def test_commands(family) -> None:
    """What's typed into a terminal."""
    family.afternoon()

    def shell(text: str, *may: str) -> str:
        text = text.replace("YOUR KEY", family.key(*may))
        text = text.replace("clover.local", family.host)
        return subprocess.check_output(["sh", "-c", text], text=True)

    _, room, log, now, _ = PAGE.blocks("sh")
    assert shell(room, "room") == ROOM
    assert shell(log, "diaper") == WET
    numbers = json.loads(shell(now, "room"))["room"]
    (example,) = map(json.loads, PAGE.blocks("json"))
    for name, reading in example["room"].items():
        assert numbers[name].keys() == reading.keys()
    assert numbers["temperatureC"]["value"] == example["room"]["temperatureC"]["value"]


@pytest.mark.skipif(not shutil.which("node"), reason="needs Node.js")
def test_nightly_copy(family, tmp_path: Path) -> None:
    """A computer is let in once, and then makes a copy each time."""
    person = {"kind": "person", "d": {"json": '{"name":"Robin"}'}}
    family.write(person, {"kind": "note", "note": "Lächelt heute"})
    copy = PAGE.blocks("sh")[-1].replace("python3", f"'{sys.executable}'")
    command = copy.replace("~/", f"'{tmp_path}'/").strip() + f" --address {family.host}"
    home = {**os.environ, "HOME": str(tmp_path), "XDG_CONFIG_HOME": str(tmp_path)}
    how = {"shell": True, "cwd": ROOT, "env": home, "text": True}

    with subprocess.Popen(command, stdout=subprocess.PIPE, **how) as asking:
        said = asking.stdout.readline() + asking.stdout.readline()
        (asked,) = family.ask("GET", "access")["requests"]
        assert asked["name"] in said
        assert asked["phrase"] in said
        allow = {"request": asked["request"], "person": 1}
        family.ask("POST", "access/allow", allow)
        assert "0 20 * * * " in asking.stdout.read()
    assert asking.returncode == 0
    family.write({"kind": "bath"})
    subprocess.check_output(command, **how)

    (file,) = (tmp_path / "Clover backups").iterdir()
    assert file.name == strftime("clover-%Y-%m-%d.jsonl")
    head, *entries, _ = map(json.loads, file.read_text(encoding="utf-8").splitlines())
    everything = family.ask("GET", "changes?versions=all")
    assert head["storeId"] == everything["storeId"]
    assert entries == everything["entries"]
    app = ["node", "--input-type=module", "-e", READ, ROOT / "app/src/core/backup.ts"]
    assert subprocess.check_output([*app, file], text=True).strip() == "3"

    family.ask("POST", "access/remove", {"phone": family.phones()["Nightly backup"]})
    refused = subprocess.run(command, check=False, capture_output=True, **how)
    assert refused.returncode == 1
    assert refused.stderr.startswith("This computer has no access to Clover.")
