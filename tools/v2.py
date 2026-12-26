#!/usr/bin/env python3
"""Set up, test, simulate, build, upload and watch the Clover v2 core firmware on Windows, macOS or Linux.

v2 lives beside v1 on the v2 branch, so it has its own small tool. It joins clover.py when v2
replaces v1. Only `upload` and `bench` write to a board. `sim` runs the real firmware on this computer
against a simulated board.
"""
from argparse import ArgumentParser
import base64
from concurrent.futures import ThreadPoolExecutor
import gzip
import hashlib
import hmac
import html
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import signal
import socket
import string
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
import zlib
from urllib.error import HTTPError, URLError

sys.path.insert(0, str(Path(__file__).resolve().parent))
from clover import CLOVER, arduino_cli, family_root, key_folder, run  # noqa: E402
import qr  # noqa: E402

CORE = "esp32:esp32@3.3.13"
CORE_INDEX = "https://espressif.github.io/arduino-esp32/package_esp32_index.json"
BOARD = "esp32:esp32:XIAO_ESP32C5:PSRAM=enabled,CDCOnBoot=cdc"
SKETCH = CLOVER / "firmware" / "Clover"
SIM = CLOVER / "firmware" / "sim"
BENCH = CLOVER / "firmware" / "BenchTest"
# Clover's own files that the bench test is built with, so its pins, cap and LED driver can't drift.
BENCH_SHARED = ["partitions.csv", "src/Device.h", "src/board", "src/core/Health.h", "src/core/Health.cpp",
                "src/lights/LedStrip.h", "src/lights/LedStrip.cpp", "src/lights/Pipeline.h", "src/lights/Pipeline.cpp",
                "src/net", "src/power", "src/store/Fittings.h", "src/store/Fittings.cpp", "src/web/Json.h",
                "src/web/Json.cpp"]
HOTSPOT = "192.168.71.1"  # The first of hotspotRanges in src/net/HotspotRange.h
BENCH_PORT = 2323  # WifiConsole::port in firmware/BenchTest
WEB_TEST = CLOVER / "tests/v2/web_test.py"
CABLE_TEST = CLOVER / "tests/v2/cable_test.py"
TOOL_TEST = CLOVER / "tests/v2/tool_test.py"
SCENARIOS = CLOVER / "tests" / "v2" / "sim"
EXE = ".exe" if sys.platform == "win32" else ""
TEST_SECONDS = 600  # For one program or scenario. The slowest takes about a minute, and four on GitHub's oldest machine.
RESTART_EXIT = 75  # The simulator's "boot me again" exit code. See firmware/sim/main.cpp.
APP_SLOT = 0x300000  # Size of each app partition in firmware/Clover/partitions.csv.
APP_LIMIT = APP_SLOT * 9 // 10  # The last tenth is kept for fixes: an app too big to update is stuck.
WEB_APP = CLOVER / "app"
APP_STUB = CLOVER / "firmware" / "app-stub"  # The page served by firmware built without the app
SETUP_PAGE = CLOVER / "firmware" / "setup-page"  # The hotspot's page, served beside either
BUNDLE = Path("src") / "web" / "Bundle.cpp"  # Inside the sketch
FIXED_NAME = re.compile(r".+-[A-Za-z0-9_-]{8,}\.[a-z0-9]+")  # With a hash in its name, a file never changes.
TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
         ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml",
         ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
         ".webmanifest": "application/manifest+json"}
TEXT = {".html", ".js", ".css", ".svg"}  # Windows may check these out with other line ends.
DEVICE_EXAMPLE = CLOVER / "device.example.json"
DEVICE_HEADER = Path("src") / "Device.h"  # Inside the sketch
LETTERING = CLOVER / "app" / "src" / "styles" / "fonts" / "nunito.woff2"  # The card's
CARD = CLOVER / "tools" / "card.html"  # The setup hotspot's card, with $names to fill in
MAX_LEDS, MAX_PLATES = 14, 4  # maxLeds and maxPlates in src/lights/Pipeline.h
MAX_CAP_MA = 150  # ceilingMilliamps there. The fuse holds 0.25 A in a cool room and less in a warm case.
# Light readings stop counting once the flowers draw this share of the cap (Veml7700::flowersMaxPercent).
# A night limit at or above it would hide the morning from the light sensor.
FLOWERS_MAX_PERCENT = 8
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
# The code for "Clover" 30 times (version 9), read back by a phone maker's own reader
QR_VECTOR = "2b4420abf7f5dfabe2978c31d83e44abdc1f5ca42041d7bd72977898c1d343f2"
# The ESP32-C5's own USB serial and JTAG port.
USB_IDS = {("303A", "1001")}
FAKE_BOARD = ["tests/v2/board.cpp", "firmware/Clover/src/store/Record.cpp", "firmware/Clover/src/store/Flash.cpp",
              "firmware/Clover/src/store/CareLog.cpp", "firmware/Clover/src/store/CareLogTend.cpp",
              "firmware/Clover/src/store/Packed.cpp", "firmware/sim/Miniz.cpp",
              "firmware/Clover/src/third_party/littlefs/lfs.c", "firmware/Clover/src/third_party/littlefs/lfs_util.c"]
