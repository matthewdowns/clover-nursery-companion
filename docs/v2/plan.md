[Clover](../../README.md) / [v2](README.md) / Plan

# v2 plan

What is built, what is left, and who can do it. [Design](design.md) has the rules and what was decided.

**Contents:** [Built](#built) · [Left](#left-in-order) · [Bench tests](#bench-tests) · [Known gaps](#known-gaps) · [People and hardware](#needs-a-person-or-real-hardware) · [Later](#later)

## Built

Everything here is tested on a simulator, and the firmware compiles for the C5. **None of it has run on a real board or a real phone.**

| Part | What there is |
| --- | --- |
| **[Wiring](wiring.md)** | Parts and prices, soldering step by step, and the bench checks |
| **[Housing](../../hardware/v2/README.md)** | A printed case with a place for every part. A program checks that it all fits |
| **[Firmware](firmware.md)** | Sensors, lights, clock, Wi-Fi, signed updates, the family's records and the web server. Power cuts, broken flash and lost connections are tried in the simulator |
| **[API](api.md)** | Parents' phones, helpers, keys for integrations, live events, [backup and restore](api.md#backup-and-restore), and [reset](api.md#reset) |
| **[The app](app.md)** | All of it, in three looks, by day and at night. Tested in Chromium, WebKit and Firefox on the real firmware code |
| **[Connect other apps and devices](connect.md)** | Siri, stickers, scripts and [Home Assistant](home-assistant.md). Every recipe on those pages runs in the tests |
| **[The site](firmware.md#the-install-page)** | A first page where anyone can try the app, and a page that installs Clover on a board from a browser. Tested with a pretend board, and not published anywhere yet |

`tools/v2.py` builds, simulates, tests and updates. GitHub runs every test, and compiles the firmware with the app inside.

## Left, in order

1. **Someone builds one.** The [wiring guide](wiring.md) and the [fit test](../../hardware/v2/README.md#read-the-fit-test) come first, then the [bench tests](#bench-tests).
2. **Real phones.** The app on an iPhone and an Android phone, with VoiceOver and TalkBack.
3. **A pediatrician** reads the health texts.
4. **Two parents** use it for 14 days.
5. **A release:** the site, with an image that anyone can put on a board.

## Bench tests

**Lights test program** (written, never run on a board): the [fuse check](wiring.md#bench-checks) needs every LED forced fully on, which the firmware never allows. So `python3 tools/v2.py bench` is a separate program for the bench, and a family's Clover never runs it.

**With the normal firmware,** on a real board:

| Check | Looking for |
| --- | --- |
| Longest stop during a save | About 45 ms is typical for one erase, and 400 ms is the worst a similar chip allows |
| LEDs and sensors during saves | No flicker and no false I2C errors |
| Free memory | With 4 live phones and 6 page loads |
| Start-up with a full store | How long until `ready` |
| [The install page](firmware.md#the-install-page), on macOS, Windows and Linux | It reaches the loader without the Boot button. The port comes back after each restart. A pulled cable and a failed update end as they should. How long writing takes, and the name in the browser's list |
| Pulling the plug during saves | Nothing confirmed is lost |
| Hotspot with home Wi-Fi | Both work together, and the sign-in window opens on iPhone, Android and Windows |
| A computer on the hotspot, with a route to home by way of Clover | Nothing it sends arrives at home, also after the hotspot starts again or changes channel. An address, the setup page and `clover.local` still work |
| Home router set to 192.168.71.x | The hotspot moves to 10.71.71.1, and the phone comes back and finishes. The [open questions](firmware.md#open-questions) have the rest |
| `clover.local` | Works on iPhone and Android |
| Home Screen app over HTTP | Keeps its storage and cookie, and opens with Clover unplugged, also after a day and in airplane mode. **Test this first,** with the simulator and `--lan`: [setup step B1](app.md#part-b-on-the-home-network) depends on it |

Also the [wiring guide's checks](wiring.md#bench-checks) and the firmware page's [open questions](firmware.md#open-questions).

## Known gaps

- **Night can't be set by hand.** No route does it. A choice in the app changes that phone's screen, not the limit on the flowers.
- **Clover can't learn that an update exists,** so the app can't announce one. Updates need the computer that holds the key.
- **Home Screen storage on an iPhone is untested** over plain HTTP.
- **A failed save can still appear after a power cut.** The phone was told `not_saved`, but the entry had reached flash. Sending it again is safe: it answers `same`.
- **Slow senders can hold the server** for up to 10 s each, because it answers one request at a time.
- **Real C5 flash is untested.** Power cuts and damage have only been tried on the simulator's flash.

## Needs a person or real hardware

- **A pediatrician** to approve every `[REVIEW]` line in [the app's spec](app.md): the temperature, diaper, sleep, reaction and first-days text, and the page "Parent support".
- **Someone to call every helpline and poison number** before each release.
- **A real board** for all the checks above, including the LED current for each channel.
- **A look in a dark room:** the night light's level, the 7 % night limit, and an LED colour to match each of the six flower colours.
- **A real iPhone and Android phone,** with VoiceOver and TalkBack.
- **Two parents** for 14 days, and five new parents who each try to log a feed in under 5 seconds.

## Later

- **Matter over Wi-Fi:** today, Clover reaches Apple Home, Google Home and Alexa [through Home Assistant](home-assistant.md#apple-home-google-home-and-alexa), which can also switch a smart-plug humidifier to keep the room at 30–50 % humidity. With Matter, that would work without a computer that runs Home Assistant. Wi-Fi rather than Thread, so nobody needs to own a Thread border router.
- **HTTPS:** phones use plain HTTP on the home network for now. There are no accounts: each phone has its own key.
- **For the app:** what [its page](app.md#order-of-work) puts off.
