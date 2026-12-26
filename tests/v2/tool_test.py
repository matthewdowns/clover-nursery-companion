"""Checks what tools/v2.py leaves on a computer that others use too: only you can read a copy of the hotspot's password."""
from argparse import Namespace
from contextlib import redirect_stdout
import io
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))
import v2  # noqa: E402


def others_read(path, top):
    """Whether another user could open this file: it and every folder down to it must let them."""
    steps = [path, *(folder for folder in path.parents if folder == top or top in folder.parents)]
    return all(step.stat().st_mode & (0o5 if step.is_dir() else 0o4) for step in steps)


def one_address():
    """What a person is told to type or scan is the address the firmware uses."""
    ranges = (v2.SKETCH / "src/net/HotspotRange.h").read_text(encoding="utf-8")
    first = ".".join(re.search(r"hotspotRanges\[2\]\[4\] = \{\{(\d+), (\d+), (\d+), (\d+)\}", ranges).groups())
    assert v2.HOTSPOT == first
    for name in ("firmware/setup-page/setup.html", "docs/v2/app.md", "docs/v2/api.md", "docs/v2/wiring.md", "docs/v2/firmware.md"):
        assert first in (v2.CLOVER / name).read_text(encoding="utf-8"), name


def one_limit():
    """What this tool checks a device.json against are the firmware's own limits."""
    limits = dict(re.findall(r"constexpr \w+ (\w+) = (\d+);", (v2.SKETCH / "src/lights/Pipeline.h").read_text(encoding="utf-8")))
    assert [v2.MAX_LEDS, v2.MAX_PLATES, v2.MAX_CAP_MA] == [int(limits[n]) for n in ("maxLeds", "maxPlates", "ceilingMilliamps")]


def refuses(section, name, value):
    """Whether a device.json with this value stops the build."""
    given = json.loads(v2.DEVICE_EXAMPLE.read_text(encoding="utf-8"))
    given[section][name] = value
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "device.json"
        path.write_text(json.dumps(given), encoding="utf-8")
        try:
            v2.device_header(path)
        except SystemExit:
            return True
    return False


def one_lamp():
    """A lamp that claims to need next to nothing would get more current than the cap allows. The board refuses it over USB, too."""
    fittings = (v2.SKETCH / "src/store/Fittings.h").read_text(encoding="utf-8")
    least, most = map(int, re.search(r"leastChannelMilliamps = (\d+), mostChannelMilliamps = (\d+)", fittings).groups())
    for value, bad in ((least - 1, True), (least, False), (most, False), (most + 1, True)):
        assert refuses("lights", "milliampsPerChannel", value) == bad, value


def one_image():
    """The image that anyone may have holds nobody's lights and no password, whatever the example says."""
    header = v2.device_header(v2.DEVICE_EXAMPLE, public=True)
    assert "plateCount = 0;" in header and 'hotspotPassword = "";' in header
    assert json.loads(v2.DEVICE_EXAMPLE.read_text(encoding="utf-8"))["network"]["hotspotPassword"] not in header


def reads_utf8():
    """What other programs say is UTF-8, also on Windows, which has an encoding of its own."""
    assert v2.run(sys.executable, "-c", r"import sys; sys.stdout.buffer.write(b'Caf\xc3\xa9')", capture=True) == "Café"


def names_the_slow_one(folder):
    """A test program that never ends is stopped and named, with what it had said, also if something it started still runs."""
    script = folder / "waits.py"
    script.write_text("import subprocess, sys, time\nprint('here so far', flush=True)\n"
                      "subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(20)'])\ntime.sleep(60)\n", encoding="utf-8")
    limit, v2.TEST_SECONDS = v2.TEST_SECONDS, 2
    try:
        began = time.monotonic()
        passed, said = v2.said_by(sys.executable, script)
        assert not passed and time.monotonic() - began < 15, said
    finally:
        v2.TEST_SECONDS = limit
    assert said.startswith("here so far") and said.endswith("waits.py was stopped after 2 seconds."), said
    if os.name == "posix":
        assert "time.sleep(60)" in said, said  # Where it was


