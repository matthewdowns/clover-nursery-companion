"""Clover's web server over real sockets: `sim --web` driven as phones and strangers would.

Usage: python3 tests/v2/web_test.py <clover-sim program>. tools/v2.py test runs it. It needs only
Python's standard library. Rules that don't need a socket are in tests/v2/api.cpp.
"""
import copy
import json
import re
import socket
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

JSON = {"Content-Type": "application/json", "X-Clover": "1"}
# Pages load only what Clover serves, and photos, which the app draws from the phone's own storage.
POLICY = "default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
# Seconds to wait for what has to come. It's only there to end a hang: a busy machine may need many times the usual.
PATIENCE = 120


class Clover:
    """One simulated board that serves on free ports until it's closed. after: an earlier one that restarted."""

    def __init__(self, program, folder, after=None):
        with socket.socket() as probe, socket.socket() as other:
            probe.bind(("127.0.0.1", 0))
            other.bind(("127.0.0.1", 0))
            self.port, self.hotspot_port = probe.getsockname()[1], other.getsockname()[1]
        self.host = f"127.0.0.1:{self.port}"
        self.origin = "http://" + self.host
        self.program = str(program)
        self.flash = after.flash if after else str(Path(folder) / f"web-{self.port}.flash")
        self.boot(after)

    def boot(self, after=None):
        """Starts it, perhaps after a restart that the simulator announced: an earlier one's, or its own."""
        # The parts keep their state, and the clock its time, as when tools/v2.py boots it again.
        restart = after.said(r"@restart (\w+) \d+ (\S+)") if after else None
        parts = ["--reset-reason", restart[1], "--hardware", restart[2]] if restart else []
        self.lines = []
        self.process = subprocess.Popen(
            [self.program, "--flash", self.flash, "--web", str(self.port),
             "--hotspot", str(self.hotspot_port), *parts],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, encoding="utf-8",
            errors="replace", bufsize=1)
        threading.Thread(target=self._listen, daemon=True).start()
        self.said(r"setup hotspot is on port \d+")
        self.type("!wait 1")

    def over_hotspot(self):
        """The same board, as a phone on its setup hotspot reaches it."""
        side = copy.copy(self)
        side.port, side.host, side.origin = self.hotspot_port, "192.168.71.1", "http://192.168.71.1"
        return side

    def _listen(self):
        for line in self.process.stdout:
            self.lines.append(line)

    def type(self, line):
        self.process.stdin.write(line + "\n")
        self.process.stdin.flush()

    def said(self, pattern):
        until = time.monotonic() + PATIENCE
        while time.monotonic() < until:
            found = re.search(pattern, "".join(list(self.lines)))
            if found:
                return found
            if self.process.poll() is not None:
                break
            time.sleep(0.02)
        raise AssertionError(f"the simulator never said {pattern}:\n" + "".join(self.lines[-20:]))

    def code(self):
        self.type("join")
        return self.said(r"Setup code: *([\d ]+)")[1].replace(" ", "").strip()

    def close(self):
        self.process.kill()
        self.process.wait()

    def open(self):
        return socket.create_connection(("127.0.0.1", self.port), timeout=PATIENCE)

    def send(self, method, path, headers=None, body=b"", length=None):
        """Sends a request and returns its socket. A header of None leaves out the usual one."""
        fields = {"Host": self.host, "Content-Length": str(len(body) if length is None else length)}
        if method == "POST":
            fields.update(JSON, Origin=self.origin)
        fields.update(headers or {})
        head = f"{method} {path} HTTP/1.1\r\n" + "".join(f"{k}: {v}\r\n" for k, v in fields.items() if v is not None)
        phone = self.open()
        phone.sendall(head.encode() + b"\r\n" + body)
        return phone

    def ask(self, method, path, headers=None, body=None, length=None):
        """(status, headers, reply) of a request on a socket of its own."""
        raw = body if isinstance(body, bytes) else b"" if body is None else json.dumps(body).encode()
        with self.send(method, path, headers, raw, length) as phone:
            return answer(phone)

    def refused(self, status, code, *request, **more):
        got, fields, reply = self.ask(*request, **more)
        assert (got, reply["error"]["code"]) == (status, code), (request[:2], got, reply)
        assert reply["error"]["say"], reply
        return fields


def answer(phone):
    raw = b""
    while b"\r\n\r\n" not in raw:
        part = phone.recv(65536)
        assert part, f"closed with no reply: {raw!r}"
        raw += part
    head, body = raw.split(b"\r\n\r\n", 1)
    lines = head.decode().split("\r\n")
    fields = {name.lower(): value for name, value in (line.split(": ", 1) for line in lines[1:])}
    while len(body) < int(fields["content-length"]):
        part = phone.recv(65536)
        assert part, "closed partway through a reply"
        body += part
    is_json = fields["content-type"] == "application/json"
    return int(lines[0].split()[1]), fields, json.loads(body) if is_json else body


def closed(phone):
    """Whether the board has closed this socket, after anything it still had to say."""
    phone.settimeout(PATIENCE)
    try:
        while phone.recv(65536):
            pass
        return True
    except socket.timeout:
        return False
    except OSError:
        return True  # Closed with a reset, since the board left something unread


