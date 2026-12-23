"""Checks what tools/v2.py leaves on a computer that others use too: only you can read a copy of the hotspot's password."""
from argparse import Namespace
from contextlib import redirect_stdout
import io
import os
from pathlib import Path
import re
import sys
import tempfile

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


def reads_utf8():
    """What other programs say is UTF-8, also on Windows, which has an encoding of its own."""
    assert v2.run(sys.executable, "-c", r"import sys; sys.stdout.buffer.write(b'Caf\xc3\xa9')", capture=True) == "Café"


def hears_on(folder):
    """A broken character, as in the middle of a board's first line, doesn't end the listening."""
    program = folder / "says"
    program.write_text("#!/bin/sh\nprintf 'Caf\\303\\251 \\377\\n'\n"
                       "[ \"$1\" = monitor ] && read typed && echo 'Update key saved.'\nexit 0\n", encoding="utf-8")
    program.chmod(0o700)
    assert v2.boot(program, quiet=True) == (0, "Café �\n")
    v2.arduino_cli = lambda: program
    v2.time.sleep = lambda seconds: None
    v2.send_key("port", "key")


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


def main():
    one_address()
    reads_utf8()
    if os.name == "nt":
        print("v2 tool tests skipped: Windows keeps a user's folders private itself")
        return
    os.umask(0o022)
    with tempfile.TemporaryDirectory() as scratch, redirect_stdout(io.StringIO()):
        family = Path(scratch)
        family.chmod(0o755)
        (family / "device.json").write_text('{"network": {"hotspotPassword": "acorn-fern-wren"}}', encoding="utf-8")
        v2.family_root = lambda: family
        # From an older build, open to everyone
        for old in ("v2", "v2-bench"):
            (family / "build" / old).mkdir(parents=True)
        (family / "build" / "hotspot-card.html").touch()
        args = Namespace(device=None, app_dir=None)
        for sketch, compiled in (v2.prepare_sketch(args), v2.prepare_bench(args)):
            compiled.mkdir()
            (compiled / "image.bin").write_text("acorn-fern-wren", encoding="utf-8")
        copies = [path for path in (family / "build").rglob("*") if path.is_file() and b"acorn-fern-wren" in path.read_bytes()]
        assert len(copies) == 5, copies  # Two headers, two images and the card
        assert not [path for path in copies if others_read(path, family)], copies

        # The simulator's program, in a new folder or in one that's there already
        v2.build_sim = lambda folder, app: (Path(folder) / "sim").write_text("acorn-fern-wren", encoding="utf-8")
        (family / "there").mkdir()
        for folder in (family / "new", family / "there"):
            v2.simulate(Namespace(build=folder, app_dir=None, lan=False, hotspot=None, web=None))
            assert not others_read(folder / "sim", family), folder

        hears_on(family)
    kept_pages()
    print("v2 tool tests passed")


if __name__ == "__main__":
    main()
