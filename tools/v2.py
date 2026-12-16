#!/usr/bin/env python3
"""Set up, test, build, upload and watch the Clover v2 core firmware on Windows, macOS or Linux.

v2 lives beside v1 on the v2 branch, so it has its own small tool. It joins clover.py when v2
replaces v1. Only `upload` writes to a board.
"""
from argparse import ArgumentParser
import json
from pathlib import Path
import shutil
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
from clover import CLOVER, arduino_cli, run  # noqa: E402

CORE = "esp32:esp32@3.3.13"
CORE_INDEX = "https://espressif.github.io/arduino-esp32/package_esp32_index.json"
BOARD = "esp32:esp32:XIAO_ESP32C5:PSRAM=enabled,CDCOnBoot=cdc"
SKETCH = CLOVER / "firmware" / "Clover"
BUILD = CLOVER / "build" / "v2"
APP_SLOT = 0x300000  # Size of each app partition in firmware/Clover/partitions.csv.
# The ESP32-C5's own USB serial and JTAG port.
USB_IDS = {("303A", "1001")}
HOST_TESTS = {
    "v2-core-test": ["tests/v2/core.cpp", "firmware/Clover/src/power/SupplyMonitor.cpp",
                     "firmware/Clover/src/status/Button.cpp", "firmware/Clover/src/status/StatusLight.cpp"],
}


def setup(args):
    cli = arduino_cli()
    print(f"Using {cli}")
    run(cli, "core", "update-index", "--additional-urls", CORE_INDEX)
    run(cli, "core", "install", CORE, "--additional-urls", CORE_INDEX)
    print("ESP32 core installed.")


def test(args):
    compiler = shutil.which("c++")
    if not compiler:
        sys.exit("Install a C++ compiler: Xcode command line tools, build-essential, or MinGW-w64 or LLVM on Windows.")
    with tempfile.TemporaryDirectory() as scratch:
        for name, sources in HOST_TESTS.items():
            program = Path(scratch) / (name + (".exe" if sys.platform == "win32" else ""))
            run(compiler, "-std=c++17", "-Wall", "-Wextra", "-Werror", "-I", SKETCH / "src",
                *[CLOVER / source for source in sources], "-o", program)
            run(program)


def build(args):
    run(arduino_cli(), "compile", "--fqbn", BOARD, "--warnings", "all", "--build-path", BUILD, SKETCH)
    image = BUILD / "Clover.ino.bin"
    size = image.stat().st_size
    if size > APP_SLOT:
        sys.exit(f"The firmware is {size:,} bytes, more than the {APP_SLOT:,}-byte app slot.")
    print(f"Firmware: {size:,} bytes, {size * 100 // APP_SLOT}% of an app slot.")


def detect_port():
    listing = json.loads(run(arduino_cli(), "board", "list", "--format", "json", capture=True) or "{}")
    entries = listing.get("detected_ports", []) if isinstance(listing, dict) else listing
    found = []
    for entry in entries:
        port = entry.get("port", {})
        props = port.get("properties") or {}
        ident = (props.get("vid", "").upper().removeprefix("0X"), props.get("pid", "").upper().removeprefix("0X"))
        if port.get("protocol") == "serial" and ident in USB_IDS:
            found.append(port["address"])
    if len(found) == 1:
        return found[0]
    if not found:
        sys.exit("No XIAO ESP32-C5 found. Connect it with a data cable, or pass --port.")
    sys.exit("Several boards found. Pass one with --port: " + ", ".join(found))


def upload(args):
    build(args)
    port = args.port or detect_port()
    print(f"Uploading to {port}")
    run(arduino_cli(), "upload", "--fqbn", BOARD, "--input-dir", BUILD, "--port", port, SKETCH)


def monitor(args):
    port = args.port or detect_port()
    print(f"Console on {port}. Type help, then Enter. Press Ctrl+C to leave.")
    run(arduino_cli(), "monitor", "--port", port, "--config", "baudrate=115200", check=False)


def main():
    parser = ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("setup", help="install the ESP32 core").set_defaults(run=setup)
    commands.add_parser("test", help="run the host tests; needs no board").set_defaults(run=test)
    commands.add_parser("build", help="compile the firmware; never flashes").set_defaults(run=build)
    for name, action, text in (("upload", upload, "build, then flash over USB"),
                               ("monitor", monitor, "open the USB console")):
        command = commands.add_parser(name, help=text)
        command.add_argument("--port", help="serial port such as COM5 or /dev/ttyACM0 (detected when omitted)")
        command.set_defaults(run=action)
    args = parser.parse_args()
    args.run(args)


if __name__ == "__main__":
    main()