class Stream:
    """A phone that listens for changes."""

    def __init__(self, clover, cookie, tab):
        self.phone = clover.send("GET", f"/api/v2/live?tab={tab}", cookie)
        self.text = ""

    def until(self, wanted):
        until = time.monotonic() + PATIENCE
        while wanted not in self.text:
            self.phone.settimeout(max(0.01, until - time.monotonic()))
            try:
                part = self.phone.recv(4096)
            except socket.timeout:
                raise AssertionError(f"{wanted!r} never came: {self.text!r}") from None
            assert part, f"the stream closed before {wanted!r}: {self.text!r}"
            self.text += part.decode()
        seen, self.text = self.text.split(wanted, 1)
        return seen


def strangers(clover):
    hello = "/api/v2/hello"
    # Names that aren't Clover's own, as when a web page points its own name at this address.
    clover.refused(421, "wrong_name", "GET", hello, {"Host": "example.com"})
    clover.refused(421, "wrong_name", "GET", "/", {"Host": "example.com"})
    clover.refused(421, "wrong_name", "GET", hello, {"Host": None})
    clover.refused(421, "wrong_name", "GET", hello, {"Host": "clover.local.example.com"})
    for method in ("GET", "POST"):
        clover.refused(421, "wrong_name", method, "/api/update", {"Host": "example.com"})
    status, _, reply = clover.ask("GET", hello, {"Host": "clover.local"})
    assert status == 200 and reply["id"] == "02:00:00:C1:0E:05", reply  # As it's announced on the network
    assert clover.ask("GET", hello, {"Host": "CLOVER.local"})[0] == 200
    # The name mDNS gives it when another device has clover.local already.
    assert clover.ask("GET", hello, {"Host": "clover-2.local"})[0] == 200
    for name in ("clover-.local", "clover-2", "clover-2.local.example.com", "clover-x.local"):
        clover.refused(421, "wrong_name", "GET", hello, {"Host": name})
    # Another site's page.
    for origin in (None, "http://example.com", "null", clover.origin.replace("http:", "https:")):
        clover.refused(403, "wrong_page", "POST", "/api/v2/join", {"Origin": origin}, {"code": "12345678"})
    for sign in (None, "0", "yes"):
        clover.refused(403, "wrong_page", "POST", "/api/v2/join", {"X-Clover": sign}, {"code": "12345678"})
    for kind in (None, "text/plain", "application/jsonp"):
        clover.refused(400, "bad_request", "POST", "/api/v2/join", {"Content-Type": kind}, {"code": "12345678"})
    status, fields, _ = clover.ask("GET", hello, {"Origin": "http://example.com"})
    assert status == 200 and not any(name.startswith("access-control") for name in fields), fields
    clover.refused(404, "not_found", "DELETE", "/api/v2/entries")
    clover.refused(404, "not_found", "OPTIONS", "/api/v2/changes")
    clover.refused(404, "not_found", "GET", "/../secrets")

    # Everything about the family needs a token.
    wrong = {"Cookie": "clover=" + "0" * 32}
    for path in ("now", "changes", "entries", "entries/0123456789abcdef/history", "room/history", "settings", "health",
                 "live", "access", "doses", "shift"):
        for headers in ({}, wrong, {"Authorization": "Bearer " + "0" * 32}):
            clover.refused(401, "not_joined", "GET", "/api/v2/" + path, headers)
    # A GET with a body is refused and closed. Reading on to its end would hold the board for everyone.
    for path in (hello, "/", "/api/v2/now", "/api/update"):
        with clover.send("GET", path, None, b"x" * 1000, length=2000000000) as phone:
            started = time.monotonic()
            assert closed(phone), path
            assert clover.ask("GET", hello)[0] == 200
            assert time.monotonic() - started < 3, f"a body sent to {path} held the board"
    # Refused before the body: the board answers without waiting for the bytes that were promised.
    for path in ("changes", "settings", "clock", "access/allow"):
        with clover.send("POST", "/api/v2/" + path, wrong, b"{", length=4000) as phone:
            started = time.monotonic()
            assert answer(phone)[0] == 401
            assert time.monotonic() - started < 3, "the board waited for a stranger's body"
            assert closed(phone)


def joins(clover):
    code = clover.code()
    assert re.fullmatch(r"\d{8}", code), code
    other = str((int(code) + 1) % 10**8).zfill(8)
    assert clover.ask("POST", "/api/v2/join", body={"code": other})[0] in (401, 403)
    # The answer never reaches this phone. The code still works, since nobody has used that token.
    clover.send("POST", "/api/v2/join", None, json.dumps({"code": code}).encode()).close()
    status, fields, reply = clover.ask("POST", "/api/v2/join", body={"code": code})
    assert status == 200 and reply["role"] == "parent", reply
    cookie = re.fullmatch(r"clover=([0-9a-f]{32}); Path=/; Max-Age=34560000; HttpOnly; SameSite=Strict",
                          fields["set-cookie"])
    assert cookie, fields
    assert cookie[1] not in json.dumps(reply)
    assert clover.ask("GET", "/api/v2/hello", {"Cookie": f"clover={cookie[1]}"})[2]["claimed"]
    clover.refused(403, "wrong_code", "POST", "/api/v2/join", body={"code": code})
    return cookie[1]


