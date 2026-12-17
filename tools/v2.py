#!/usr/bin/env python3
"""Set up, test, simulate, build, upload and watch the Clover v2 core firmware on Windows, macOS or Linux.

v2 lives beside v1 on the v2 branch, so it has its own small tool. It joins clover.py when v2
replaces v1. Only `upload` writes to a board. `sim` runs the real firmware on this computer
against a simulated board.
"""
from argparse import ArgumentParser
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from urllib.error import HTTPError, URLError

sys.path.insert(0, str(Path(__file__).resolve().parent))
from clover import CLOVER, arduino_cli, family_root, key_folder, run  # noqa: E402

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
DEVICE_EXAMPLE = CLOVER / "device.example.json"
DEVICE_HEADER = Path("src") / "Device.h"  # Inside the sketch
MAX_LEDS = 8  # The firmware's frame buffers are this size.
MAX_CAP_MA = 350  # The switch and fuse carry about 0.5 A, and the board and sensors take about 120 mA.
# Light readings stop counting once the flowers draw this share of the cap (Veml7700::flowersMaxPercent).
# A night limit at or above it would hide the morning from the light sensor.
FLOWERS_MAX_PERCENT = 5
# A POSIX timezone, as the firmware's own parser reads it (src/time/TimeZone.cpp).
# The same bounds as the parser: names of 3–11 characters, offsets to 24 h, rule times to 167 h,
# J days 1–365, day numbers 0–365, months 1–12.
TZ_NAME = r"(?:[A-Za-z]{3,11}|<[A-Za-z0-9+-]{3,11}>)"
TZ_MS = r"(?::[0-5]\d){0,2}"
TZ_OFFSET = rf"[+-]?(?:[01]?\d|2[0-4]){TZ_MS}"
TZ_DAY = r"(?:[12]\d\d|3[0-5]\d|36[0-5]|\d{1,2})"
TZ_RULE = (rf"(?:J(?!0+(?:\D|$)){TZ_DAY}|{TZ_DAY}|M(?:1[0-2]|[1-9])\.[1-5]\.[0-6])"
           rf"(?:/[+-]?(?:1[0-5]\d|16[0-7]|\d{{1,2}}){TZ_MS})?")
TZ = re.compile(rf"{TZ_NAME}{TZ_OFFSET}(?:{TZ_NAME}(?:{TZ_OFFSET})?(?:,{TZ_RULE},{TZ_RULE})?)?")
HOSTNAME = re.compile(r"[a-z0-9](?:[a-z0-9-]{0,29}[a-z0-9])?")  # The core keeps 31 characters of a hostname.
QUIET = re.compile(r"([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)")
# The update proof, also checked by tests/v2/updates.cpp so the board and this tool agree.
PROOF_VECTOR = (bytes(range(32)), bytes(range(0xA0, 0xB0)), hashlib.sha256(b"abc").digest(), 1234,
                "90f360351d6f8126667f6b204a4717c4024b1b693fccf10e2867892e9f842222")
# The ESP32-C5's own USB serial and JTAG port.
USB_IDS = {("303A", "1001")}
HOST_TESTS = {
    "v2-core-test": ["tests/v2/core.cpp", "firmware/Clover/src/power/SupplyMonitor.cpp",
                     "firmware/Clover/src/status/Button.cpp", "firmware/Clover/src/status/StatusLight.cpp"],
    "v2-sensors-test": ["tests/v2/sensors.cpp", "firmware/Clover/src/bus/Sensirion.cpp",
                        "firmware/Clover/src/sensors/Parts.cpp", "firmware/Clover/src/core/Calendar.cpp"],
    "v2-time-test": ["tests/v2/time.cpp", "firmware/Clover/src/time/TimeZone.cpp",
                     "firmware/Clover/src/core/Calendar.cpp"],
    "v2-network-test": ["tests/v2/network.cpp", "firmware/Clover/src/net/Connection.cpp"],
    "v2-updates-test": ["tests/v2/updates.cpp", "firmware/Clover/src/update/Sha256.cpp",
                        "firmware/Clover/src/update/UpdateEngine.cpp"],
    "v2-lights-test": ["tests/v2/lights.cpp", "firmware/Clover/src/lights/Pipeline.cpp",
                       "firmware/Clover/src/lights/Scenes.cpp"],
}


