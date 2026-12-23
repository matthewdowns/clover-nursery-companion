#!/usr/bin/env python3
"""Set up, build, check and upload Clover on Windows, macOS or Linux.

Run it from a clone of Clover, or from a family repository that includes Clover as the
`clover` submodule. A family repository supplies profile.json and an optional theme.json
next to the submodule and keeps every generated file in its own build/ folder.
"""
from argparse import ArgumentParser
import gzip
import hashlib
import hmac
from http.client import IncompleteRead
import json
import os
from pathlib import Path
import platform
import re
import secrets
import shutil
import subprocess
import sys
import time
import urllib.request
from urllib.error import HTTPError, URLError

if sys.version_info < (3, 10):
    sys.exit("Use Python 3.10 or newer.")

CLOVER = Path(__file__).resolve().parent.parent
SKETCH_NAME = "NurseryCompanionWeb"
# Full-size network packets (1,460 bytes, not 536) speed up the page and downloads.
BOARD = "esp8266:esp8266:nodemcuv2:baud=115200,eesz=4M2M,wipe=none,ip=hb2f"
CORE = "esp8266:esp8266@3.1.2"
CORE_INDEX = "https://arduino.esp8266.com/stable/package_esp8266com_index.json"
LIBRARIES = ("DHT sensor library", "Adafruit Unified Sensor")
DEFAULT_ADDRESS = "http://nursery-companion.local"
# USB-to-serial bridges found on NodeMCU boards: CP210x, CH340 and FTDI.
USB_SERIAL = {("10C4", "EA60"), ("1A86", "7523"), ("1A86", "55D4"), ("0403", "6001")}


def run(*command, capture=False, check=True):
    """Run a program. Stop with its exit code if it fails and check is set."""
    sys.stdout.flush()
    result = subprocess.run([str(part) for part in command], encoding="utf-8",  # Not Windows' own
                            stdout=subprocess.PIPE if capture else None)
    if check and result.returncode:
        sys.exit(f"{Path(str(command[0])).name} failed with exit code {result.returncode}")
    return (result.stdout or "").strip() if capture else result.returncode


# Project layout ------------------------------------------------------------------------

def family_root():
    """The family repository that includes this Clover checkout as a submodule, if any."""
    if not shutil.which("git"):
        return None
    try:
        found = subprocess.run(["git", "-C", str(CLOVER), "rev-parse", "--show-superproject-working-tree"],
                               encoding="utf-8", capture_output=True).stdout.strip()
    except OSError:
        return None
    return Path(found) if found else None


def layout(args):
    """Resolve the profile, theme, extras and build folder for this checkout."""
    family = family_root()
    root = family or CLOVER
    if family:
        profile = args.profile or root / "profile.json"
        if not Path(profile).is_file():
            sys.exit(f"Add {profile}. Copy clover/profile.example.json to start.")
        theme = args.theme or (root / "theme.json" if (root / "theme.json").is_file() else None)
        extras = args.extras or (root / "extras.json" if (root / "extras.json").is_file() else None)
    else:
        local = root / "profile.local.json"
        profile = args.profile or (local if local.is_file() else None)
        local_theme = root / "theme.local.json"
        theme = args.theme or (local_theme if local_theme.is_file() else None)
        local_extras = root / "extras.local.json"
        extras = args.extras or (local_extras if local_extras.is_file() else None)
    return family, root / "build", profile, theme, extras


def confirm_pin(family):
    """In a family repository, require the submodule to sit cleanly at the recorded commit."""
    pin = run("git", "-C", family, "rev-parse", ":clover", capture=True, check=False)
    actual = run("git", "-C", CLOVER, "rev-parse", "HEAD", capture=True)
    # Ignored files in the sketch folder would be copied into the build. Python caches are harmless.
    dirty = [line for line in run("git", "-C", CLOVER, "status", "--porcelain", "--ignored", "--", SKETCH_NAME,
                                  capture=True).splitlines() if "__pycache__" not in line]
    if pin != actual or run("git", "-C", CLOVER, "status", "--porcelain", capture=True) or dirty:
        sys.exit("Clover has local changes or is not at the recorded pin. "
                 "Run git submodule update --init, then inspect git -C clover status --ignored.")
    return pin


# Wireless update key -----------------------------------------------------------------------

def key_folder():
    """The per-user settings folder on this OS. Update keys live here, outside every repository."""
    if sys.platform == "win32":
        base = Path(os.environ.get("APPDATA") or Path.home() / "AppData" / "Roaming")
    elif sys.platform == "darwin":
        base = Path.home() / "Library" / "Application Support"
    else:
        base = Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config")
    return base / "Clover"


