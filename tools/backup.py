#!/usr/bin/env python3
"""Save everything Clover has in a file on this computer, with today's date in its name.

The first time, a parent lets this computer in on their phone. After that it needs nobody, so it can
run every night. Each file holds the whole log, and Clover's app can read it back in. The recipe is in
docs/v2/connect.md, and the file is described in docs/v2/api.md.
"""
from argparse import ArgumentParser
from datetime import date
from http.client import HTTPException
from http.cookies import SimpleCookie
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import sys
import time
from urllib.error import HTTPError
import urllib.request
import zlib

sys.path.insert(0, str(Path(__file__).resolve().parent))
from clover import key_folder  # noqa: E402

KEPT = 30  # Files of the same records. Each has all that the one before it had.
TRIES = 6


def ask(clover, path, token=None, body=None):
    """Clover's answer and its headers. Asks again while Clover is starting, busy or out of reach."""
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    if body is not None:
        headers |= {"Content-Type": "application/json", "X-Clover": "1", "Origin": clover}
        body = json.dumps(body).encode()
    for tries in range(1, TRIES + 1):
        try:
            request = urllib.request.Request(f"{clover}/api/v2/{path}", body, headers)
            with urllib.request.urlopen(request, timeout=30) as reply:
                return json.load(reply), reply.headers
        except HTTPError as error:
            if error.code not in (429, 503) or tries == TRIES:
                raise
            wait = int(error.headers.get("Retry-After") or tries)
            print(f"{json.load(error)['error']['say']} Asking again in {wait} s.", flush=True)
        except (OSError, HTTPException) as error:
            if tries == TRIES:
                sys.exit(f"{clover} didn't answer: {error}")
            wait = tries
        time.sleep(wait)


def join(clover):
    """The token Clover gives this computer once a parent lets it in."""
    asked, _ = ask(clover, "join", body={"name": "Nightly copy"})
    print("Open Clover on your phone. It says that Nightly copy would like to join.\n"
          f"Let it in, as another phone of yours, if it shows the same two words: {asked['phrase']}", flush=True)
    while True:
        time.sleep(2)
        answer, headers = ask(clover, "join", body={name: asked[name] for name in ("request", "secret")})
        if "role" in answer:
            return SimpleCookie(headers["Set-Cookie"])["clover"].value


def remember(token, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as file:  # For this user only
        file.write(token + "\n")


def records(clover, token):
    """Every version of every entry, in the order Clover took them, and the ID of the records they belong to."""
    since, more, store, versions = 0, True, None, []
    while more:
        page, _ = ask(clover, f"changes?since={since}&versions=all&limit=500", token)
        if store not in (None, page["storeId"]):
            sys.exit("Clover was started over meanwhile. Run this again.")
        store, since, more = page["storeId"], page["next"], page["more"]
        versions += page["entries"]
    return store, versions


def store_of(path):
    with path.open(encoding="utf-8") as file:
        return json.loads(file.readline())["storeId"]


def save(folder, store, versions, settings):
    """Write today's file, and let go of the oldest ones."""
    folder.mkdir(parents=True, exist_ok=True)
    today, number = f"clover-{date.today()}", 1
    path = folder / f"{today}.jsonl"
    while path.exists() and store_of(path) != store:  # From before Clover was started over
        number += 1
        path = folder / f"{today}-{number}.jsonl"

    def line(value):
        return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode() + b"\n"

    head = {"format": "clover-backup", "version": 1, "storeId": store, "date": int(time.time()), "settings": settings}
    text = b"".join(map(line, [head, *versions]))
    part = path.with_suffix(".part")
    part.write_bytes(text + line({"count": len(versions), "crc32": f"{zlib.crc32(text):08x}"}))
    part.replace(path)
    for old in sorted(one for one in folder.glob("clover-*.jsonl") if store_of(one) == store)[:-KEPT]:
        old.unlink()
    return path


def every_evening(folder, address):
    """The line that makes this computer do it again each evening."""
    what = [str(Path(__file__).resolve()), str(folder), "--address", address]
    if sys.platform == "win32":
        return subprocess.list2cmdline(["schtasks", "/create", "/tn", "Clover copy", "/sc", "daily", "/st", "20:00",
                                        "/tr", subprocess.list2cmdline([sys.executable, *what])])
    # The path of this very Python can have a version in it, which goes away with the next one.
    return "0 20 * * * " + shlex.join([shutil.which("python3") or sys.executable, *what])


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="where the files go; best a folder of their own")
    parser.add_argument("--address", default="clover.local", help="Clover's name or address (default: %(default)s)")
    args = parser.parse_args()
    clover = f"http://{args.address}"
    folder = args.folder.expanduser().resolve()
    token_file = key_folder() / (re.sub(r"[^\w.-]", "-", args.address) + ".backup-token")
    new = not token_file.exists()
    try:
        if new:
            remember(join(clover), token_file)
        token = token_file.read_text().strip()
        store, versions = records(clover, token)
        settings, _ = ask(clover, "settings", token)
    except HTTPError as error:
        if error.code == 401:
            sys.exit(f"Clover doesn't know this computer. To ask to be let in, delete {token_file} and run this again.")
        sys.exit(json.load(error)["error"]["say"])
    path = save(folder, store, versions, settings)
    print(f"Saved in {path}. Entries: {len({one['id'] for one in versions}):,}")
    if new:
        print(f"To do this every evening at eight, use this line:\n{every_evening(folder, args.address)}")


if __name__ == "__main__":
    main()