HOST_TESTS = {
    "v2-bench-test": ["tests/v2/bench.cpp", "firmware/BenchTest/src/Bench.cpp",
                      "firmware/Clover/src/power/SupplyMonitor.cpp", "firmware/Clover/src/lights/Pipeline.cpp"],
    "v2-core-test": ["tests/v2/core.cpp", "firmware/Clover/src/power/SupplyMonitor.cpp",
                     "firmware/Clover/src/status/Button.cpp", "firmware/Clover/src/status/StatusLight.cpp"],
    "v2-sensors-test": ["tests/v2/sensors.cpp", "firmware/Clover/src/bus/Sensirion.cpp",
                        "firmware/Clover/src/sensors/Parts.cpp", "firmware/Clover/src/core/Calendar.cpp"],
    "v2-time-test": ["tests/v2/time.cpp", "firmware/Clover/src/time/TimeZone.cpp",
                     "firmware/Clover/src/core/Calendar.cpp"],
    "v2-network-test": ["tests/v2/network.cpp", "firmware/Clover/src/net/Connection.cpp",
                "firmware/Clover/src/net/WifiBox.cpp", "firmware/Clover/src/net/HotspotNames.cpp",
                "firmware/Clover/src/net/HotspotRange.cpp", "firmware/Clover/src/net/HotspotGuard.cpp"],
    "v2-updates-test": ["tests/v2/updates.cpp", "firmware/Clover/src/update/Sha256.cpp",
                        "firmware/Clover/src/update/UpdateEngine.cpp"],
    "v2-lights-test": ["tests/v2/lights.cpp", "firmware/Clover/src/lights/Pipeline.cpp",
                       "firmware/Clover/src/lights/Scenes.cpp"],
    "v2-store-test": ["tests/v2/store.cpp", *FAKE_BOARD],
    "v2-tend-test": ["tests/v2/tend.cpp", *FAKE_BOARD],
    "v2-pack-test": ["tests/v2/pack.cpp", *FAKE_BOARD, "firmware/Clover/src/store/RoomHistory.cpp",
                     "firmware/Clover/src/core/Calendar.cpp"],
    "v2-api-test": ["tests/v2/api.cpp", *FAKE_BOARD,
                    *("firmware/Clover/src/" + name for name in (
                        "web/Say.cpp", "web/Speech.cpp",
                        "web/Api.cpp", "web/Access.cpp", "web/Entries.cpp", "web/Json.cpp", "store/Settings.cpp",
                        "store/Fittings.cpp",
                        "store/RoomHistory.cpp", "store/VocSave.cpp", "store/StoreTask.cpp", "core/Calendar.cpp",
                        "time/TimeZone.cpp", "update/Sha256.cpp", "lights/Scenes.cpp",
                        "lights/Pipeline.cpp", "net/WifiBox.cpp"))],
    "v2-keep-test": ["tests/v2/keep.cpp", *FAKE_BOARD,
                     *("firmware/Clover/src/" + name for name in (
                         "store/Settings.cpp", "store/RoomHistory.cpp", "store/VocSave.cpp", "store/StoreTask.cpp",
                         "core/Calendar.cpp", "sensors/Parts.cpp", "time/TimeZone.cpp"))],
}
HOST_TESTS["v2-say-test"] = ["tests/v2/say.cpp", *HOST_TESTS["v2-api-test"][1:]]


