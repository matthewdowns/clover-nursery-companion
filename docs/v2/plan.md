[Clover](../../README.md) / [v2 design](README.md) / Plan

# v2 plan

What is built, what is left and in what order, with the design for each firmware step that remains. Move a step's design into the [firmware](firmware.md) or [API](api.md) page when it ships.

**Contents:** [Built](#built) · [Left](#left-in-order) · [Bench](#5-bench-tests) · [App](#6-the-app) · [Known gaps](#known-gaps) · [People and hardware](#needs-a-person-or-real-hardware) · [Decisions](#decisions)

## Built

Everything here is simulated and compiles for the C5. **None of it has run on a real board.**

- **Core firmware:** [milestones 1 to 7](firmware.md#milestones): sensors, lights, clock, Wi-Fi, signed updates, records and web server.
- **[API](api.md):** joining, parents, helpers, keys, entries, room history, lights, settings and live events.
- **[Backup and restore](api.md#backup-and-restore):** tested with power cuts in the simulator.
- **[Start over](api.md#start-over):** [erases everything for good](firmware.md#starting-over), and finishes by itself after a power cut.
- **[Erasing removed text](firmware.md#erasing-removed-text):** 30 days after an entry is removed, its words leave the chip too.
- **[Packing](firmware.md#packing):** full files of records are packed, so two years of them fit beside 13 months of room history.
- **[Wi-Fi setup and recovery](api.md#wi-fi):** the [setup hotspot](firmware.md#setup-hotspot) with its page, a way back in when every phone is lost, and a card to print with the hotspot's own password.
- **[One image for every Clover](firmware.md#one-image-for-every-clover)** and **[the install page](firmware.md#the-install-page)** that puts it on a board: tested with a pretend board. The page isn't published anywhere yet.
- **[Wiring guide](wiring.md)** and **[housing](../../hardware/v2/README.md).**
- **Tools:** `tools/v2.py` builds, simulates, tests and updates. CI runs the tests and the C5 build.

## Left, in order

| Step | State |
| --- | --- |
| 5. Bench tests | The test program is written. Running it waits for hardware |
| 6. The app | **In progress.** Its [data layer](../../app/README.md) is built, and [the three looks](app.md#three-looks) are drawn. The screens are next |
| 7. A 14-day trial with two parents | |

## 5. Bench tests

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
| [The install page](firmware.md#the-install-page), on macOS, Windows and Linux | It reaches the loader without the Boot button. The port comes back after each restart. A pulled cable and a failed update end as they should. How long writing takes, and the name in the browser's list |
| Home Screen app over HTTP | Keeps its storage and cookie, and opens with Clover unplugged, also after a day and in airplane mode. **Test this first,** with the simulator and `--lan`: [setup step B1](app.md#part-b-on-the-home-network) depends on it |

Also the [wiring guide's checks](wiring.md#bench-checks) and the firmware page's [open questions](firmware.md#open-questions).

## 6. The app

Build the screens in the order of the [Must list](app.md#order-of-work), against the simulator.

- **Built, in [app/](../../app/README.md):** the build with its size check, sync, the queue, the phone's own copy, joining, backup and restore, with unit tests and tests against the simulator. The example requests and replies in `tests/v2/fixtures/` are read by both the C++ and the app tests.
- **To tap through, in [app/tryout/](../../app/tryout/):** the three looks with an invented family. `node tryout/build.ts <file>` writes it as one page that opens in any browser.
- **Still to come in CI:** browser tests with axe, and the C5 build with the real app inside.

## Known gaps

- **Night can't be set by hand.** No route does it. A choice in the app changes that phone's screen, not the limit on the flowers.
- **Clover can't learn that an update exists,** so the app can't announce one. Updates need the computer that holds the key.
- **Home Screen storage on an iPhone is untested** over plain HTTP.
- **A failed save can still appear after a power cut.** The phone was told `not_saved`, but the entry had reached flash. Sending it again is safe: it answers `same`.
- **Slow senders can hold the server** for up to 10 s each, because it answers one request at a time.
- **Real C5 flash is untested.** Power cuts and damage have only been tried on the simulator's flash.

## Needs a person or real hardware

- **A pediatrician** to approve every `[REVIEW]` line in [the app's spec](app.md): the temperature, diaper, sleep, reaction and first-days text, and "This is hard right now".
- **Someone to call every helpline and poison number** before each release.
- **A real board** for all the checks above, including the LED current for each channel.
- **Eyes in a dark room:** the night light's level, the 7 % night limit, and an LED colour to match each of the six flower colours.
- **A real iPhone and Android phone,** with VoiceOver and TalkBack.
- **Two parents** for 14 days, and five new parents who each try to log a feed in under 5 seconds.

## Decisions

- **Three looks:** the app has Hills, Bloom and Blocks, and each phone picks its own. Every other screen has one layout, and takes its letters, colours and corners from the look.
- **Edited text stays.** Only a removed entry's text is erased, in all its versions. An edited entry keeps its history, which is what undo and "who changed this" read. To erase words for good, remove the entry and write it again.
- **Names stay.** A removed person, child or item of a family's own keeps its name, because other entries still show it. The family's shared settings, such as contacts, aren't erased either.
- **First paint and photos:** the pages' security policy lets in `blob:` images, for photos. The app has no inline script or style, so it needs nothing else: what picks day or night before the first paint is a small file of its own. Nothing comes from another site.
- **Setup page and trust:** a page without a token may use the Wi-Fi routes only over the hotspot, and only if Clover has no family yet or the hotspot was started by the button. Otherwise it takes a parent's phone.
- **One hold, one phone:** each hold of the button lets in one new parent at most. It shows in the list of phones, so it can't happen unseen.
- **Start over, the phone that stays:** it keeps its token and phone number, and becomes person 1. The app asks for a name and writes the new `person` entry first.
- **Start over and the air sensor:** what the VOC sensor has learned is kept. It describes the room, not the family.