def hears_on(folder):
    """A broken character, as in the middle of a board's first line, doesn't end the listening."""
    program = folder / "says"
    program.write_text("#!/bin/sh\nprintf 'Caf\\303\\251 \\377\\n'\n"
                       "[ \"$1\" = monitor ] && read typed && echo 'Update key saved.' &&\n"
                       "echo '{\"api\":\"device\",\"reply\":{\"network\":{\"hostname\":\"clover\",\"hotspotName\":\"Clover setup\","
                       "\"hotspotPassword\":\"acorn-fern-wren\"}},\"status\":200}'\nexit 0\n", encoding="utf-8")
    program.chmod(0o700)
    assert v2.boot(program, quiet=True) == (0, "Café �\n")
    v2.arduino_cli = lambda: program
    v2.time.sleep = lambda seconds: None
    v2.send_key("port", "key")
    # A board that made its own password is asked for it.
    (folder / "build" / "hotspot-card.html").unlink()
    v2.card(Namespace(usb=True, port="port"))
    assert "acorn-fern-wren" in (folder / "build" / "hotspot-card.html").read_text(encoding="utf-8")


def kept_pages():
    """Phones keep files with a hash in their name, and the app's page, which looks for a newer one itself. Nothing else."""
    tags = lambda folder: {path: kept == "true" for path, _, _, kept in v2.bundle_tags(v2.bundle_source(folder))}  # noqa: E731
    assert not tags(v2.APP_STUB)["/"]  # A phone that kept this one would never see the app.
    with tempfile.TemporaryDirectory() as scratch:
        folder = Path(scratch)
        (folder / "a").mkdir()
        (folder / "a" / "app-ABCD1234.js").write_text("1", encoding="utf-8")
        (folder / "icon.svg").write_text("<svg/>", encoding="utf-8")
        (folder / "index.html").write_bytes((v2.CLOVER / "app" / "src" / "index.html").read_bytes())
        kept = tags(folder)
        assert kept["/"] and kept["/a/app-ABCD1234.js"] and not kept["/icon.svg"] and not kept["/setup"], kept


def named_scripts():
    """The security policy names the script inside a page by its hash, as browsers count it."""
    # The example in the W3C's Content Security Policy Level 3
    assert v2.script_hash(b"<p>Hi<script>alert('Hello, world.');</script>") == \
        "'sha256-qznLcsROx4GACP2dm0UCKCzCG+HiZ1guq6ZZDob/Tng='"
    assert v2.script_hash(b'<script src="/a.js"></script>') is None
    both = v2.script_hash(b"<script type=\"importmap\">{}</script><script>alert('Hello, world.');</script>")
    assert both == "'sha256-RBNvo1WzZ4oRRq0W9+hknpT7T8If536DEMBg9hyq/4o=' 'sha256-qznLcsROx4GACP2dm0UCKCzCG+HiZ1guq6ZZDob/Tng='"
    assert " nullptr}," in v2.bundle_source(v2.APP_STUB)


def packed_already():
    """What the app's build has compressed goes in as it is, unless it belongs to another version of the file."""
    with tempfile.TemporaryDirectory() as folder:
        file = Path(folder) / "app.js"
        for words, fits in ((b"let a", True), (b"let b", False)):
            file.with_name("app.js.gz").write_bytes(v2.gzip.compress(words, 1))
            assert (v2.packed_already(file, b"let a") is not None) == fits
        file.with_name("app.js.gz").write_bytes(b"\x1f\x8b nothing")
        assert v2.packed_already(file, b"let a") is None
        file.with_name("app.js.gz").unlink()
        assert v2.packed_already(file, b"let a") is None