def device_header(path, password=None, public=False):
    """Device.h for a device.json, after checking every value. Missing values come from the example.

    password: the hotspot's, when the file doesn't choose one.
    public: for the image that serves every Clover. It has no lights and no password: each board is told its
    own lights over USB, and makes its own password.
    """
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
    if password:
        network["hotspotPassword"] = password

    def whole(name, value, low, high):
        if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
            fail(f"{name} must be a whole number from {low} to {high}")
        return value

    plates = lights["plates"]
    if not isinstance(plates, list) or len(plates) > MAX_PLATES:
        fail(f"lights.plates must list up to {MAX_PLATES} plates, each with its number of LEDs, or none")
    for count in plates:
        whole("each plate's LED count", count, 1, MAX_LEDS)
    if sum(plates) > MAX_LEDS:
        fail(f"the plates have {sum(plates)} LEDs; the firmware drives at most {MAX_LEDS}")
    order = lights["byteOrder"]
    if not isinstance(order, str) or sorted(order) not in (sorted("RGB"), sorted("RGBW")):
        fail('lights.byteOrder must be the strip\'s channel order, such as "GRBW" or "GRB"')
    per_channel = whole("lights.milliampsPerChannel", lights["milliampsPerChannel"], 10, 60)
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
    offset = room["temperatureOffsetC"]
    if isinstance(offset, bool) or not isinstance(offset, (int, float)) or not -10 <= offset <= 10:
        fail("room.temperatureOffsetC must be a number of degrees from -10 to 10")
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
    if public:
        plates, hotspot_password = [], ""

    return f"""// Generated by tools/v2.py from {path.name}. Change the JSON, not this file.
// What a board goes by until it's told otherwise over USB. See src/store/Fittings.h and src/store/Settings.h.
#ifndef CLOVER_DEVICE_H  // Not a pragma, so the simulator can be built with another one of these
#define CLOVER_DEVICE_H
#include <stdint.h>

namespace clover::device {{

// Light plates in chain order, with the number of LEDs on each. None for a Clover without lights.
constexpr uint8_t plateCount = {len(plates)};
constexpr uint8_t ledsOnPlate[{MAX_PLATES}] = {{{", ".join(str(n) for n in plates)}}};
constexpr const char* byteOrder = "{order}";  // The order the strip takes its channels in

constexpr uint16_t milliampsPerChannel = {per_channel};  // One channel at full
constexpr uint16_t capMilliamps = {cap};
constexpr uint8_t nightLimitPercent = {night};  // Of the cap, while the room is dark

constexpr float darkLux = {float(dark)!r}f;
constexpr float lightLux = {float(light)!r}f;
constexpr float temperatureOffsetC = {float(offset)!r}f;  // Added to what the sensor reads

constexpr const char* posixTimezone = "{zone}";
// Quiet hours in local time, as minutes after midnight. The night limit applies between them.
constexpr uint16_t quietStartMinute = {quiet_start};
constexpr uint16_t quietEndMinute = {quiet_end};

constexpr const char* hostname = "{hostname}";  // Reached as {hostname}.local
constexpr const char* hotspotName = "{hotspot_name}";
constexpr const char* hotspotPassword = "{hotspot_password}";{"  // Each board makes its own." if public else ""}

}}  // namespace clover::device

#endif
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


def build_folder():
    """Where builds go: the family's own folder, or this checkout's. Git ignores it."""
    return (family_root() or CLOVER) / "build"


def private_folder(path):
    """Makes a folder that only this user can open, for what holds the hotspot's password. An older one is closed too."""
    if path.is_symlink():
        sys.exit("Unexpected build link.")
    path.mkdir(mode=0o700, parents=True, exist_ok=True)
    path.chmod(0o700)
    return path


def hotspot_password(args):
    """The hotspot's password: the family's choice, or a random one that is kept between builds.

    The example's is public, so a file that still has it hasn't chosen one.
    """
    chosen = device_settings(args)["network"]["hotspotPassword"]
    if chosen != json.loads(DEVICE_EXAMPLE.read_text(encoding="utf-8"))["network"]["hotspotPassword"]:
        return chosen
    path = build_folder() / "hotspot-password"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        letters = "abcdefghjkmnpqrstuvwxyz23456789"  # None that look alike
        made = "-".join("".join(secrets.choice(letters) for _ in range(4)) for _ in range(3))
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as file:
            file.write(made + "\n")
        print(f"Made a password for the setup hotspot, kept in {path}. Without that file, the next build has a new one.")
    password = path.read_text(encoding="utf-8").strip()
    if not 8 <= len(password) <= 63 or not password.isascii() or not password.isprintable():
        sys.exit(f"{path} is not a hotspot password. Delete it, and the next build makes a new one.")
    return password


def write_device(args, sketch):
    """Gives a copied sketch its own Device.h, and makes the card that goes with it."""
    device = device_file(args)
    (sketch / DEVICE_HEADER).write_text(device_header(device or DEVICE_EXAMPLE, hotspot_password(args)), encoding="utf-8")
    if device:
        print(f"Building with {device}")
    write_card(own_network(args))


def own_network(args):
    """What the firmware built here goes by on the network, unless its board was told otherwise."""
    device_header(device_file(args) or DEVICE_EXAMPLE)  # Checks the settings.
    return {**device_settings(args)["network"], "hotspotPassword": hotspot_password(args)}


def card(args):
    if not args.usb:
        write_card(own_network(args))
        return
    port = args.port or detect_port()
    print(f"Asking the board on {port}")
    answer = ask_board(port, "api device", r'\{"api":"device",.*"status":200\}')
    if not answer:
        sys.exit("The board didn't answer. Update it first: python3 tools/v2.py upload")
    write_card(json.loads(answer[0])["reply"]["network"])