def update_key(family):
    """The 32-byte key this computer's builds accept updates with, created on first use."""
    path = key_folder() / f"{family.name if family else 'clover'}.update-key"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        # Readable only by this user. Exclusive creation never replaces a key.
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as file:
            file.write(secrets.token_hex(32) + "\n")
        print(f"Created the wireless update key at {path}. Copy it to update from another computer.")
    text = path.read_text().strip()
    if not re.fullmatch(r"[0-9a-f]{64}", text):
        sys.exit(f"{path} is not a Clover update key. Restore it from a copy, or delete it and update once over USB.")
    return bytes.fromhex(text)


# Arduino CLI ------------------------------------------------------------------------------

def arduino_ide_candidates():
    """Arduino IDE 2 bundles arduino-cli. List its usual install locations on this OS."""
    bundled = Path("resources/app/lib/backend/resources")
    system = platform.system()
    if system == "Windows":
        for base in (os.environ.get("LOCALAPPDATA"), os.environ.get("ProgramFiles")):
            if base:
                for folder in ("Programs/Arduino IDE", "Arduino IDE"):
                    yield Path(base) / folder / bundled / "arduino-cli.exe"
    elif system == "Darwin":
        for apps in (Path("/Applications"), Path.home() / "Applications"):
            yield apps / "Arduino IDE.app/Contents/Resources/app/lib/backend/resources/arduino-cli"
    else:
        for base in (Path("/opt/arduino-ide"), Path("/usr/share/arduino-ide"), Path.home() / "arduino-ide"):
            yield base / bundled / "arduino-cli"


def arduino_cli():
    found = os.environ.get("ARDUINO_CLI") or shutil.which("arduino-cli")
    if found:
        return found
    for candidate in arduino_ide_candidates():
        if candidate.is_file():
            return str(candidate)
    sys.exit("Install arduino-cli or set ARDUINO_CLI to the executable path.")


def detect_port():
    """Return the one connected USB serial port that looks like a NodeMCU."""
    listing = json.loads(run(arduino_cli(), "board", "list", "--format", "json", capture=True) or "{}")
    entries = listing.get("detected_ports", []) if isinstance(listing, dict) else listing
    usb = []
    for entry in entries:
        port = entry.get("port", {})
        props = port.get("properties") or {}
        if port.get("protocol") != "serial" or "vid" not in props:
            continue
        ident = (props["vid"].upper().removeprefix("0X"), props.get("pid", "").upper().removeprefix("0X"))
        usb.append((ident in USB_SERIAL, port["address"]))
    choices = [address for match, address in usb if match] or [address for _, address in usb]
    if len(choices) == 1:
        return choices[0]
    if not choices:
        sys.exit("No USB serial port found. Connect the board with a data cable, pass --port, or update with --wifi.")
    sys.exit("Several serial ports found. Pass one with --port: " + ", ".join(choices))


# Device checks -------------------------------------------------------------------------------

_client = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def fetch(base, path):
    request = urllib.request.Request(base.rstrip("/") + path, headers={"Accept-Encoding": "identity"})
    with _client.open(request, timeout=30) as response:
        return response.read()


def fingerprint(base):
    """Hash the device's records without printing them. Refuses while a feed timer runs."""
    status = json.loads(fetch(base, "/api/status"))
    if not status["storageReady"] or status["setupMode"]:
        sys.exit("Check device storage and home Wi-Fi before uploading.")
    if status.get("timerId"):
        sys.exit("A shared timer is running. Wait until the feed is finished.")
    # The raw backup is the stored care records byte for byte, so a firmware change to the CSV
    # layout cannot look like lost data.
    digest = hashlib.sha256(fetch(base, "/api/backup"))
    family = json.loads(fetch(base, "/api/family"))
    digest.update(json.dumps([status["dataGeneration"], status["lights"][1:7],
                              family["birth"], family["letters"]]).encode())
    before = 0
    while True:
        page = json.loads(fetch(base, f"/api/firsts?before={before}"))
        if page["before"] + len(page["firsts"]) != (before or page["count"]):
            sys.exit("Incomplete Firsts page.")
        digest.update(json.dumps(page["firsts"]).encode())
        before = page["before"]
        if not before:
            break
        if not page["firsts"]:
            sys.exit("Invalid Firsts cursor.")
    return digest.hexdigest()


NETWORK_ERRORS = (URLError, TimeoutError, ConnectionError, IncompleteRead)


def retry(action, attempts=8):
    """The board restarts after an upload and can drop a large transfer, so try again."""
    for attempt in range(attempts):
        try:
            return action()
        except NETWORK_ERRORS:
            if attempt == attempts - 1:
                raise
            time.sleep(3)


def confirm_device(base, baseline, dashboard_h):
    if retry(lambda: fingerprint(base)) != baseline:
        sys.exit("Data changed during verification. Check the journal, Firsts and settings.")
    expected = Path(dashboard_h).read_bytes().split(b'R"HTML(', 1)[1].rsplit(b')HTML"', 1)[0]
    # The board serves only the gzip copy of the page.
    if gzip.decompress(retry(lambda: fetch(base, "/"), 3)) != expected:
        sys.exit("The served dashboard differs from this build.")
    print("Dashboard matches. Care records, Firsts, family data and light settings verified.")


