"""Clover's own API: JSON over plain HTTP on the home network."""

import asyncio
import socket
from typing import Any

from aiohttp import ClientError, ClientSession, ClientTimeout
from yarl import URL

API_VERSION = 2
TIMEOUT = ClientTimeout(total=10)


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
        self._headers = {"X-Clover": "1", "Connection": "close"}
        if key:
            self._headers["Authorization"] = f"Bearer {key}"

    async def hello(self) -> dict[str, Any]:
        """Ask who is there. Without a key, Clover answers this one too."""
        hello = await self._ask("GET", "hello")
        if hello.get("api") != API_VERSION:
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
        return await self._ask("GET", "now")

    async def lights(self, **wish: Any) -> dict[str, Any]:
        """Change the flowers if there's a wish, and get what they do."""
        if wish:
            return await self._ask("POST", "lights", wish)
        return await self._ask("GET", "lights")

    async def change(self, changes: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """Change the log. The answer has one result for each change.

        Every entry brings its own ID, so it's safe to send it twice.
        """
        try:
            answer = await self._ask("POST", "changes", {"changes": changes})
        except CloverConnectionError as error:
            await asyncio.sleep(error.retry_after or 2)
            answer = await self._ask("POST", "changes", {"changes": changes})
        results: list[dict[str, Any]] = answer["results"]
        return results

    async def _ask(self, method: str, path: str, body: Any = None) -> dict[str, Any]:
        try:
            async with self._session.request(
                method,
                self._url / path,
                json=body,
                headers=self._headers,
                timeout=TIMEOUT,
                allow_redirects=False,
            ) as response:
                answer: Any = await response.json()
            if response.status == 200:
                return dict(answer)
            if response.status == 421 and await self._use_address():
                return await self._ask(method, path, body)
            say: str = answer["error"]["say"]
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
