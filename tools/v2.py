#!/usr/bin/env python3
"""Set up, test, simulate, build, upload and watch the Clover v2 core firmware on Windows, macOS or Linux.

v2 lives beside v1 on the v2 branch, so it has its own small tool. It joins clover.py when v2
replaces v1. Only `upload` writes to a board. `sim` runs the real firmware on this computer
against a simulated board.
"""
from argparse import ArgumentParser
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
from clover import CLOVER, arduino_cli, run  # noqa: E402

CORE = "esp32:esp32@3.3.13"
CORE_INDEX = "https://espressif.github.io/arduino-esp32/package_esp32_index.json"
BOARD = "esp32:esp32:XIAO_ESP32C5:PSRAM=enabled,CDCOnBoot=cdc"
SKETCH = CLOVER / "firmware" / "Clover"
SIM = CLOVER / "firmware" / "sim"
SCENARIOS = CLOVER / "tests" / "v2" / "sim"
BUILD = CLOVER / "build" / "v2"
EXE = ".exe" if sys.platform == "win32" else ""
RESTART_EXIT = 75  # The simulator's "boot me again" exit code. See firmware/sim/main.cpp.
APP_SLOT = 0x300000  # Size of each app partition in firmware/Clover/partitions.csv.
# The ESP32-C5's own USB serial and JTAG port.
USB_IDS = {("303A", "1001")}
HOST_TESTS = {
    "v2-core-test": ["tests/v2/core.cpp", "firmware/Clover/src/power/SupplyMonitor.cpp",
                     "firmware/Clover/src/status/Button.cpp", "firmware/Clover/src/status/StatusLight.cpp"],
    "v2-sensors-test": ["tests/v2/sensors.cpp", "firmware/Clover/src/bus/Sensirion.cpp",
                        "firmware/Clover/src/sensors/Parts.cpp", "firmware/Clover/src/core/Calendar.cpp"],
}


def setup(args):
    cli = arduino_cli()
    print(f"Using {cli}")
    run(cli, "core", "update-index", "--additional-urls", CORE_INDEX)
    run(cli, "core", "install", CORE, "--additional-urls", CORE_INDEX)
    print("ESP32 core installed.")


def compiler(names=("c++", "g++", "clang++")):
    for name in names:
        found = shutil.which(name)
        if found:
            return found
    sys.exit("Install a C and C++ compiler: Xcode command line tools, build-essential, or MinGW-w64 or LLVM on Windows.")


def build_sim(folder):
    """Compile the real sketch and its modules, including vendored C, with the simulated board."""
    program = Path(folder) / ("clover-sim" + EXE)
    objects = []
    # The only C is vendored and kept exactly as published, so its style warnings are silenced.
    for source in sorted((SKETCH / "src" / "third_party").rglob("*.c")):
        objects.append(Path(folder) / (source.stem + ".o"))
        run(compiler(("cc", "gcc", "clang")), "-std=c99", "-O2", "-w", "-c", source, "-o", objects[-1])
    sources = [SIM / "main.cpp", SIM / "Sim.cpp", SIM / "Parts.cpp", *sorted((SKETCH / "src").rglob("*.cpp"))]
    run(compiler(), "-std=c++17", "-Wall", "-Wextra", "-Werror", "-pthread", "-I", SIM / "include",
        *sources, *objects, "-o", program)
    return program


def boot(program, script=None, quiet=False):
    """Run the simulator, booting it again whenever the firmware restarts. Returns the exit code and output."""
    reason, line, hardware, output = "power", 0, None, []
    while True:
        command = [str(program), "--reset-reason", reason]
        command += ["--script", str(script)] if script else []
        command += ["--from-line", str(line)] if line else []
        command += ["--hardware", hardware] if hardware else []
        result = subprocess.run(command, stderr=subprocess.PIPE, stdout=subprocess.PIPE if quiet else None, text=True)
        output.append(result.stdout or "")
        restart = None
        for text in result.stderr.splitlines():
            if text.startswith("@restart "):
                restart = text.split()[1:]
            else:
                output.append(text + "\n")
                if not quiet:
                    print(text, file=sys.stderr)
        if result.returncode != RESTART_EXIT or not restart:
            return result.returncode, "".join(output)
        reason, line, hardware = restart[0], int(restart[1]), restart[2]
        if not quiet:
            print(f"[sim] the board restarts ({reason})")


def test(args):
    with tempfile.TemporaryDirectory() as scratch:
        for name, sources in HOST_TESTS.items():
            program = Path(scratch) / (name + EXE)
            run(compiler(), "-std=c++17", "-Wall", "-Wextra", "-Werror", "-I", SKETCH / "src",
                *[CLOVER / source for source in sources], "-o", program)
            run(program)
        sim = build_sim(scratch)
        failed = 0
        for scenario in sorted(SCENARIOS.glob("*.sim")):
            code, output = boot(sim, scenario, quiet=True)
            if code:
                failed += 1
                print(f"Scenario {scenario.name} failed:\n" + "\n".join(output.splitlines()[-25:]))
            else:
                print(f"Scenario {scenario.name} passed")
        if failed:
            sys.exit(f"{failed} scenario(s) failed.")


def simulate(args):
    with tempfile.TemporaryDirectory() as scratch:
        program = build_sim(scratch)
        try:
            code, _ = boot(program, args.script)
        except KeyboardInterrupt:
            code = 0
    sys.exit(code)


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
    commands.add_parser("test", help="run the host tests and simulator scenarios; needs no board").set_defaults(run=test)
    command = commands.add_parser("sim", help="run the firmware on this computer with a simulated board")
    command.add_argument("script", nargs="?", type=Path, help="scenario to run instead of typing commands")
    command.set_defaults(run=simulate)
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
