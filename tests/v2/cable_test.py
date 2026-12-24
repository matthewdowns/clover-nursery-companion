"""One image for every Clover, as the install page finds it: a simulated board that was never told anything, and a
program that talks to it over the USB console.

Usage: python3 tests/v2/cable_test.py <clover-sim-public program>. tools/v2.py test runs it. It needs only Python's
standard library. What each route may be told is in tests/v2/api.cpp.
"""
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

RESTART_EXIT = 75  # As in tools/v2.py
JEWELS = {"plates": [1, 6, 1, 6], "byteOrder": "GRBW", "milliampsPerChannel": 18, "capMilliamps": 150}
MADE = r"[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}-[a-hjkmnp-z2-9]{4}"


class Board:
    """The simulated board and its cable. Its time only passes while a test waits."""

    def __init__(self, program, flash):
        self.program, self.flash, self.heard = program, flash, []
        self.start("--reset-reason", "power")

    def start(self, *how):
        self.process = subprocess.Popen([self.program, "--flash", self.flash, *how], stdin=subprocess.PIPE,
                                        stdout=subprocess.PIPE, stderr=subprocess.PIPE, encoding="utf-8")

    def type(self, *lines):
        for line in lines:
            self.process.stdin.write(line + "\n")
        self.process.stdin.flush()

    def hears(self, pattern):
        """Reads on until a line has this in it. The board starts again when it asks to."""
        while True:
            line = self.process.stdout.readline()
            if line:
                self.heard.append(line)
                found = re.search(pattern, line)
                if found:
                    return found
                continue
            said = self.process.stderr.read()
            again = re.search(r"@restart (\S+) \d+ (\S+)", said)
            assert self.process.wait() == RESTART_EXIT and again, f"no {pattern}:\n{''.join(self.heard[-20:])}{said}"
            self.start("--reset-reason", again[1], "--hardware", again[2])
            self.type("!wait 1")

    def ask(self, route, body=None):
        self.type(f"api {route}" + ("" if body is None else " " + json.dumps(body, separators=(",", ":"))))
        answer = json.loads(self.hears(r'\{"api":.*')[0])
        assert answer["api"] == route and answer["status"] == 200, answer
        return answer["reply"]

    def restart(self):
        self.ask("restart", {})
        self.type("!wait 1")
        self.hears("started after")

    def close(self):
        self.process.kill()
        for pipe in (self.process.stdin, self.process.stdout, self.process.stderr):
            pipe.close()
        self.process.wait()


def first_start(program, folder):
    """From a board nobody told anything to one that's at home, as the page takes it there."""
    board = Board(program, folder / "first")
    password = board.hears(f"Created a password for the setup hotspot: ({MADE})\\. ")[1]
    board.type("wifi forget", "!network Attic attic-password -48", "!network Cottage cottage-pass -71 2.4", "!wait 1")
    hello, device = board.ask("hello"), board.ask("device")
    assert hello["state"] == "ready" and not hello["claimed"] and board.ask("wifi")["network"] is None
    assert device["lights"]["plates"] == [] and not device["lightsKnown"] and not device["restart"]
    assert device["network"]["hotspotPassword"] == password
    code = board.ask("code")["code"]

    # Its lights
    told = board.ask("device", {"lights": JEWELS})
    assert told["restart"] and told["lightsKnown"] and told["lights"] == {**JEWELS, "nightLimitPercent": 7}
    board.restart()
    device = board.ask("device")
    assert device["lights"]["plates"] == [1, 6, 1, 6] and not device["restart"]
    assert device["network"]["hotspotPassword"] == password  # The same one
    assert board.ask("code")["code"] != code  # A new one at each start
    board.type("!expect flowers off")
    for flower, lit, dark in (("left", 2, 4), ("right", 4, 2)):
        assert board.ask("lights/cue", {"flower": flower, "colour": [0, 255, 0, 0], "level": 40, "seconds": 5})["shown"]
        board.type("!wait 2", f"!expect flower {dark} 0 0 0 0", f"!expect flower {lit} 0 33 0 0", "!wait 5",
                   "!expect flowers off")

    # Its Wi-Fi: strongest first, and it says how each try went.
    board.ask("wifi/networks")
    board.type("!wait 3")
    found = board.ask("wifi/networks")
    assert not found["scanning"] and [one["ssid"] for one in found["networks"]] == ["Attic", "Home", "Cottage"]
    for password, result in (("attic-passw0rd", "wrong_password"), ("attic-password", "joined")):
        board.ask("wifi", {"ssid": "Attic", "password": password})
        board.type("!wait 10")
        tried = board.ask("wifi")
        assert tried["try"] == {"ssid": "Attic", "result": result}, tried
    assert tried["network"]["address"] == "192.168.1.50" and tried["network"]["signal"] == -48
    code = board.ask("code")
    assert code["link"] == f"http://clover.local/#join={code['code']}"

    # A line that's too long is dropped whole, and the next one is heard.
    board.type("api device " + "x" * 600)
    board.hears("That line is too long.")
    assert board.ask("hello")["addresses"] == ["192.168.1.50"]
    board.close()


def cut(program, folder):
    """The power goes just before a board stores each of two things it's told, or right after the second."""
    own = {"network": {"hotspotPassword": "fern-and-wren"}}
    for write, stored in ((1, 0), (2, 1), (None, 2)):
        board = Board(program, folder / f"cut-{write}")
        made = board.hears(f"Created a password for the setup hotspot: ({MADE})")[1]
        board.hears("started after")
        board.type(*([f"!cut {write}"] if write else []), "api device " + json.dumps(own),
                   "api device " + json.dumps({"lights": JEWELS}), "!reset power")
        board.hears("started after")
        device = board.ask("device")
        assert device["network"]["hotspotPassword"] == ("fern-and-wren" if stored else made), device
        assert device["lights"]["plates"] == ([1, 6, 1, 6] if stored == 2 else []), device
        board.close()


def main():
    program = sys.argv[1]
    with tempfile.TemporaryDirectory() as folder:
        first_start(program, Path(folder))
        cut(program, Path(folder))
    print("v2 cable tests passed")


if __name__ == "__main__":
    main()