def family(clover, token):
    cookie = {"Cookie": f"other=1; clover={token}"}
    # Each start of the app renews the cookie. Only the cookie's own holder is sent it.
    assert token in clover.ask("GET", "/api/v2/hello", cookie)[1]["set-cookie"]
    assert "set-cookie" not in clover.ask("GET", "/api/v2/now", cookie)[1]
    assert "set-cookie" not in clover.ask("GET", "/api/v2/hello")[1]
    bearer = {"Authorization": f"Bearer {token}"}
    assert "set-cookie" not in clover.ask("GET", "/api/v2/hello", bearer)[1]

    status, fields, reply = clover.ask("GET", "/api/v2/now", cookie)
    assert status == 200 and reply["entries"] == 0
    assert fields["cache-control"] == "no-store" and fields["x-content-type-options"] == "nosniff"

    # A Shortcut has no page. The key it shows is enough, however it was typed.
    utc = {"utc": int(time.time())}
    no_page = {"Origin": None, "X-Clover": None}
    for shown in (f"Bearer {token}", token, f"bearer  {token.upper()} ", f"Bearer: {token}"):
        assert clover.ask("POST", "/api/v2/clock", {"Authorization": shown, **no_page}, utc)[0] == 200, shown
    # A wrong one isn't, not even beside a cookie that would do.
    for shown in ("Bearer " + "0" * 32, "Bearer", token[1:], "x" * 200):
        for headers in ({}, cookie):
            clover.refused(401, "not_joined", "POST", "/api/v2/clock", {**headers, "Authorization": shown, **no_page}, utc)
            clover.refused(401, "not_joined", "GET", "/api/v2/now", {**headers, "Authorization": shown})
    # Without a key it has to be Clover's own page. What a browser adds by itself is no key.
    for headers in (cookie, {**cookie, "Authorization": "Basic eDp5"}):
        assert clover.ask("GET", "/api/v2/now", headers)[0] == 200
        assert clover.ask("POST", "/api/v2/clock", headers, utc)[0] == 200
        for missing in no_page:
            clover.refused(403, "wrong_page", "POST", "/api/v2/clock", {**headers, missing: None}, utc)

    # Sizes, refused from the length alone.
    clover.refused(413, "too_large", "POST", "/api/v2/changes", cookie, b"{", length=65 * 1024)
    clover.refused(413, "too_large", "POST", "/api/v2/restore", cookie, b"{", length=65 * 1024)
    clover.refused(413, "too_large", "POST", "/api/v2/settings", cookie, b"{", length=4097)
    clover.refused(413, "too_large", "POST", "/api/v2/settings", cookie, b"{", length=4000000000)
    clover.refused(400, "bad_request", "POST", "/api/v2/settings", cookie, b"[1]")
    clover.refused(400, "bad_request", "POST", "/api/v2/settings", cookie, b"[" * 4000)
    with clover.open() as phone:  # More headers than the board has room for
        phone.sendall(f"GET / HTTP/1.1\r\nHost: clover.local\r\nX-Long: {'x' * 4000}\r\n\r\n".encode())
        assert closed(phone)

    # The largest batch allowed, and several requests on one connection.
    batch = {"changes": [{"op": "create", "entry": {
        "id": f"{0xabc0000000000000 + i:016x}", "kind": "diaper", "at": utc["utc"] - 60 * i, "zone": 0,
        "note": "x" * 900, "d": {}}} for i in range(50)]}
    raw = json.dumps(batch).encode()
    assert 45000 < len(raw) < 64 * 1024
    with clover.send("POST", "/api/v2/changes", cookie, raw) as phone:
        status, _, reply = answer(phone)
        assert status == 200, reply
        assert [r["result"] for r in reply["results"]] == ["saved"] * 50, reply["results"][:2]
        for _ in range(3):
            phone.sendall(f"GET /api/v2/now HTTP/1.1\r\nHost: clover.local\r\nCookie: clover={token}\r\n\r\n".encode())
            status, _, reply = answer(phone)
            assert status == 200 and reply["entries"] == 50
    # A reply many times larger than a packet arrives whole.
    assert len(clover.ask("GET", "/api/v2/changes?since=0", cookie)[2]["entries"]) == 50

    # As large a part of a backup, sent back to where it came from and then with IDs that aren't there.
    entries = clover.ask("GET", "/api/v2/changes?versions=all", cookie)[2]["entries"]
    for word in ("same", "saved", "same"):
        assert 45000 < len(json.dumps({"entries": entries})) < 64 * 1024
        status, _, reply = clover.ask("POST", "/api/v2/restore", cookie, {"entries": entries})
        assert status == 200 and [r["result"] for r in reply["results"]] == [word] * 50, reply["results"][:2]
        if word == "same":
            entries = [{**entry, "id": f"{0xabd0000000000000 + i:016x}"} for i, entry in enumerate(entries)]


def pages(clover):
    status, fields, page = clover.ask("GET", "/")
    assert status == 200 and fields["content-encoding"] == "gzip" and page[:2] == b"\x1f\x8b"
    assert fields["content-security-policy"] == POLICY
    # The server for working on the app has the same, so what works there works here.
    assert POLICY in (Path(__file__).resolve().parents[2] / "app/tools/dev.ts").read_text(encoding="utf-8")
    assert clover.ask("GET", "/", {"If-None-Match": fields["etag"]})[::2] == (304, b"")
    # No other site's page may load any of it, not even a picture. It would tell that there's a Clover at home.
    for path in ("/", "/clover.webmanifest", "/a/app-gone.js", "/nothing", "/api/v2/hello", "/api/v2/now", "/api/update"):
        assert clover.ask("GET", path)[1]["cross-origin-resource-policy"] == "same-origin", path