def write_card(network):
    """A card to print: the hotspot's name and password, with a QR code to join it and one to open Clover."""
    name, password = network["hotspotName"], network["hotspotPassword"]
    join = "WIFI:T:WPA;S:{};P:{};;".format(*(re.sub(r'([\\;,:"])', r"\\\1", text) for text in (name, password)))
    path = build_folder() / "hotspot-card.html"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.touch(mode=0o600)
    path.chmod(0o600)  # One from an older build may be open to others.
    card = string.Template(CARD.read_text(encoding="utf-8")).substitute(
        name=html.escape(name), password=html.escape(password), hostname=network["hostname"], address=HOTSPOT,
        lettering=base64.b64encode(LETTERING.read_bytes()).decode(),
        join=qr.svg(join, "QR code to join Clover's Wi-Fi"),
        open=qr.svg(f"http://{HOTSPOT}/setup", "QR code to open Clover"))
    path.write_text(card, encoding="utf-8", newline="\n")
    print(f"The hotspot's card, to print: {path}")


def bundle_source(folder):
    """Bundle.cpp for a folder of web files and the setup page: each compressed, with a tag that changes when it does."""
    folder = Path(folder)
    if not (folder / "index.html").is_file():
        sys.exit(f"{folder} has no index.html.")
    lines = ["// Generated by tools/v2.py from a folder of web files. Don't edit.", '#include "Bundle.h"', "",
             "namespace clover {", ""]
    table = []
    files = [(file, "/" + file.relative_to(root).as_posix()) for root in (folder, SETUP_PAGE)
             for file in sorted(root.rglob("*")) if file.is_file() and file.suffix not in (".map", ".gz")]
    if len({path for _, path in files}) < len(files):
        sys.exit(f"{folder} has a file with the same name as one of the setup page's.")
    for file, path in files:
        if file.suffix not in TYPES:
            sys.exit(f"{file}: Clover doesn't know what type of file this is.")
        if not re.fullmatch(r"[A-Za-z0-9._/-]+", path):
            sys.exit(f"{file}: use only letters, digits, dots, dashes and underscores in names.")
        plain = file.read_bytes().replace(b"\r\n", b"\n") if file.suffix in TEXT else file.read_bytes()
        packed = packed_already(file, plain) or gzip.compress(plain, 9, mtime=0)
        tag = hashlib.sha256(plain).hexdigest()[:16]
        name = f"file{len(table)}"
        lines.append(f"static const uint8_t {name}[] = {{")
        lines += ["    " + " ".join(f"0x{byte:02x}," for byte in packed[at:at + 16]) for at in range(0, len(packed), 16)]
        lines += ["};", ""]
        # The app's page says that it looks for a newer one by itself. So a phone can open it where Clover isn't.
        fixed = "true" if FIXED_NAME.fullmatch(file.name) or b'<meta name="kept"' in plain else "false"
        shown = {"/index.html": "/", "/setup.html": "/setup"}.get(path, path)
        within = script_hash(plain) if file.suffix == ".html" else None
        script = f'"{within}"' if within else "nullptr"
        table.append(f'    {{"{shown}", "{TYPES[file.suffix]}", "\\"{tag}\\"", {fixed}, {name}, sizeof {name}, {script}}},')
    lines += ["const BundleFile bundle[] = {", *table, "};",
              "const uint32_t bundleCount = sizeof bundle / sizeof bundle[0];", "", "}  // namespace clover", ""]
    return "\n".join(lines)


def packed_already(file, plain):
    """The app's build compresses its files better than Python can, and leaves the result beside each one."""
    try:
        packed = file.with_name(file.name + ".gz").read_bytes()
        return packed if gzip.decompress(packed) == plain else None
    except (OSError, EOFError, zlib.error):
        return None


def script_hash(page):
    """How a security policy names the script that a page has inside it, and the map of its files, or None."""
    found = re.findall(rb'<script( type="importmap")?>(.*?)</script>', page, re.S)
    if len(found) > len({kind for kind, _ in found}):
        sys.exit("Only one script and one map may stand in a page. The others need files of their own.")
    return " ".join(f"'sha256-{base64.b64encode(hashlib.sha256(words).digest()).decode()}'" for _, words in found) or None


def bundle_tags(source):
    """What a Bundle.cpp serves, without its compressed bytes: those differ between zlib versions."""
    return re.findall(r'^    \{"(.+?)", "(.+?)", "(.+?)", (true|false)', source, re.M)


def write_bundle(args):
    (SKETCH / BUNDLE).write_text(bundle_source(APP_STUB), encoding="utf-8", newline="\n")
    print(f"Wrote {SKETCH / BUNDLE} from {APP_STUB} and {SETUP_PAGE}.")


def node_version():
    """The version of Node on this computer, such as (24, 11), or (0, 0) if there's none."""
    node = shutil.which("node")
    found = re.match(r"v(\d+)\.(\d+)", run(node, "--version", capture=True, check=False)) if node else None
    return (int(found[1]), int(found[2])) if found else (0, 0)