def with_the_app():
    """What goes on a board has the app in it, built again if it has changed. Without Node it says what to do."""
    was = v2.WEB_APP, v2.run, v2.node_version, v2.shutil.which
    ran = []
    with tempfile.TemporaryDirectory() as scratch:
        v2.WEB_APP = app = Path(scratch)
        v2.run = lambda *command, **_: ran.append(command[3:])
        v2.node_version, v2.shutil.which = lambda: (24, 1), lambda name: name
        for name, age in (("package-lock.json", 60), ("src/app.tsx", 50), ("dist/index.html", 40)):
            (app / name).parent.mkdir(exist_ok=True)
            (app / name).touch()
            os.utime(app / name, (time.time() - age,) * 2)
        asked = Namespace(app_dir=None, stub=False)
        assert v2.chosen_app(asked) == app / "dist" and not ran
        os.utime(app / "src" / "app.tsx")
        assert v2.chosen_app(asked) == app / "dist"
        assert ran == [("ci", "--no-audit", "--no-fund"), ("run", "build")], ran
        assert v2.chosen_app(Namespace(app_dir=app, stub=False)) == app
        v2.node_version = lambda: (20, 9)
        assert v2.chosen_app(Namespace(app_dir=None, stub=True)) is None
        try:
            v2.chosen_app(asked)
            raise AssertionError("It went on without an app.")
        except SystemExit as stopped:
            assert "Node 24" in str(stopped), stopped
    v2.WEB_APP, v2.run, v2.node_version, v2.shutil.which = was


def one_place():
    """Everything of this board's is in this checkout, also if it's a submodule, and the key has one name."""
    assert v2.build_folder() == v2.CLOVER / "build"
    real = v2.key_folder, v2.CLOVER
    with tempfile.TemporaryDirectory() as scratch:
        try:
            v2.key_folder, v2.CLOVER = lambda: Path(scratch), Path(scratch) / "clover"
            v2.CLOVER.mkdir()
            (Path(scratch) / "device.json").write_text("{}", encoding="utf-8")  # A folder around it has no say.
            assert v2.device_file(Namespace(device=None)) is None
            (v2.CLOVER / "device.local.json").write_text("{}", encoding="utf-8")
            assert v2.device_file(Namespace(device=None)) == v2.CLOVER / "device.local.json"
            assert v2.device_file(Namespace(device=Path("other.json"))) == Path("other.json")
            with redirect_stdout(io.StringIO()):
                key = v2.update_key()
            assert (Path(scratch) / "clover.v2.update-key").read_text(encoding="utf-8").strip() == key
            assert v2.update_key() == key  # Never made twice
        finally:
            v2.key_folder, v2.CLOVER = real


def main():
    one_address()
    with_the_app()
    named_scripts()
    packed_already()
    one_limit()
    one_lamp()
    one_image()
    one_place()
    reads_utf8()
    with tempfile.TemporaryDirectory() as scratch:
        names_the_slow_one(Path(scratch))
    if os.name == "nt":
        print("v2 tool tests skipped: Windows keeps a user's folders private itself")
        return
    os.umask(0o022)
    with tempfile.TemporaryDirectory() as scratch, redirect_stdout(io.StringIO()):
        family = Path(scratch)
        family.chmod(0o755)
        (family / "own.json").write_text('{"network": {"hotspotPassword": "acorn-fern-wren"}}', encoding="utf-8")
        v2.build_folder = lambda: family / "build"
        # From an older build, open to everyone
        for old in ("v2", "v2-bench"):
            (family / "build" / old).mkdir(parents=True)
        (family / "build" / "hotspot-card.html").touch()
        args = Namespace(device=family / "own.json", app_dir=None, stub=True)
        for sketch, compiled in (v2.prepare_sketch(args), v2.prepare_bench(args)):
            compiled.mkdir()
            (compiled / "image.bin").write_text("acorn-fern-wren", encoding="utf-8")
        copies = [path for path in (family / "build").rglob("*") if path.is_file() and b"acorn-fern-wren" in path.read_bytes()]
        assert len(copies) == 5, copies  # Two headers, two images and the card
        assert not [path for path in copies if others_read(path, family)], copies

        # The simulator's program, in a new folder or in one that's there already
        v2.build_sim = lambda folder, app, public: (Path(folder) / "sim").write_text("acorn-fern-wren", encoding="utf-8")
        (family / "there").mkdir()
        for folder in (family / "new", family / "there"):
            v2.simulate(Namespace(build=folder, app_dir=None, public=False, lan=False, hotspot=None, web=None))
            assert not others_read(folder / "sim", family), folder

        hears_on(family)
    kept_pages()
    print("v2 tool tests passed")


if __name__ == "__main__":
    main()