def crowd(clover):
    """Two phones open the app at the same moment. That's more connections than Clover has, and each gets its answer."""
    for _ in range(3):
        phones = [clover.open() for _ in range(14)]
        time.sleep(0.1)  # On Wi-Fi, each asks a moment after it was let in.
        for phone in phones:
            phone.sendall(f"GET /api/v2/hello HTTP/1.1\r\nHost: {clover.host}\r\n\r\n".encode())
        for phone in phones:
            assert answer(phone)[0] == 200
            phone.close()


def streams(clover, token):
    cookie = {"Cookie": f"clover={token}"}
    listening = [Stream(clover, cookie, f"tab{i}") for i in range(4)]
    for stream in listening:
        head = stream.until("event: change")
        assert "text/event-stream" in head and "Cross-Origin-Resource-Policy: same-origin" in head, head
    fields = clover.refused(503, "live_full", "GET", "/api/v2/live?tab=tab4", cookie)
    assert fields["retry-after"] == "10", fields

    # A saved entry reaches all four, and other requests are still answered.
    change = {"op": "create", "entry": {"id": "00000000abcdef01", "kind": "diaper", "at": int(time.time()) - 3600,
                                         "zone": 0, "d": {}}}
    status, _, reply = clover.ask("POST", "/api/v2/changes", cookie, {"changes": [change]})
    assert status == 200 and reply["results"][0]["result"] == "saved", reply
    for stream in listening:
        stream.until(f'data: {{"seq":{reply["seq"]}}}')
    # As does a changed setting.
    assert clover.ask("POST", "/api/v2/settings", cookie, {"nightLimitPercent": 2})[0] == 200
    for stream in listening:
        stream.until("event: settings")
    # And the flowers.
    status, _, reply = clover.ask("POST", "/api/v2/lights", cookie, {"scene": "night"})
    assert status == 200 and reply["flowers"]["left"]["scene"] == "night", reply
    for stream in listening:
        stream.until("event: lights")

    # A page that reloads takes its own place, however often, without a fifth being let in.
    for quickly in [False] * 8 + [True] * 12:
        again = Stream(clover, cookie, "tab0")
        assert "200 OK" in again.until("retry: 2000" if quickly else "event: change")
        assert quickly or closed(listening[0].phone)
        listening[0].phone.close()
        listening[0] = again
    again.until("event: change")
    # When the clock is put right, pages hear at once, and not only when they ask for the room again.
    clover.said("Wi-Fi: joined")
    opened = time.monotonic()
    again = listening[0] = Stream(clover, cookie, "tab0")
    again.until("event: change")
    clover.type(time.strftime("!ntp %Y-%m-%dT%H:%M:%SZ", time.gmtime()))
    again.until("event: room")
    assert time.monotonic() - opened < 14
    clover.refused(503, "live_full", "GET", "/api/v2/live?tab=tab4", cookie)

    # A phone that leaves makes room.
    listening.pop().phone.close()
    until = time.monotonic() + PATIENCE
    while True:
        phone = clover.send("GET", "/api/v2/live?tab=tab4", cookie)
        if b" 200 " in phone.recv(4096).split(b"\r\n")[0]:
            break
        phone.close()
        assert time.monotonic() < until, "the place of a phone that left was never freed"
        time.sleep(0.1)

    # With every other socket in use too, the streams stay and the board still answers.
    idle = []
    for _ in range(12):
        idle.append(clover.send("GET", "/api/v2/hello"))
        assert answer(idle[-1])[0] == 200
    assert clover.ask("GET", "/api/v2/now", cookie)[0] == 200
    assert clover.ask("POST", "/api/v2/settings", cookie, {"nightLimitPercent": 3})[0] == 200
    for stream in listening:
        stream.until("event: settings")
    # All leave together, which would need more control slots than the server has if done at once.
    for left in [phone, *idle, *(stream.phone for stream in listening)]:
        left.close()
    time.sleep(1.5)
    assert clover.ask("GET", "/api/v2/now", cookie)[0] == 200