def built_app():
    """The folder with the built app. The app is built first if it never was, or has changed since."""
    made = WEB_APP / "dist" / "index.html"
    parts = [WEB_APP / "package-lock.json", *(path for name in ("src", "assets", "tools") for path in (WEB_APP / name).rglob("*"))]
    if made.exists() and all(path.stat().st_mtime_ns <= made.stat().st_mtime_ns for path in parts if path.is_file()):
        return made.parent
    npm = shutil.which("npm")
    if not npm or node_version() < (22, 18):
        sys.exit("First the app has to be built, and that takes Node 24. Install it from https://nodejs.org and run this again.\n"
                 "The install page has a Clover with the app in it and needs nothing on this computer. See docs/v2/wiring.md.\n"
                 "With --stub, Clover has a page that only says it's running.")
    tools = WEB_APP / "node_modules" / ".package-lock.json"  # npm writes it last.
    if not tools.exists() or tools.stat().st_mtime_ns < parts[0].stat().st_mtime_ns:
        run(npm, "--prefix", WEB_APP, "ci", "--no-audit", "--no-fund")
    run(npm, "--prefix", WEB_APP, "run", "build")
    return made.parent


def chosen_app(args):
    """The folder with the app to build in, or None for the stub page."""
    return None if args.stub else args.app_dir or built_app()


def prepare_sketch(args):
    """A copy of the sketch with the device's own Device.h, and the app. Also its build folder."""
    app = chosen_app(args)
    public = getattr(args, "public", False)
    out = private_folder(build_folder() / ("v2-public" if public else "v2"))
    sketch = out / "sketch" / "Clover"
    if sketch.exists():
        shutil.rmtree(sketch)
    shutil.copytree(SKETCH, sketch)
    if public:
        (sketch / DEVICE_HEADER).write_text(device_header(DEVICE_EXAMPLE, public=True), encoding="utf-8")
        print("Building the image for every Clover, without lights or a password.")
    else:
        write_device(args, sketch)
    if app:
        (sketch / BUNDLE).write_text(bundle_source(app), encoding="utf-8", newline="\n")
        print(f"Building with the app in {app}")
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


def is_current(target, parts):
    """Whether an object is newer than all that it was made from, which the compiler listed in `parts`."""
    if not target.exists() or not parts.exists():
        return False
    made = target.stat().st_mtime_ns
    names = re.split(r"(?<!\\)\s+", parts.read_text(encoding="utf-8").replace("\\\n", " ").removeprefix("made: ").strip())
    return all(name.exists() and name.stat().st_mtime_ns < made
               for name in (Path(__file__), *(Path(name.replace("\\ ", " ")) for name in names)))


def compile_each(sources, folder, *flags):
    """Compile files side by side, unless a folder has them already. Returns their objects."""
    def one(source):
        target = Path(folder) / ("-".join(source.with_suffix("").parts[-3:]) + ".o")
        parts = target.with_suffix(".d")
        if not is_current(target, parts):
            # The only C is vendored and kept exactly as published, so its style warnings are silenced.
            if source.suffix == ".c":
                language = [compiler(("cc", "gcc", "clang")), "-std=c99", "-O2", "-w",
                            *(SKETCH / "build_opt.h").read_text(encoding="utf-8").split()]
            else:
                language = [compiler(), "-std=c++17", "-O1", "-Wall", "-Wextra", "-Werror", "-pthread",
                            "-I", SKETCH / "src", "-I", SIM / "include", *flags]
            run(*language, "-MMD", "-MF", parts, "-MT", "made", "-c", source, "-o", target)
        return target

    with ThreadPoolExecutor(os.cpu_count() or 2) as pool:
        return list(pool.map(one, sources))


def link(program, objects):
    run(compiler(), "-pthread", *objects, "-o", program, *(["-lws2_32"] if sys.platform == "win32" else []))


def build_sim(folder, app=None, public=False):
    """Compile the real sketch and its modules, including vendored C, with the simulated board.

    public: with the values of the image that serves every Clover, in a program of its own.
    """
    program = Path(folder) / (("clover-sim-public" if public else "clover-sim") + EXE)
    modules = sorted((SKETCH / "src").rglob("*.cpp"))
    if app:
        made = Path(folder) / "app" / "Bundle.cpp"
        made.parent.mkdir(exist_ok=True)
        source = bundle_source(app)
        if not made.exists() or made.read_text(encoding="utf-8") != source:
            made.write_text(source, encoding="utf-8")
        shutil.copy2(SKETCH / "src" / "web" / "Bundle.h", made.parent)  # Beside it, as in the sketch
        modules = [made if source == SKETCH / BUNDLE else source for source in modules]
    objects = []
    if public:
        # Only the module that knows a board's own lights and names is another one.
        fittings = SKETCH / "src" / "store" / "Fittings.cpp"
        modules.remove(fittings)
        header = Path(folder) / "public" / DEVICE_HEADER.name
        header.parent.mkdir(exist_ok=True)
        text = device_header(DEVICE_EXAMPLE, public=True)
        if not header.exists() or header.read_text(encoding="utf-8") != text:
            header.write_text(text, encoding="utf-8")
        objects = compile_each([fittings], header.parent, "-include", header)
    link(program, objects + compile_each([*sorted(SIM.glob("*.cpp")), *modules,
                                          *sorted((SKETCH / "src" / "third_party").rglob("*.c"))], folder))
    return program


