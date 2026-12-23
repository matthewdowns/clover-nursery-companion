"""Clover's own API, over plain HTTP on the home network."""

import asyncio
from json import loads
import socket
from time import monotonic
from typing import Any

from aiohttp import ClientError, ClientSession, ClientTimeout
from yarl import URL

API_VERSION = 2
TIMEOUT = ClientTimeout(total=10)

# How long to go on trying to write something down. A restart takes a few seconds.
PATIENCE = 20


class CloverError(Exception):
    """Clover said no. The text is its own sentence."""

    def __init__(self, say: str = "", retry_after: float | None = None) -> None:
        """Keep how many seconds Clover wants to be left alone."""
        super().__init__(say)
        self.retry_after = retry_after


class CloverAuthError(CloverError):
    """Clover doesn't know the key."""


class CloverConnectionError(CloverError):
    """Clover is out of reach, or can't answer at the moment."""


class CloverClient:
    """One Clover, at its address."""

    def __init__(
        self, session: ClientSession, host: str, key: str | None = None
    ) -> None:
        """Remember where Clover is and what opens it."""
        self._session = session
        self._url = URL(f"http://{host}/api/v2/")
        # Clover has ten connections for the whole family, so none is kept open.
        self._headers = {"Connection": "close"}
        if key:
            self._headers["Authorization"] = f"Bearer {key}"

    async def hello(self) -> dict[str, Any]:
        """Ask who is there. Without a key, Clover answers this one too."""
        hello: Any = await self._ask("GET", "hello")
        if not isinstance(hello, dict) or hello.get("api") != API_VERSION:
            raise CloverConnectionError("This isn't a Clover")
        if hello["storeId"] is None:
            raise CloverConnectionError(f"Clover is {hello['state']}", retry_after=2)
        if "Authorization" in self._headers and (
            not hello["you"] or hello["you"]["role"] != "key"
        ):
            raise CloverAuthError("Clover doesn't know this key")
        return hello

    async def now(self) -> dict[str, Any]:
        """Ask for the room, what's running, what was last and the lights."""
        now: dict[str, Any] = await self._ask("GET", "now")
        return now

    async def lights(self, **wish: Any) -> dict[str, Any]:
        """Change the flowers if there's a wish, and get what they do."""
        lights: dict[str, Any] = await self._ask(
            "POST" if wish else "GET", "lights", wish or None
        )
        return lights

    async def say(self, about: str, child: str | None = None) -> str:
        """Ask a question, and get the answer that someone in the next room would give."""
        question = {"about": about, **({"child": child} if child else {})}
        answer: str = await self._ask("GET", "say", **question)
        return answer

    async def log(self, what: str, **more: str) -> str:
        """Log what one word says, and get Clover's sentence about it."""
        sentence: str = await self._write("log", {"what": what, **more})
        return sentence

    async def create(self, entry: dict[str, Any]) -> dict[str, Any]:
        """Add a whole entry to the log, and get what has become of it."""
        change = {"op": "create", "entry": entry}
        answer = await self._write("changes", {"changes": [change]})
        result: dict[str, Any] = answer["results"][0]
        return result

    async def _write(self, path: str, body: dict[str, Any]) -> Any:
        """Send something for the log until Clover has it.

        If only the answer got lost, sending it again does no harm. Clover keeps an entry
        once by its ID, and the same word once within a minute.
        """
        until = monotonic() + PATIENCE
        while True:
            try:
                return await self._ask("POST", path, body)
            except CloverConnectionError as error:
                if monotonic() > until:
                    raise
                await asyncio.sleep(error.retry_after or 2)

    async def _ask(self, method: str, path: str, body: Any = None, **query: str) -> Any:
        try:
            async with self._session.request(
                method,
                self._url / path % query,
                json=body,
                headers=self._headers,
                timeout=TIMEOUT,
                allow_redirects=False,
            ) as response:
                text = await response.text()
            # Where Clover answers in words, it also refuses in words.
            words = response.content_type == "text/plain"
            answer: Any = text if words else loads(text)
            if response.status == 200:
                return answer
            if response.status == 421 and await self._use_address():
                return await self._ask(method, path, body, **query)
            say: str = text if words else answer["error"]["say"]
        except (ClientError, OSError, ValueError, LookupError, TypeError) as error:
            # Nobody answers, or something else than a Clover
            raise CloverConnectionError(str(error) or type(error).__name__) from error
        if response.status == 401:
            raise CloverAuthError(say)
        if response.status in (429, 500, 503, 507):
            wait = response.headers.get("Retry-After")
            raise CloverConnectionError(say, retry_after=float(wait) if wait else None)
        raise CloverError(say)

    async def _use_address(self) -> bool:
        """Call Clover by its address, and say whether that's new.

        It only answers to names of its own. A router may have given it another.
        """
        found = await asyncio.get_running_loop().getaddrinfo(
            self._url.host, None, family=socket.AF_INET
        )
        address = self._url.with_host(str(found[0][4][0]))
        before = self._headers.get("Host")
        self._headers["Host"] = str(address.host_port_subcomponent)
        return self._headers["Host"] != before