def others(clover, token):
    """More phones: a second parent's, a helper's and a Shortcut's."""
    parent = {"Cookie": f"clover={token}"}
    join = "/api/v2/join"

    def cookie(fields):
        return {"Cookie": fields["set-cookie"].split(";")[0]}

    people = [{"op": "create", "entry": {"id": f"00000000abcde10{i}", "kind": "person", "at": int(time.time()),
                                         "zone": 0, "d": {"json": "{}"}}} for i in (1, 2)]
    status, _, reply = clover.ask("POST", "/api/v2/changes", parent, {"changes": people})
    assert status == 200 and [r["result"] for r in reply["results"]] == ["saved"] * 2, reply

    listening = Stream(clover, parent, "parent")
    listening.until("event: change")
    status, fields, asked = clover.ask("POST", join, body={"name": "Ash’s phone"})
    assert status == 200 and asked["waiting"] and "set-cookie" not in fields, reply
    mine = {"request": asked["request"], "secret": asked["secret"]}
    assert clover.ask("POST", join, body=mine)[2] == {"waiting": True}
    listening.until("event: access")
    waiting = clover.ask("GET", "/api/v2/access", parent)[2]["requests"]
    assert [(r["name"], r["phrase"]) for r in waiting] == [("Ash’s phone", asked["phrase"])], waiting
    allow = {"request": asked["request"], "person": 2}
    assert clover.ask("POST", "/api/v2/access/allow", parent, allow)[0] == 200
    listening.until("event: access")
    status, fields, reply = clover.ask("POST", join, body=mine)
    assert status == 200 and (reply["role"], reply["person"]) == ("parent", 2), reply
    second = cookie(fields)
    assert clover.ask("GET", "/api/v2/entries", second)[0] == 200

    # A helper hears that something changed, but not what only parents may ask for.
    invite = {"name": "Jo", "person": 2, "may": ["bottle"], "ends": int(time.time()) + 3600}
    status, _, made = clover.ask("POST", "/api/v2/access/invite", second, invite)
    assert status == 200 and re.fullmatch(r"\d{8}", made["code"]), made
    status, fields, reply = clover.ask("POST", join, body={"code": made["code"]})
    assert status == 200 and reply["role"] == "helper", reply
    helper, jo = cookie(fields), reply["phone"]
    clover.refused(403, "not_allowed", "GET", "/api/v2/entries", helper)
    clover.refused(403, "not_allowed", "GET", "/api/v2/access", helper)
    clover.refused(403, "not_allowed", "POST", "/api/v2/restore", helper, {"entries": []})
    theirs = Stream(clover, helper, "parent")  # The same tab name doesn't take a parent's place.
    theirs.until("event: change")
    listening.text = ""
    assert clover.ask("POST", "/api/v2/settings", second, {"nightLimitPercent": 4})[0] == 200
    listening.until("event: settings")
    clover.refused(403, "not_allowed", "POST", "/api/v2/lights", helper, {"scene": "off"})
    listening.text = ""
    assert clover.ask("POST", "/api/v2/lights", second, {"scene": "off"})[0] == 200
    listening.until("event: lights")
    bottle = {"op": "create", "entry": {"id": "00000000abcde201", "kind": "bottle", "at": int(time.time()) - 60, "zone": 0,
                                        "d": {"ml": 90}}}
    status, _, reply = clover.ask("POST", "/api/v2/changes", helper, {"changes": [bottle]})
    assert status == 200 and reply["results"][0]["result"] == "saved", reply
    before = theirs.until(f'data: {{"seq":{reply["seq"]}}}')
    assert not any(event in before for event in ("settings", "access", "lights")), before
    # Of its own access it does. What it may do can change while its page is open.
    assert clover.ask("POST", "/api/v2/access/change", second, {"phone": jo, "may": ["bottle", "lights"]})[0] == 200
    theirs.until("event: access")
    assert clover.ask("POST", join, body={"name": "Sam’s phone"})[2]["waiting"]
    assert clover.ask("POST", "/api/v2/lights", second, {"scene": "off"})[0] == 200
    before = theirs.until("event: lights")
    assert "event: access" not in before, before

    # Once it's removed, its stream ends and its token is worth nothing.
    assert clover.ask("POST", "/api/v2/access/remove", parent, {"phone": made["phone"]})[0] == 200
    assert closed(theirs.phone)
    clover.refused(401, "not_joined", "GET", "/api/v2/now", helper)
    clover.refused(401, "not_joined", "POST", "/api/v2/changes", helper, {"changes": [bottle]})
    listening.phone.close()

    status, fields, made = clover.ask("POST", "/api/v2/access/key", parent, {"name": "Button", "may": ["diaper"]})
    assert status == 200 and "set-cookie" not in fields, made
    bearer = {"Authorization": f"Bearer {made['key']}", "Origin": None}
    diaper = {"op": "create", "entry": {"id": "00000000abcde202", "kind": "diaper", "at": int(time.time()) - 60, "zone": 0,
                                        "d": {}}}
    status, _, reply = clover.ask("POST", "/api/v2/changes", bearer, {"changes": [diaper]})
    assert status == 200 and reply["results"][0]["result"] == "saved", reply
    clover.refused(403, "not_allowed", "GET", "/api/v2/now", bearer)
    clover.refused(403, "not_allowed", "POST", "/api/v2/restore", bearer, {"entries": []})