def boot(program, script=None, quiet=False, extra=()):
    """Run the simulator, booting it again whenever the firmware restarts. Returns the exit code and output.
    A quiet one is a test, and has no more time than the others."""
    reason, line, hardware, output = "power", 0, None, []
    while True:
        command = [str(program), "--reset-reason", reason]
        command += ["--script", str(script)] if script else []
        command += ["--from-line", str(line)] if line else []
        command += ["--hardware", hardware] if hardware else []
        command += [str(part) for part in extra]
        result = subprocess.run(command, stderr=subprocess.PIPE, stdout=subprocess.PIPE if quiet else None,
                                encoding="utf-8", errors="replace", timeout=TEST_SECONDS if quiet else None)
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


def said_by(*command):
    """Runs a test program. Returns whether it passed, and what it said."""
    name = Path(str(command[command[0] == sys.executable])).name  # The script, when Python runs one
    # Into a file: a pipe stays open for as long as anything that the program started still runs.
    with tempfile.TemporaryFile() as out:
        program = subprocess.Popen([str(part) for part in command], stdout=out, stderr=subprocess.STDOUT)
        late = False
        try:
            program.wait(TEST_SECONDS)
        except subprocess.TimeoutExpired:
            late = True
            # Asked nicely, a script stops what it started and says where it was.
            program.terminate() if os.name == "nt" else program.send_signal(signal.SIGINT)
            try:
                program.wait(10)
            except subprocess.TimeoutExpired:
                program.kill()
                program.wait()
        out.seek(0)
        said = "\n".join(out.read().decode("utf-8", "replace").splitlines()).rstrip()
    if late:
        return False, f"{said}\n{name} was stopped after {TEST_SECONDS} seconds."
    if program.returncode:
        said += f"\n{name} failed with exit code {program.returncode}"
    return not program.returncode, said


def test(args):
    key, nonce, sha, size, expected = PROOF_VECTOR
    if update_proof(key, nonce, sha, size) != expected:
        sys.exit("tools/v2.py and the firmware disagree on the update proof.")
    if (SKETCH / DEVICE_HEADER).read_text(encoding="utf-8") != device_header(DEVICE_EXAMPLE):
        sys.exit(f"{DEVICE_HEADER} is out of date with {DEVICE_EXAMPLE.name}. Run: python3 tools/v2.py device")
    if hashlib.sha256(repr(qr.matrix(b"Clover" * 30)).encode()).hexdigest() != QR_VECTOR:
        sys.exit("tools/qr.py draws a different code than the one that was checked with a real reader.")
    if bundle_tags((SKETCH / BUNDLE).read_text(encoding="utf-8")) != bundle_tags(bundle_source(APP_STUB)):
        sys.exit(f"{BUNDLE} is out of date with {APP_STUB} or {SETUP_PAGE}. Run: python3 tools/v2.py bundle")
    with tempfile.TemporaryDirectory() as scratch:
        jobs = [lambda: said_by(sys.executable, TOOL_TEST)]
        for name, sources in HOST_TESTS.items():
            program = Path(scratch) / (name + EXE)
            link(program, compile_each([CLOVER / source for source in sources], scratch))
            jobs.append(lambda program=program: said_by(program))
        sim = build_sim(scratch)
        jobs.append(lambda: said_by(sys.executable, WEB_TEST, sim))
        public = build_sim(scratch, public=True)
        jobs.append(lambda: said_by(sys.executable, CABLE_TEST, public))

        def play(scenario):
            flash = Path(scratch) / (scenario.stem + ".flash")  # A new board for each
            try:
                code, output = boot(sim, scenario, quiet=True, extra=["--flash", flash])
            except subprocess.TimeoutExpired:
                return False, f"Scenario {scenario.name} was stopped after {TEST_SECONDS} seconds."
            if code:
                return False, f"Scenario {scenario.name} failed:\n" + "\n".join(output.splitlines()[-25:])
            return True, f"Scenario {scenario.name} passed"

        jobs += [lambda scenario=scenario: play(scenario) for scenario in sorted(SCENARIOS.glob("*.sim"))]
        failed = 0
        # None needs another, so they run side by side. What they say comes in the same order each time.
        with ThreadPoolExecutor(os.cpu_count() or 2) as pool:
            for passed, said in pool.map(lambda job: job(), jobs):
                print(said, file=sys.stdout if passed else sys.stderr, flush=True)
                failed += not passed
        if failed:
            sys.exit(f"{failed} test program(s) or scenario(s) failed.")