def device_header(path):
    """Device.h for a device.json, after checking every value. Missing values come from the example."""
    path = Path(path)

    def fail(message):
        sys.exit(f"{path}: {message}")

    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        sys.exit(f"Cannot read {path}: {error}")
    defaults = json.loads(DEVICE_EXAMPLE.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        fail("expected a JSON object")
    for section, values in data.items():
        if section not in defaults or not isinstance(values, dict):
            fail(f'unknown section "{section}"')
        for key in values:
            if key not in defaults[section]:
                fail(f'unknown setting "{section}.{key}"')
    lights = {**defaults["lights"], **data.get("lights", {})}
    room = {**defaults["room"], **data.get("room", {})}
    clock = {**defaults["time"], **data.get("time", {})}
    network = {**defaults["network"], **data.get("network", {})}

    def whole(name, value, low, high):
        if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
            fail(f"{name} must be a whole number from {low} to {high}")
        return value

    plates = lights["plates"]
    if not isinstance(plates, list) or not 1 <= len(plates) <= 4:
        fail("lights.plates must list 1 to 4 plates, each with its number of LEDs")
    for count in plates:
        whole("each plate's LED count", count, 1, MAX_LEDS)
    if sum(plates) > MAX_LEDS:
        fail(f"the plates have {sum(plates)} LEDs; the firmware drives at most {MAX_LEDS}")
    order = lights["byteOrder"]
    if not isinstance(order, str) or sorted(order) not in (sorted("RGB"), sorted("RGBW")):
        fail('lights.byteOrder must be the strip\'s channel order, such as "GRBW" or "GRB"')
    per_channel = whole("lights.milliampsPerChannel", lights["milliampsPerChannel"], 1, 60)
    cap = whole("lights.capMilliamps", lights["capMilliamps"], 20, MAX_CAP_MA)
    night = lights["nightLimitPercent"]
    if isinstance(night, bool) or not isinstance(night, int) or not 1 <= night < FLOWERS_MAX_PERCENT:
        fail(f"lights.nightLimitPercent must be from 1 to {FLOWERS_MAX_PERCENT - 1}: at {FLOWERS_MAX_PERCENT} % "
             "or more, the flowers' glow stops the light sensor from seeing the morning")
    dark, light = room["darkLux"], room["lightLux"]
    for name, value in (("room.darkLux", dark), ("room.lightLux", light)):
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 < value <= 1000:
            fail(f"{name} must be a number of lux above 0, up to 1000")
    if dark >= light:
        fail("room.darkLux must be below room.lightLux")
    zone = clock["timezone"]
    if not isinstance(zone, str) or len(zone) > 60 or not TZ.fullmatch(zone):
        fail('time.timezone must be a POSIX timezone, such as "UTC0" or "CST6CDT,M3.2.0,M11.1.0"')
    quiet = QUIET.fullmatch(clock["quietHours"]) if isinstance(clock["quietHours"], str) else None
    if not quiet:
        fail('time.quietHours must be "HH:MM-HH:MM" in local time, such as "19:00-07:00"')
    quiet_start = int(quiet[1]) * 60 + int(quiet[2])
    quiet_end = int(quiet[3]) * 60 + int(quiet[4])

    def text(name, value, low, high):
        if not isinstance(value, str) or not low <= len(value) <= high or not value.isprintable() or not value.isascii():
            fail(f"{name} must be {low} to {high} plain characters")
        # \? keeps "??" from reading as a trigraph.
        return value.replace("\\", "\\\\").replace('"', '\\"').replace("?", "\\?")

    hostname = network["hostname"]
    if not isinstance(hostname, str) or not HOSTNAME.fullmatch(hostname):
        fail("network.hostname must be 1 to 31 lowercase letters, digits and inner hyphens, such as clover")
    hotspot_name = text("network.hotspotName", network["hotspotName"], 1, 32)
    hotspot_password = text("network.hotspotPassword", network["hotspotPassword"], 8, 63)
    if path.resolve() != DEVICE_EXAMPLE.resolve() and network["hotspotPassword"] == defaults["network"]["hotspotPassword"]:
        print(f"Warning: {path.name} uses the example's hotspot password, which is public. Set your own.")

    return f"""// Generated by tools/v2.py from {path.name}. Change the JSON, not this file.
#pragma once
#include <stdint.h>

namespace clover::device {{

// Light plates in chain order, with the number of LEDs on each.
constexpr uint8_t plateCount = {len(plates)};
constexpr uint8_t ledsOnPlate[plateCount] = {{{", ".join(str(n) for n in plates)}}};
constexpr uint8_t ledCount = {sum(plates)};

// The order the strip takes its channels in, as indexes into red, green, blue and white.
constexpr const char* byteOrder = "{order}";
constexpr uint8_t channelCount = {len(order)};
constexpr uint8_t channelOrder[channelCount] = {{{", ".join(str("RGBW".index(c)) for c in order)}}};

constexpr uint16_t milliampsPerChannel = {per_channel};  // One channel at full
constexpr uint16_t capMilliamps = {cap};
constexpr uint8_t nightLimitPercent = {night};  // Of the cap, while the room is dark

constexpr float darkLux = {float(dark)!r}f;
constexpr float lightLux = {float(light)!r}f;

constexpr const char* posixTimezone = "{zone}";
// Quiet hours in local time, as minutes after midnight. The night limit applies between them.
constexpr uint16_t quietStartMinute = {quiet_start};
constexpr uint16_t quietEndMinute = {quiet_end};

constexpr const char* hostname = "{hostname}";  // Reached as {hostname}.local
constexpr const char* hotspotName = "{hotspot_name}";
constexpr const char* hotspotPassword = "{hotspot_password}";

}}  // namespace clover::device
"""


def update_proof(key, nonce, sha, size):
    """HMAC-SHA256(key, nonce ‖ image SHA-256 ‖ image size as 4 bytes, little-endian)."""
    return hmac.new(key, nonce + sha + size.to_bytes(4, "little"), hashlib.sha256).hexdigest()


def update_key():
    """v2's own update key for this family, created on first use. v1's key file is never touched."""
    family = family_root()
    path = key_folder() / f"{family.name if family else 'clover'}.v2.update-key"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        # Readable only by this user. Exclusive creation never replaces a key.
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as file:
            file.write(secrets.token_hex(32) + "\n")
        print(f"Created the v2 update key at {path}. Copy it to update from another computer.")
    text = path.read_text().strip()
    if not re.fullmatch(r"[0-9a-f]{64}", text):
        sys.exit(f"{path} is not a Clover update key. Restore it from a copy, or delete it and upload once over USB.")
    return text


def device_settings(args):
    """The merged device.json settings the firmware is built with."""
    defaults = json.loads(DEVICE_EXAMPLE.read_text(encoding="utf-8"))
    path = device_file(args)
    data = json.loads(Path(path).read_text(encoding="utf-8")) if path else {}
    return {section: {**values, **data.get(section, {})} for section, values in defaults.items()}


def device_file(args):
    """The family's device.json, a local one in this checkout, or none for the example's defaults."""
    if getattr(args, "device", None):
        return args.device
    family = family_root()
    found = family / "device.json" if family else CLOVER / "device.local.json"
    return found if found.is_file() else None


def prepare_sketch(args):
    """The sketch and build folder: this sketch, or a copy with the device's own Device.h."""
    device = device_file(args)
    if not device:
        return SKETCH, BUILD
    out = (family_root() or CLOVER) / "build" / "v2-custom"
    if out.is_symlink():
        sys.exit("Unexpected build link.")
    sketch = out / "sketch" / "Clover"
    if sketch.exists():
        shutil.rmtree(sketch)
    shutil.copytree(SKETCH, sketch)
    (sketch / DEVICE_HEADER).write_text(device_header(device), encoding="utf-8")
    print(f"Building with {device}")
    return sketch, out / "compiled"


def device(args):
    (SKETCH / DEVICE_HEADER).write_text(device_header(DEVICE_EXAMPLE), encoding="utf-8")
    print(f"Wrote {SKETCH / DEVICE_HEADER} from {DEVICE_EXAMPLE.name}.")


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
    sources = [SIM / "main.cpp", SIM / "Sim.cpp", SIM / "Parts.cpp", SIM / "Strip.cpp", SIM / "Network.cpp", SIM / "Ota.cpp",
               *sorted((SKETCH / "src").rglob("*.cpp"))]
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
    key, nonce, sha, size, expected = PROOF_VECTOR
    if update_proof(key, nonce, sha, size) != expected:
        sys.exit("tools/v2.py and the firmware disagree on the update proof.")
    if (SKETCH / DEVICE_HEADER).read_text(encoding="utf-8") != device_header(DEVICE_EXAMPLE):
        sys.exit(f"{DEVICE_HEADER} is out of date with {DEVICE_EXAMPLE.name}. Run: python3 tools/v2.py device")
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
    sketch, compiled = prepare_sketch(args)
    run(arduino_cli(), "compile", "--fqbn", BOARD, "--warnings", "all", "--build-path", compiled, sketch)
    image = compiled / "Clover.ino.bin"
    size = image.stat().st_size
    if size > APP_SLOT:
        sys.exit(f"The firmware is {size:,} bytes, more than the {APP_SLOT:,}-byte app slot.")
    print(f"Firmware: {size:,} bytes, {size * 100 // APP_SLOT}% of an app slot.")
    return sketch, compiled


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


def send_key(port, key):
    """Stores the update key on the board through its console, without ever printing the key."""
    print("Storing the update key on the board.")
    time.sleep(3)  # The board restarts after flashing, and its USB port comes back.
    monitor = subprocess.Popen([arduino_cli(), "monitor", "--port", port, "--config", "baudrate=115200", "--quiet"],
                               stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    heard = []

    def listen():
        for line in monitor.stdout:
            heard.append(line)

    threading.Thread(target=listen, daemon=True).start()
    try:
        time.sleep(2)
        monitor.stdin.write(f"key set {key}\n")
        monitor.stdin.flush()
        deadline = time.monotonic() + 15
        while time.monotonic() < deadline and not any("Update key saved." in line for line in heard):
            time.sleep(0.2)
    finally:
        monitor.terminate()
    if not any("Update key saved." in line for line in heard):
        sys.exit("The board didn't confirm the update key. Open `tools/v2.py monitor` and check it with `key`.")
    print("Update key stored. Updates over Wi-Fi now work with this computer's key.")


def send_over_wifi(address, image, key):
    """Sends the image to /api/update, with a proof for one nonce from the board."""
    base = address.rstrip("/")
    try:
        with urllib.request.urlopen(base + "/api/update", timeout=10) as response:
            challenge = json.load(response)
    except (HTTPError, URLError, OSError, ValueError) as error:
        sys.exit(f"Couldn't reach the board at {base}: {error}")
    firmware = image.read_bytes()
    if len(firmware) > challenge["space"]:
        sys.exit("The new firmware doesn't fit in the board's app slot. Update over USB.")
    sha = hashlib.sha256(firmware).digest()
    proof = update_proof(bytes.fromhex(key), bytes.fromhex(challenge["nonce"]), sha, len(firmware))
    request = urllib.request.Request(base + "/api/update", data=firmware, method="POST", headers={
        "Content-Type": "application/octet-stream", "X-Update-Size": str(len(firmware)),
        "X-Update-SHA256": sha.hex(), "X-Update-Proof": proof})
    print(f"Sending {len(firmware):,} bytes over Wi-Fi to {base}")
    try:
        with urllib.request.urlopen(request, timeout=300) as response:
            print(f"The board says: {response.read().decode(errors='replace')}.")
    except HTTPError as error:
        sys.exit(f"The board kept its firmware: {error.read().decode(errors='replace')}.")
    except (URLError, OSError) as error:
        # The board closes the connection at once for a wrong proof, so that shows here too.
        sys.exit(f"The upload broke off: {error}. The board keeps its firmware; its console's `update` says why.")
    print("It restarts into the new firmware on trial, and keeps it after 2 minutes on Wi-Fi.")


def upload(args):
    key = update_key()
    sketch, compiled = build(args)
    if args.wifi:
        address = args.address or f"http://{device_settings(args)['network']['hostname']}.local"
        send_over_wifi(address, compiled / "Clover.ino.bin", key)
        return
    port = args.port or detect_port()
    print(f"Uploading to {port}")
    run(arduino_cli(), "upload", "--fqbn", BOARD, "--input-dir", compiled, "--port", port, sketch)
    send_key(port, key)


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
    commands.add_parser("device", help=f"regenerate {DEVICE_HEADER} from {DEVICE_EXAMPLE.name}").set_defaults(
        run=device)
    device_help = "device settings (default: device.json in a family repo, or device.local.json here)"
    command = commands.add_parser("build", help="compile the firmware; never flashes")
    command.add_argument("--device", type=Path, help=device_help)
    command.set_defaults(run=build)
    for name, action, text in (("upload", upload, "build, then flash over USB"),
                               ("monitor", monitor, "open the USB console")):
        command = commands.add_parser(name, help=text)
        command.add_argument("--port", help="serial port such as COM5 or /dev/ttyACM0 (detected when omitted)")
        if action is upload:
            command.add_argument("--device", type=Path, help=device_help)
            command.add_argument("--wifi", action="store_true", help="send the update over Wi-Fi instead of USB")
            command.add_argument("--address", help="the board's address for --wifi (default: http://<hostname>.local)")
        command.set_defaults(run=action)
    args = parser.parse_args()
    args.run(args)


if __name__ == "__main__":
    main()