def speaks(clover, token):
    """What a Shortcut sends with nothing but a key, and the plain sentences that come back, refusals too."""
    parent = {"Cookie": f"clover={token}"}
    status, _, made = clover.ask("POST", "/api/v2/access/key", parent, {"name": "Siri", "may": ["diaper", "care"]})
    assert status == 200, made
    key = {"Authorization": f"Bearer {made['key']}", "Origin": None, "X-Clover": None}

    def said(wanted, method, path, headers, body=None):
        status, fields, reply = clover.ask(method, path, headers, body)
        assert fields["content-type"] == "text/plain; charset=utf-8" and fields["cache-control"] == "no-store", fields
        assert status == wanted, (status, reply)
        return reply.decode()

    log, ask = "/api/v2/log", "/api/v2/say?about="
    before = clover.ask("GET", "/api/v2/now", parent)[2]["entries"]
    first = said(200, "POST", log, key, {"what": "wet"})
    assert re.fullmatch(r"Saved\. Wet diaper, \d\d?:\d\d [ap]m\.", first), first
    assert said(200, "POST", log, key, {"what": "wet"}) == first.replace("Saved.", "Already saved.")
    assert clover.ask("GET", "/api/v2/now", parent)[2]["entries"] == before + 1
    assert re.fullmatch(r"Last diaper \d\d?:\d\d [ap]m, wet, just now\.", said(200, "GET", ask + "diaper", key))
    assert said(403, "POST", log, key, {"what": "left"}) == \
        "This key can't log breastfeeds. Change this in Clover, under Settings, 'Siri, stickers, smart home'."
    assert "Siri, stickers, smart home" in said(403, "GET", ask + "room", key)
    assert said(400, "POST", log, key, {}).startswith("Choose what to log: wet, dirty, both")
    assert said(400, "GET", log, key) == "The address is correct. Change the method to POST."
    # curl and other small tools send JSON without calling it that. A form isn't JSON, and the answer says what to choose.
    for kind in (None, "text/plain", "application/x-www-form-urlencoded"):
        assert said(200, "POST", log, {**key, "Content-Type": kind}, {"what": "wet"}).startswith("Already saved.")
        assert "Choose JSON" in said(400, "POST", log, {**key, "Content-Type": kind}, b"what=wet")
    assert said(413, "POST", log, key, {"what": "x" * 5000})
    assert said(421, "GET", ask + "feed", {**key, "Host": "example.com"})
    # A parent's own phone may use both. Another site's page can't use its cookie for them.
    assert said(200, "POST", log, parent, {"what": "wet"}).startswith("Saved.")
    for headers in ({"Origin": None, "X-Clover": None}, {**parent, "Origin": "http://example.com"}, {**parent, "X-Clover": None}):
        assert said(401, "POST", log, headers, {"what": "wet"}).startswith("The key is missing.")
    assert said(401, "GET", ask + "feed", None).startswith("The key is missing.")

    assert clover.ask("POST", "/api/v2/access/remove", parent, {"phone": made["phone"]})[0] == 200
    for reply in (said(401, "POST", log, key, {"what": "wet"}), said(401, "GET", ask + "feed", key)):
        assert reply == "This key isn't valid. Create a new one in Clover, under Settings, 'Siri, stickers, smart home'."
    assert clover.ask("GET", "/api/v2/now", parent)[2]["entries"] == before + 2


def starting_over(clover, token):
    """The phone that starts over hears of the new store. The others are cut off."""
    parent = {"Cookie": f"clover={token}"}
    status, _, made = clover.ask("POST", "/api/v2/access/invite", parent,
                                 {"name": "Jo", "person": 1, "may": ["bottle"]})
    assert status == 200, made
    fields = clover.ask("POST", "/api/v2/join", body={"code": made["code"]})[1]
    helper = {"Cookie": fields["set-cookie"].split(";")[0]}
    clover.refused(403, "not_allowed", "POST", "/api/v2/erase", helper, {})
    clover.refused(401, "not_joined", "POST", "/api/v2/erase", None, {})
    mine, theirs = Stream(clover, parent, "mine"), Stream(clover, helper, "theirs")
    mine.until("event: change")
    theirs.until("event: change")
    was = clover.ask("GET", "/api/v2/hello", parent)[2]
    assert was["storeOrigin"] == "new" and was["previousStoreId"] is None, was

    status, _, asked = clover.ask("POST", "/api/v2/erase", parent, {})
    assert status == 200 and asked["seconds"] == 60, asked
    status, _, reply = clover.ask("POST", "/api/v2/erase", parent, {"token": asked["token"]})
    assert status == 200 and reply == {"state": "erasing"}, reply
    assert closed(theirs.phone)
    clover.refused(401, "not_joined", "GET", "/api/v2/shift", helper)
    until = time.monotonic() + PATIENCE
    while True:
        mine.until("event: store")
        now = clover.ask("GET", "/api/v2/hello", parent)[2]
        if now["state"] == "ready":
            break
        assert now["state"] == "erasing" and now["storeId"] is None and time.monotonic() < until, now
    assert now["storeOrigin"] == "erased" and now["previousStoreId"] == was["storeId"] != now["storeId"], now
    assert clover.ask("GET", "/api/v2/now", parent)[2]["entries"] == 0
    mine.phone.close()


def until(ask):
    """The first answer that isn't empty, from a board whose clock runs with ours."""
    end = time.monotonic() + PATIENCE
    while time.monotonic() < end:
        found = ask()
        if found:
            return found
        time.sleep(0.05)
    raise AssertionError("it never happened")


def same_addresses(program, folder):
    """Home Wi-Fi uses the hotspot's addresses, and gives Clover the hotspot's own: nobody at home may pass for the hotspot."""
    clover = Clover(program, folder)
    try:
        page = clover.over_hotspot()
        wifi = "/api/v2/wifi"
        clover.type("wifi forget")
        clover.said("Setup hotspot on")
        assert page.ask("GET", wifi)[0] == 200
        clover.type('!network "Oak House" acorns-and-rain -50 2.4 overlaps')
        assert page.ask("POST", wifi, body={"ssid": "Oak House", "password": "acorns-and-rain"})[0] == 200
        clover.said("Setup hotspot: moved to 10.71.71.1")
        clover.said("saved Oak House")

        for host in ({}, {"Host": "clover.local"}, {"Host": "192.168.71.1"}):
            clover.refused(401, "not_joined", "GET", wifi, host)
        clover.refused(401, "not_joined", "POST", "/api/v2/handover", {}, {})
        page.host, page.origin = "10.71.71.1", "http://10.71.71.1"
        with page.send("GET", "/generate_204", {"Host": "captive.apple.com"}) as phone:
            status, fields, _ = answer(phone)
            assert (status, fields["location"]) == (302, "http://10.71.71.1/setup")
        assert page.ask("GET", wifi)[2]["network"]["ssid"] == "Oak House"
        assert re.fullmatch(r"\d{8}", page.ask("POST", "/api/v2/handover", body={})[2]["code"])
    finally:
        clover.close()