def simulate(args):
    if args.lan and not args.web:
        sys.exit("--lan needs --web <port>.")
    if args.hotspot and not args.web:
        sys.exit("--hotspot needs --web <port>.")
    if args.build:
        os.umask(0o077)  # What's built is private. A folder that was there already keeps its own mode.
        args.build.mkdir(parents=True, exist_ok=True)
        print(build_sim(args.build, args.app_dir, args.public))
        return
    app = chosen_app(args) if args.web else args.app_dir
    with tempfile.TemporaryDirectory() as scratch:
        program = build_sim(scratch, app, args.public)
        extra = ["--flash", args.flash or Path(scratch) / "flash"]
        if args.web:
            extra += ["--lan" if args.lan else "--web", args.web]
            print(f"Clover's web server will be at http://localhost:{args.web}"
                  + (", and open to your whole network." if args.lan else "."))
        if args.hotspot:
            extra += ["--hotspot", args.hotspot]
            print(f"Its setup hotspot will be at http://localhost:{args.hotspot}/setup while it's on. Type `hotspot` to start it.")
        try:
            code, _ = boot(program, args.script, extra=extra)
        except KeyboardInterrupt:
            code = 0
    sys.exit(code)


def build(args):
    sketch, compiled = prepare_sketch(args)
    options = []
    if getattr(args, "public", False):
        # Asserts name their file with its whole path, and that names whoever built it. A core from an earlier build has
        # such paths too, so it's compiled again.
        flags = " ".join(f'"-fmacro-prefix-map={folder}=."' for folder in (Path.home(), CLOVER))
        options = ["--clean", "--build-property", f"compiler.c.extra_flags={flags}", "--build-property", f"compiler.cpp.extra_flags={flags}"]
    run(arduino_cli(), "compile", "--fqbn", BOARD, "--warnings", "all", "--build-path", compiled, *options, sketch)
    image = compiled / "Clover.ino.bin"
    size = image.stat().st_size
    if size > APP_LIMIT:
        sys.exit(f"The firmware is {size:,} bytes, more than {APP_LIMIT:,}: 90% of the app slot.")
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


def ask_board(port, line, pattern):
    """Types a line on the board's console. Returns the match in what it answers, or None after 15 seconds."""
    monitor = subprocess.Popen([arduino_cli(), "monitor", "--port", port, "--config", "baudrate=115200", "--quiet"],
                               stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                               encoding="utf-8", errors="replace")
    heard = []

    def listen():
        for line in monitor.stdout:
            heard.append(line)

    threading.Thread(target=listen, daemon=True).start()
    try:
        time.sleep(2)
        monitor.stdin.write(line + "\n")
        monitor.stdin.flush()
        deadline = time.monotonic() + 15
        while time.monotonic() < deadline:
            found = re.search(pattern, "".join(list(heard)))
            if found:
                return found
            time.sleep(0.2)
        return None
    finally:
        monitor.terminate()


def send_key(port, key):
    """Stores the update key on the board through its console, without ever printing the key."""
    print("Storing the update key on the board.")
    time.sleep(3)  # The board restarts after flashing, and its USB port comes back.
    if not ask_board(port, f"key set {key}", "Update key saved"):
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
    if args.erase and args.wifi:
        sys.exit("--erase works over USB only.")
    key = update_key()
    sketch, compiled = build(args)
    if args.wifi:
        address = args.address or f"http://{device_settings(args)['network']['hostname']}.local"
        send_over_wifi(address, compiled / "Clover.ino.bin", key)
        return
    port = args.port or detect_port()
    print(f"Uploading to {port}")
    board = BOARD
    if args.erase:
        print("Erasing the whole board first: its records, settings, Wi-Fi network and update key.")
        board += ",EraseFlash=all"
    run(arduino_cli(), "upload", "--fqbn", board, "--input-dir", compiled, "--port", port, sketch)
    send_key(port, key)