# Commands ------------------------------------------------------------------------------

def setup(args):
    cli = arduino_cli()
    print(f"Using {cli}")
    run(cli, "core", "update-index", "--additional-urls", CORE_INDEX)
    run(cli, "core", "install", CORE, "--additional-urls", CORE_INDEX)
    run(cli, "lib", "install", *LIBRARIES)
    print("Arduino dependencies installed.")


def build(args):
    """Generate the sketch, personalized when a profile or theme applies, and compile it."""
    family, out, profile, theme, extras = layout(args)
    if family:
        print(f"Building Clover {confirm_pin(family)} for {family.name}")
    sketch = CLOVER / SKETCH_NAME
    if profile or theme or extras:
        if out.is_symlink():
            sys.exit("Unexpected build link.")
        sketch = out / SKETCH_NAME
        command = [sys.executable, "-B", CLOVER / SKETCH_NAME / "generate_dashboard_gzip.py", "--output", sketch]
        command += ["--profile", profile] if profile else []
        command += ["--theme", theme] if theme else []
        command += ["--extras", extras] if extras else []
        run(*command)
    if not args.sketch_only:
        compiled = out / "compiled"
        # The core links printf and scanf's decimal support into every sketch. Clover formats
        # readings itself, so leaving it out saves about 12 KB of flash.
        # The firmware accepts wireless updates signed with this computer's key.
        key = update_key(family)
        words = ",".join(f"0x{key[i:i + 4].hex()}" for i in range(0, 32, 4))
        run(arduino_cli(), "compile", "--fqbn", BOARD, "--build-property", "build.float=",
            "--build-property", f"compiler.cpp.extra_flags=-DCLOVER_UPDATE_KEY={words}",
            "--build-path", compiled, sketch)
        print(f"Compiled at {compiled}")
    return out, sketch


def send_update(base, image, key):
    """Send firmware over Wi-Fi, signed for one challenge from the board."""
    try:
        challenge = json.loads(fetch(base, "/api/update"))
    except HTTPError as error:
        sys.exit(error.read().decode(errors="replace") if error.code == 404 else f"The board refused the update: {error}")
    firmware = image.read_bytes()
    if len(firmware) > challenge["space"]:
        sys.exit("The new firmware does not fit beside the running one. Update over USB.")
    digest = hashlib.md5(firmware).digest()
    proof = hmac.new(key, bytes.fromhex(challenge["nonce"]) + digest + len(firmware).to_bytes(4, "little"),
                     hashlib.sha256).hexdigest()
    boundary = "clover-" + secrets.token_hex(12)
    body = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"firmware\"; filename=\"firmware.bin\"\r\n"
            f"Content-Type: application/octet-stream\r\n\r\n").encode() + firmware + f"\r\n--{boundary}--\r\n".encode()
    request = urllib.request.Request(base.rstrip("/") + "/api/update", data=body, method="POST", headers={
        "Content-Type": f"multipart/form-data; boundary={boundary}", "X-Nursery-Client": "1",
        "X-Update-MD5": digest.hex(), "X-Update-Size": str(len(firmware)), "X-Update-Proof": proof})
    print(f"Sending {len(firmware):,} bytes over Wi-Fi to {base}")
    try:
        with _client.open(request, timeout=180) as response:
            response.read()
    except HTTPError as error:
        sys.exit(f"The board kept its current firmware: {error.read().decode(errors='replace')}")


def upload(args):
    if args.wifi and (args.port or args.new_board or args.verify_only):
        sys.exit("Use --wifi without --port, --new-board or --verify-only.")
    # Find the port before building so a missing board fails fast.
    port = None if args.verify_only or args.wifi else (args.port or detect_port())
    args.sketch_only = args.verify_only
    if args.new_board and args.verify_only:
        sys.exit("Use --new-board or --verify-only, not both.")
    out, sketch = build(args)
    baseline = None if args.new_board else fingerprint(args.address)
    if args.wifi:
        send_update(args.address, out / "compiled" / f"{SKETCH_NAME}.ino.bin", update_key(family_root()))
        # The board copies the new image into place, restarts and rejoins Wi-Fi.
        print("Sent. Waiting for the board to restart.")
        time.sleep(20)
    elif port:
        print(f"Uploading to {port}")
        run(arduino_cli(), "upload", "--port", port, "--fqbn", BOARD, "--input-dir", out / "compiled", sketch)
    if args.new_board:
        print("Uploaded. Send ? in a serial monitor at 115200 baud for the hotspot details.")
        return
    if not args.wifi:
        time.sleep(8)
    confirm_device(args.address, baseline, sketch / "Dashboard.h")