def hotspot(program, folder):
    """A new board on its setup hotspot, up to the first phone on home Wi-Fi, and then a lost one."""
    clover = Clover(program, folder)
    try:
        page = clover.over_hotspot()
        wifi = "/api/v2/wifi"
        clover.type("wifi forget")  # The simulator starts with a home network.
        clover.said("Setup hotspot on")

        # Every name leads to the setup page, so a phone's sign-in check opens it.
        for host, path in (("captive.apple.com", "/hotspot-detect.html"), ("connectivitycheck.gstatic.com", "/generate_204"),
                           ("www.msftconnecttest.com", "/connecttest.txt"), ("www.msftncsi.com", "/ncsi.txt"),
                           ("example.com", "/api/v2/hello"), (None, "/"), ("192.168.71.1", "/"),
                           ("192.168.71.1", "/generate_204"), ("192.168.1.50", "/")):
            with page.send("GET", path, {"Host": host}) as phone:
                status, fields, body = answer(phone)
                assert (status, fields["location"], body) == (302, "http://192.168.71.1/setup", b""), (host, path)
                assert fields["cache-control"] == "no-store" and closed(phone)
        status, fields, setup = page.ask("GET", "/setup")
        assert status == 200 and fields["content-type"].startswith("text/html") and fields["content-encoding"] == "gzip"
        assert fields["content-security-policy"] == POLICY
        assert page.ask("GET", "/", {"Host": "clover.local"})[0] == 200  # The app, by Clover's own name
        page.refused(421, "wrong_name", "POST", wifi, {"Host": "example.com", "Origin": "http://example.com"}, {})
        page.refused(403, "wrong_page", "POST", wifi, {"Origin": "http://example.com"}, {})
        page.refused(403, "wrong_page", "POST", wifi, {"X-Clover": None}, {})
        # At home nothing leads there, and the hotspot's address isn't a name.
        for host in ("example.com", "captive.apple.com", "192.168.71.1"):
            clover.refused(421, "wrong_name", "GET", "/", {"Host": host})
        for claim in ({"X-Forwarded-For": "192.168.71.2"}, {"Forwarded": "for=192.168.71.2"}, {}):
            clover.refused(401, "not_joined", "GET", wifi, claim)
            clover.refused(401, "not_joined", "POST", "/api/v2/handover", claim, {})

        # Choosing a network
        clover.type('!network "Oak House" acorns-and-rain -50 2.4')
        clover.type('!network "Old Barn" - -70 2.4')
        near = until(lambda: page.ask("GET", wifi + "/networks")[2]["networks"])
        assert [one["ssid"] for one in near] == ["Oak House", "Home", "Old Barn"] and near[2]["open"], near
        assert page.ask("POST", "/api/v2/clock", body={"utc": int(time.time())})[0] == 200
        assert page.ask("GET", wifi)[2]["network"] is None

        def tried():
            last = page.ask("GET", wifi)[2]["try"]
            return last["result"] != "joining" and last["result"]

        for name, password, result in (("Oak House", "not-the-one", "wrong_password"), ("Elm House", "12345678", "not_found")):
            status, _, reply = page.ask("POST", wifi, body={"ssid": name, "password": password})
            assert status == 200 and reply["try"]["result"] == "joining" and password not in json.dumps(reply), reply
            assert until(tried) == result
        page.ask("POST", wifi, body={"ssid": "Oak House", "password": "acorns-and-rain"})
        assert until(tried) == "joined"
        now = page.ask("GET", wifi)[2]
        assert now["network"]["connected"] and now["network"]["address"] and 0 < now["hotspot"]["left"] <= 120, now
        assert not any("acorns" in line or "not-the-one" in line for line in clover.lines)

        # The code goes from the hotspot's page to the app at home.
        reply = page.ask("POST", "/api/v2/handover", body={})[2]
        assert reply["link"] == "http://clover.local/#join=" + reply["code"]
        status, fields, _ = clover.ask("POST", "/api/v2/join", body={"code": reply["code"], "name": "Wren's phone"})
        assert status == 200
        first = {"Cookie": fields["set-cookie"].split(";")[0]}
        assert clover.ask("GET", "/api/v2/now", first)[0] == 200
        assert clover.ask("GET", wifi, first)[0] == 200
        page.refused(403, "hold_button", "POST", "/api/v2/handover", body={})
        page.refused(403, "hold_button", "GET", wifi)

        # Every phone lost: a hold of the button lets in one more parent.
        clover.type("!press 10.5")
        until(lambda: page.ask("GET", wifi)[0] == 200)
        assert page.ask("GET", wifi)[2]["hotspot"]["held"]
        code = page.ask("POST", "/api/v2/handover", body={})[2]["code"]
        status, fields, reply = clover.ask("POST", "/api/v2/join", body={"code": code, "name": "New phone"})
        assert status == 200 and reply["role"] == "parent"
        second = {"Cookie": fields["set-cookie"].split(";")[0]}
        assert clover.ask("GET", "/api/v2/access", second)[0] == clover.ask("GET", "/api/v2/access", first)[0] == 200
        page.refused(403, "hold_button", "POST", "/api/v2/handover", body={})

        # A restart is a parent's, and what was saved comes back.
        page.refused(401, "not_joined", "POST", "/api/v2/restart", body={})
        clover.type("!wait 200")
        def minutes():
            history = clover.ask("GET", "/api/v2/room/history", second)[2]
            return {point for point in enumerate(history["co2Ppm"], history["from"] // 60) if point[1] is not None}

        before = until(lambda: len(minutes()) >= 2 and minutes())
        assert clover.ask("POST", "/api/v2/restart", second, {})[0] == 200
        clover.said("Restart requested")
        assert clover.process.wait(PATIENCE) == 75  # The simulator's way to restart
        clover = Clover(program, folder, clover)
        assert clover.ask("GET", "/api/v2/now", second)[0] == 200
        until(lambda: before <= minutes())  # Once the clock is read. Clover can't place the minutes until then.
    except BaseException:
        print("".join(clover.lines[-20:]))
        raise
    finally:
        clover.close()


def one_hold_one_phone(program, folder, asked_before):
    """On a new Clover, a code from the hotspot's page is a hold's code too if it's used in one."""
    clover = Clover(program, folder)
    try:
        page = clover.over_hotspot()
        handover = "/api/v2/handover"
        clover.type("wifi forget")
        clover.said("Setup hotspot on")
        before = asked_before and page.ask("POST", handover, body={})[2]["code"]
        clover.type("!press 10.5")
        until(lambda: page.ask("GET", "/api/v2/wifi")[2]["hotspot"]["held"])
        code = before or page.ask("POST", handover, body={})[2]["code"]
        status, fields, _ = clover.ask("POST", "/api/v2/join", body={"code": code, "name": "Wren's phone"})
        assert status == 200
        assert clover.ask("GET", "/api/v2/now", {"Cookie": fields["set-cookie"].split(";")[0]})[0] == 200
        page.refused(403, "hold_button", "POST", handover, body={})
        clover.refused(403, "wrong_code", "POST", "/api/v2/join", body={"code": code, "name": "Another phone"})
    except BaseException:
        print("".join(clover.lines[-20:]))
        raise
    finally:
        clover.close()


def guesser(program, folder):
    """A helper's own code doesn't let it go on guessing a parent's."""
    clover = Clover(program, folder)
    try:
        status, fields, _ = clover.ask("POST", "/api/v2/join", body={"code": clover.code(), "name": "Wren's phone"})
        assert status == 200
        parent = {"Cookie": fields["set-cookie"].split(";")[0]}
        person = {"id": "00000000abcde101", "kind": "person", "at": int(time.time()), "zone": 0, "d": {"json": "{}"}}
        changes = {"changes": [{"op": "create", "entry": person}]}
        assert clover.ask("POST", "/api/v2/changes", parent, changes)[0] == 200
        invite = {"name": "Jo", "person": 1, "may": ["room"]}
        helper = clover.ask("POST", "/api/v2/access/invite", parent, invite)[2]["code"]
        got = [clover.ask("POST", "/api/v2/join", body={"code": code})[0]
               for n in range(4) for code in ("%08d" % (2 * n), "%08d" % (2 * n + 1), helper)]
        assert got[:7] == [403, 403, 200, 403, 403, 200, 403] and set(got[7:]) == {429}, got
    except BaseException:
        print("".join(clover.lines[-20:]))
        raise
    finally:
        clover.close()


def dawdler(program, folder, failures):
    """A sender that gives a byte now and then doesn't hold the server for longer than 10 seconds."""
    clover = None
    try:
        clover = Clover(program, folder)
        with clover.send("POST", "/api/v2/join", None, b"{", length=4000) as phone:
            started = time.monotonic()
            while time.monotonic() - started < 20:
                phone.settimeout(0.4)
                try:
                    if phone.recv(1, socket.MSG_PEEK):
                        break
                except socket.timeout:
                    phone.sendall(b" ")
            took = time.monotonic() - started
            phone.settimeout(PATIENCE)
            status, _, reply = answer(phone)
        assert (status, reply["error"]["code"]) == (408, "too_slow"), reply
        assert 8 < took < 14, f"the board gave up after {took:.1f} s"
        assert clover.ask("GET", "/api/v2/hello")[0] == 200
    except Exception as error:
        failures.append(error)
    finally:
        if clover:
            clover.close()


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    program = sys.argv[1]
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        failures = []
        slow = threading.Thread(target=dawdler, args=(program, folder, failures))
        slow.start()  # Takes 10 seconds, so it runs beside the rest.
        clover = Clover(program, folder)
        try:
            strangers(clover)
            token = joins(clover)
            family(clover, token)
            pages(clover)
            crowd(clover)
            streams(clover, token)
            others(clover, token)
            speaks(clover, token)
            starting_over(clover, token)
        except BaseException:
            print("".join(clover.lines[-20:]))
            raise
        finally:
            clover.close()
            slow.join()
        hotspot(program, folder)
        same_addresses(program, folder)
        one_hold_one_phone(program, folder, True)
        one_hold_one_phone(program, folder, False)
        guesser(program, folder)
        if failures:
            raise failures[0]
    print("v2 web server tests passed")


if __name__ == "__main__":
    main()
