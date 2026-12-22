[Clover](../../README.md) / [v2 design](README.md) / Plan

# v2 plan

What is built, what is left and in what order, with the design for each firmware step that remains. Move a step's design into the [firmware](firmware.md) or [API](api.md) page when it ships.

**Contents:** [Built](#built) · [Left](#left-in-order) · [Start over](#1-start-over) · [Wi-Fi and setup](#2-wi-fi-setup-hotspot-and-recovery) · [Removed text](#3-erasing-removed-text) · [Packing](#4-packing) · [Bench](#5-bench-tests) · [App](#6-the-app) · [Known gaps](#known-gaps) · [People and hardware](#needs-a-person-or-real-hardware) · [Decisions](#decisions)

## Built

Everything here is simulated and compiles for the C5. **None of it has run on a real board.**

- **Core firmware:** [milestones 1 to 7](firmware.md#milestones): sensors, lights, clock, Wi-Fi, signed updates, records and web server.
- **[API](api.md):** joining, parents, helpers, keys, entries, room history, lights, settings and live events.
- **[Wiring guide](wiring.md)** and **[housing](../../hardware/v2/README.md).**
- **Tools:** `tools/v2.py` builds, simulates, tests and updates. CI runs the tests and the C5 build.

## Left, in order

| Step | State |
| --- | --- |
| Backup and restore | **In progress** |
| 1. Start over | Designed |
| 2. Wi-Fi, setup hotspot and recovery | Designed |
| 3. Erasing removed text | Designed, tried in a lab program |
| 4. Packing | Designed, ratio measured on invented data |
| 5. Bench tests | The test program is written. Running it waits for hardware |
| 6. The app | [Specified](app.md) |
| 7. A 14-day trial with two parents | |

App work can start now against the simulator. Only the screens for steps 1 and 2 have to wait.

## 1. Start over

`POST erase`, for parents only.

1. The first call returns a token, valid for 60 s.
2. The second call, with that token, erases.

The app offers a download before the first call.

| Removed | Kept |
| --- | --- |
| All records, room history, every other phone and key | Wi-Fi, the update key, device settings, the phone that asked |

**Order, so a power cut can't leave it half done:**

1. Write an `erasing` mark in the `settings` partition.
2. Erase the records and room history.
3. Clear the log's own mark (its store ID and last version number), and remove the other phones and keys.
4. Start a new log with a new `storeId`.
5. Clear the `erasing` mark last.

At start, an `erasing` mark means "finish the job". **Check it before the log's mark:** otherwise missing files are taken for damaged storage, and Clover waits for a person. Each step must be safe to repeat. Phone numbers are never used again, even after an erase.

`CareLog::erase()` works only on damaged storage today, so it needs a second way in.

**Other phones** need to tell an erased Clover from a new one. Add to `hello`:

- **`storeOrigin`:** `new` or `erased`
- **`previousStoreId`:** the ID before the erase

| The phone sees | It does |
| --- | --- |
| `erased`, and `previousStoreId` is the one it knows | Says so, offers a download, then clears its copy and queue |
| `new`, or another ID | Offers "Put your entries back" |

**Test:** cut the power at every flash operation. Clover must come back either untouched or fully erased, never claimed by a stranger.

## 2. Wi-Fi, setup hotspot and recovery

**Routes:**

| Route | Does |
| --- | --- |
| `GET wifi` | The network's name, state, signal, and why the last try failed |
| `GET wifi/networks` | The last scan, strongest first |
| `POST wifi` | `{"ssid", "password"}`. The name is 1–32 bytes. The password is 8–63 characters, or left out for an open network |

The password is never returned or printed.

**Hotspot page:**

- `/setup` is a small separate file, with no storage and no framework. It must work in a phone's sign-in window.
- While the hotspot is on, Clover answers every DNS name with `192.168.4.1` and redirects requests for unknown hosts to `/setup`. Today those get 421, which must stay so on the home network.
- The phone sends its time and zone with `POST clock`. The app carries a table from zone names to POSIX rules (about 4.3 KB compressed). If the rule doesn't match the phone's offset today, send a fixed offset and correct it later.

**Joining:**

- The hotspot and home Wi-Fi run together until 2 minutes after joining, so the page can show the result. Today, saving a network closes the hotspot at once.
- A try ends after 20 s, with its own reason: wrong password, network not seen, or no address from the router. The network choice is kept.
- If a network is saved, the hotspot closes after 15 minutes, as today.

**Handing over to `clover.local`:** a cookie belongs to one address, so the hotspot page can't sign the phone in. It shows a one-time code, valid for 10 minutes, as a link and a QR code: `http://clover.local/#join=<code>`.

**Recovery:** hold the Boot button for 10 s and join the hotspot.

- **Only a hotspot started by the button may let in a new parent** on a Clover that has records. One that started because no network is saved, or from the console, may not.
- It deletes nothing. The new parent can remove the lost phones.
- `Access` already knows the state where records exist but no parent's phone does (`Recovery`). Joining is closed in it today.

**Password and card:** `tools/v2.py` makes a random hotspot password for each build, replacing the public `clover-setup`, and a printable card with the hotspot's name and password and two QR codes: *Join Clover's Wi-Fi* and *Open Clover*.

## 3. Erasing removed text

Removing an entry only marks it. Its note and details stay in the log. This step erases them 30 days later.

**A daily job,** only when the clock can be trusted. For each closed file with an entry removed more than 30 days ago:

1. Write a new file. For the due entries, keep the ID, kind, revision, `seq` and removed mark, drop the note and details, and set flag bit 4, `flagTextDropped` (already reserved).
2. Read it back and compare.
3. Rename it over the old one.
4. Update the copy in PSRAM.
5. Erase the free blocks. littlefs doesn't, and the words would stay on the chip.

- If the newest file holds text that is due, close it early. With light use it may not fill for weeks.
- It needs 64 KB free, which the firmware already keeps back.
- Phones drop their own copies when they see the flag. The mark stays, so an old backup can't bring the entry back.
- Backups a family already downloaded keep the text. The app says so.

A lab program did this with 90 entries and 882 power cuts. No other entry changed, and the next run always finished. Port that test.

## 4. Packing

**Why:** at 40 entries a day, records fill their space in about 1.3 years. The goal is two. Packed, they last about 2.3 years, or 2.8 if room history shrinks to 60 days.

**How:** when a file closes, compress it with the miniz in the chip's ROM (`tdefl` and `tinfl`, 128 probes). Invented data came to 54.7 % of its size.

1. Compress into PSRAM (168 KB while it runs).
2. Write `<number>.new`: a header with format, size and checksum, then the data.
3. Sync, read it back, unpack it and compare.
4. Rename it to `<number>.z`.
5. Delete `<number>.log`.

**At start:** delete any `.new`, and ignore a `.z` whose `.log` still exists.

- **Ship reading `.z` one release before writing it,** so a rollback can always read the log.
- Pack only after the running firmware has passed its trial.
- Never delay or block a save.
- Don't use `tinfl_decompress_mem_to_mem()`: it puts 11 KB on the stack.
- Whatever finds files by name must learn `.z` first. Today `CareLog` counts only `.log`, and would take a packed log for a missing one.
- Step 3's daily job must then rewrite packed files too.

**Tests:** a power cut at every flash operation, two years at 40 entries a day with room history, and the previous release reading a packed store.

## 5. Bench tests

**Lights test program** (written, never run on a board): the [fuse check](wiring.md#bench-checks) needs every LED forced fully on, which the firmware never allows. So `python3 tools/v2.py bench` is a separate program for the bench, and a family's Clover never runs it.

**With the normal firmware,** on a real board:

| Check | Looking for |
| --- | --- |
| Longest stop during a save | About 45 ms is typical for one erase, and 400 ms is the worst a similar chip allows |
| LEDs and sensors during saves | No flicker and no false I2C errors |
| Free memory | With 4 live phones and 6 page loads |
| Start-up with a full store | How long until `ready` |
| Pulling the plug during saves | Nothing confirmed is lost |
| Hotspot with home Wi-Fi | Both work together, and the sign-in window opens |
| `clover.local` | Works on iPhone and Android |
| Home Screen app over HTTP | Keeps its storage and cookie. **Test this first,** with the simulator and `--lan`: [setup step B1](app.md#part-b-on-the-home-network) depends on it |

Also the [wiring guide's checks](wiring.md#bench-checks) and the firmware page's [open questions](firmware.md#open-questions).

## 6. The app

Build it in the order of the [Must list](app.md#order-of-work). First:

1. `app/` with its build, size check and unit tests.
2. Example requests and replies in `tests/v2/fixtures/`, read by both the C++ and the app tests. They also settle what goes inside the shared `json` kinds: `family`, `units`, `howTo`, `contacts`, `display`, `person` and `child`.
3. CI: Node 24, type check, unit tests, bundle and size check, and the C5 build with the real app inside. On Linux and macOS, browser tests with axe.
4. Sync, the queue and the phone's copy, before any screen.

## Known gaps

- **Night can't be set by hand.** No route does it. A choice in the app changes that phone's screen, not the limit on the flowers.
- **Clover can't learn that an update exists,** so the app can't announce one. Updates need the computer that holds the key.
- **Altitude is stored but not sent to the CO₂ sensor.**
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

- **Edited text stays.** Only a removed entry's text is erased, in all its versions. An edited entry keeps its history, which is what undo and "who changed this" read. To erase words for good, remove the entry and write it again.
- **First paint and photos:** the pages' security policy will let in `blob:` images, and the app's own inline style and theme script by their hashes, which the build works out. Nothing else inline, and nothing from another site.
- **Setup page and trust:** a page without a token may use the Wi-Fi routes only over the hotspot, and only if Clover has no family yet or the hotspot was started by the button. Otherwise it takes a parent's phone.
- **Start over, the phone that stays:** it keeps its token and phone number, and becomes person 1. The app asks for a name and writes the new `person` entry first.
- **Start over and the air sensor:** what the VOC sensor has learned is kept. It describes the room, not the family.