def blender():
    found = os.environ.get("BLENDER") or shutil.which("blender")
    if found:
        return found
    system = platform.system()
    if system == "Darwin":
        candidates = [Path(a) / "Blender.app/Contents/MacOS/Blender" for a in ("/Applications", Path.home() / "Applications")]
    elif system == "Windows":
        base = Path(os.environ.get("ProgramFiles", "C:/Program Files")) / "Blender Foundation"
        candidates = sorted(base.glob("Blender*/blender.exe"), reverse=True)
    else:
        candidates = [Path("/snap/bin/blender"), Path("/opt/blender/blender")]
    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)
    sys.exit("Install Blender 5.2 or set BLENDER to its executable, or pass --no-render.")


def case(args):
    """Generate the printable case, plain or with a family lid, then render it."""
    family = family_root()
    if family and not args.art:
        sys.exit("In a family repository, pass your lid art file, such as hardware/<kit>/art.py.")
    hardware = CLOVER / "hardware"
    env = (family or CLOVER) / "build" / "cad"
    python = env / ("Scripts/python.exe" if platform.system() == "Windows" else "bin/python")
    if not python.is_file():
        print(f"Creating the CAD environment in {env}")
        run(sys.executable, "-m", "venv", env)
    run(python, "-m", "pip", "install", "--quiet", "--disable-pip-version-check", "-r", hardware / "requirements.txt")
    art = Path(args.art).resolve() if args.art else None
    run(python, hardware / "enclosure.py", *(["--art", art] if art else []))
    if not args.no_render:
        run(blender(), "--background", "--python", hardware / "render.py", "--", art.parent if art else hardware)


def pin(args):
    family = family_root()
    if not family:
        sys.exit("pin only applies in a family repository that includes Clover as a submodule.")
    if not re.fullmatch(r"[0-9a-fA-F]{40}|v\d+\.\d+\.\d+", args.revision):
        sys.exit("Use a full 40-character commit hash or a vX.Y.Z tag.")
    old = confirm_pin(family)
    run("git", "-C", CLOVER, "fetch", "--tags", "origin", "main")
    target = run("git", "-C", CLOVER, "rev-parse", "--verify", args.revision + "^{commit}", capture=True)
    if old == target:
        print(f"Already pinned to {target}")
        return
    run("git", "-C", CLOVER, "checkout", "--detach", target)
    run("git", "-C", family, "add", "--", "clover")
    print(f"Staged Clover {old} -> {target}. Review git diff --cached --submodule, build and commit the pin.")


def main():
    parser = ArgumentParser(description=__doc__.split("\n\n")[0])
    commands = parser.add_subparsers(dest="command", required=True)

    commands.add_parser("setup", help="install the ESP8266 core and libraries").set_defaults(run=setup)

    def personal(command):
        command.add_argument("--profile", type=Path, help="family profile (default: profile.json "
                             "in a family repository, profile.local.json in a Clover clone)")
        command.add_argument("--theme", type=Path, help="colour theme (default: theme.json or theme.local.json if present)")
        command.add_argument("--extras", type=Path, help="family extras such as a birth story, family words, dates and "
                             "a lullaby (default: extras.json or extras.local.json if present)")

    command = commands.add_parser("build", help="generate and compile the sketch; never flashes")
    personal(command)
    command.add_argument("--sketch-only", action="store_true", help="generate the Arduino IDE sketch without compiling")
    command.set_defaults(run=build)

    command = commands.add_parser("upload", help="build, upload over USB or Wi-Fi and confirm the device kept its data")
    personal(command)
    command.add_argument("--port", help="serial port such as COM3 or /dev/ttyUSB0 (detected when omitted)")
    command.add_argument("--wifi", action="store_true", help="update a board on home Wi-Fi, signed with this computer's key")
    command.add_argument("--address", default=DEFAULT_ADDRESS, help=f"device address (default {DEFAULT_ADDRESS})")
    command.add_argument("--verify-only", action="store_true", help="compare the device with this build without flashing")
    command.add_argument("--new-board", action="store_true", help="flash a board that is not running Clover yet, without data checks")
    command.set_defaults(run=upload)

    command = commands.add_parser("case", help="generate the printable case and its renders")
    command.add_argument("art", nargs="?", help="lid art module, such as hardware/<kit>/art.py (default: blank lid)")
    command.add_argument("--no-render", action="store_true", help="skip the Blender renders")
    command.set_defaults(run=case)

    command = commands.add_parser("pin", help="stage a new Clover commit in a family repository; never commits")
    command.add_argument("revision", help="full commit hash or vX.Y.Z tag")
    command.set_defaults(run=pin)

    args = parser.parse_args()
    args.run(args)


if __name__ == "__main__":
    main()