def prepare_bench(args):
    """A copy of the bench test with Clover's own files beside it: a sketch can't include files outside its folder."""
    out = private_folder(build_folder() / "v2-bench")
    sketch = out / "sketch" / "BenchTest"
    if sketch.exists():
        shutil.rmtree(sketch)
    shutil.copytree(BENCH, sketch)
    for name in BENCH_SHARED:
        if (SKETCH / name).is_dir():
            shutil.copytree(SKETCH / name, sketch / name)
        else:
            (sketch / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(SKETCH / name, sketch / name)
    write_device(args, sketch)
    return sketch, out / "compiled"


def bench(args):
    if args.wifi:
        bench_console(args.address or f"{device_settings(args)['network']['hostname']}.local")
        return
    sketch, compiled = prepare_bench(args)
    run(arduino_cli(), "compile", "--fqbn", BOARD, "--warnings", "all", "--build-path", compiled, sketch)
    if args.build_only:
        return
    port = args.port or detect_port()
    print(f"Uploading the BENCH TEST to {port}. It is not the normal firmware.")
    run(arduino_cli(), "upload", "--fqbn", BOARD, "--input-dir", compiled, "--port", port, sketch)
    print("The lights stay dark until you type a run. Open its console with: python3 tools/v2.py monitor\n"
          "On the wall charger: python3 tools/v2.py bench --wifi\n"
          "When you finish, put the normal firmware back: python3 tools/v2.py upload")


def bench_console(address):
    """The bench test's console over Wi-Fi. Clover stops the run if this computer goes silent."""
    try:
        link = socket.create_connection((address, BENCH_PORT), timeout=10)
    except OSError as error:
        sys.exit(f"Couldn't reach the bench test at {address}: {error}")
    print(f"Bench test at {address}. Press Ctrl+C to leave, which also stops a run.")

    def typed():
        try:
            while True:
                keys = os.read(0, 1024)
                if not keys:
                    return
                link.sendall(keys)
        except OSError:
            pass  # The main loop reports a lost link.

    threading.Thread(target=typed, daemon=True).start()
    link.settimeout(1)
    heard = beat = time.monotonic()
    try:
        while time.monotonic() - heard < 10:
            if time.monotonic() - beat >= 1:
                beat = time.monotonic()
                link.sendall(b"\0")  # Clover answers each one.
            try:
                data = link.recv(4096)
            except socket.timeout:
                continue
            if not data:
                break
            heard = time.monotonic()
            print(data.replace(b"\0", b"").decode(errors="replace"), end="", flush=True)
    except KeyboardInterrupt:
        print()
        return
    except OSError:
        pass
    finally:
        link.close()
    sys.exit("The bench test stopped answering. If it restarted, connect again: it says why.")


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
    command.add_argument("--web", type=int, metavar="PORT", help="serve the app and API on this port, to this computer only")
    command.add_argument("--lan", action="store_true", help="with --web: let other devices on your network in too")
    command.add_argument("--hotspot", type=int, metavar="PORT", help="with --web: serve the setup hotspot's side on this port")
    command.add_argument("--flash", type=Path, help="file that keeps the board's flash for next time (default: a new board)")
    def takes_app(command):
        which = command.add_mutually_exclusive_group()
        which.add_argument("--app-dir", type=Path, help="folder with a built app (default: app/dist, built first if need be)")
        which.add_argument("--stub", action="store_true", help="without the app: a page that only says Clover is running")

    takes_app(command)
    public_help = "as the image that serves every Clover: no lights until it's told, and a password it makes itself"
    command.add_argument("--public", action="store_true", help=public_help)
    command.add_argument("--build", type=Path, metavar="FOLDER",
                         help="only compile the simulator, into this folder, and print where it is")
    command.set_defaults(run=simulate)
    commands.add_parser("device", help=f"regenerate {DEVICE_HEADER} from {DEVICE_EXAMPLE.name}").set_defaults(
        run=device)
    commands.add_parser("bundle", help=f"regenerate {BUNDLE.as_posix()} from the stub page and the setup page").set_defaults(
        run=write_bundle)
    device_help = "device settings (default: device.json in a family repo, or device.local.json here)"
    command = commands.add_parser("card", help="make the setup hotspot's card to print, as each build does")
    command.add_argument("--device", type=Path, help=device_help)
    command.add_argument("--usb", action="store_true",
                         help="ask the board on the cable, such as one that the install page set up")
    command.add_argument("--port", help="with --usb: its serial port (detected when omitted)")
    command.set_defaults(run=card)
    command = commands.add_parser("build", help="compile the firmware; never flashes")
    which = command.add_mutually_exclusive_group()
    which.add_argument("--device", type=Path, help=device_help)
    which.add_argument("--public", action="store_true", help=public_help)
    takes_app(command)
    command.set_defaults(run=build)
    for name, action, text in (("upload", upload, "build, then flash over USB"),
                               ("monitor", monitor, "open the USB console")):
        command = commands.add_parser(name, help=text)
        command.add_argument("--port", help="serial port such as COM5 or /dev/ttyACM0 (detected when omitted)")
        if action is upload:
            command.add_argument("--device", type=Path, help=device_help)
            takes_app(command)
            command.add_argument("--erase", action="store_true",
                                 help="erase the whole board first, for a board that held anything else")
            command.add_argument("--wifi", action="store_true", help="send the update over Wi-Fi instead of USB")
            command.add_argument("--address", help="the board's address for --wifi (default: http://<hostname>.local)")
        command.set_defaults(run=action)
    command = commands.add_parser("bench", help="build and flash the bench test, which can force the lights fully on")
    command.add_argument("--port", help="serial port (detected when omitted)")
    command.add_argument("--device", type=Path, help=device_help)
    command.add_argument("--build-only", action="store_true", help="compile it; never flashes")
    command.add_argument("--wifi", action="store_true", help="open the running bench test's console over Wi-Fi")
    command.add_argument("--address", help="the board's name or address for --wifi (default: <hostname>.local)")
    command.set_defaults(run=bench)
    args = parser.parse_args()
    args.run(args)


if __name__ == "__main__":
    main()
