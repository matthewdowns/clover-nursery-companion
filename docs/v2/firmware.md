[Clover](../../README.md) / [v2](README.md) / Firmware

# v2 core firmware

The core firmware is everything on the device except the app. It covers:

- reading the sensors;
- driving the lights;
- keeping time;
- staying on Wi-Fi;
- taking updates;
- answering the service button, with the flowers as its light;
- keeping the family's records, the settings and the room's history;
- answering phones over HTTP, as the [API](api.md) describes.

A USB serial console shows the same things, so the board can be bench-tested without a phone.

This page is the design. Code follows it, milestone by milestone.

## Platform

| Choice | Value | Why |
| --- | --- | --- |
| Framework | Arduino-ESP32 **3.3.x** (3.3.5 or later), on ESP-IDF 5.5 | Supports the XIAO ESP32-C5. Builds with `arduino-cli` on Windows, macOS and Linux, and ESP-IDF calls are available where Arduino falls short. The exact version is pinned in the tooling. |
| Board | `esp32:esp32:XIAO_ESP32C5`, with PSRAM on and USB CDC on boot | |
| Language | C++17 | |
| Libraries | **None from outside.** Small drivers are written for each part. | Fewer moving parts, and no library breaks the build. |
| Vendored code | Sensirion's Gas Index Algorithm (BSD-3-Clause) | Turns the SGP41's raw signals into the 1–500 VOC and NOx indexes. Copied into the source tree, with its notice. |
| | littlefs 2.11 (BSD-3-Clause) | The file system for records and history. Vendored, not the core's own copy, so the board, the tests and the simulator run the same code, and so a failed mount can never format. |
| Tooling | `tools/v2.py`, standard-library Python only | Same as v1. |

**Flash layout (8 MB):**

| Partition | Size |
| --- | --- |
| NVS: Wi-Fi, the update key, and what a board was told over USB | 20 KB |
| OTA state | 8 KB |
| Two app slots | 3 MB each |
| Records and room history (LittleFS) | 1.8 MB |
| Settings, phones and VOC state (NVS) | 64 KB |
| Crash dump | 64 KB |

Changing this table needs one flash over USB. A board that held anything else before, such as v1-style test firmware, should be flashed once with `upload --erase`.

## Rules

These hold for every module.

1. **Never block.**
   - Every I²C transaction times out within 20 ms.
   - The main loop never waits longer than one message to a part takes, 1.7 ms at most by our sums.
   - Anything slower is a state machine that comes back later.
   - *Two exceptions.* Erasing a flash block stops all code on the chip, usually for about 45 ms and at worst for 400 ms. A lock, the flash gate, keeps that out of a sensor transaction or an LED frame, so the only effect is a short pause. And starting the setup hotspot or changing the band waits for the radio, for up to a second.
2. **Missing is normal.**
   - Every part is in one of four states: *absent*, *starting*, *ok* or *faulty*.
   - Parts are probed at boot, and re-probed every 30 s until they're ok.
   - Three errors in a row mark a part faulty, and it's probed again later.
   - No part's failure ever resets the board.
3. **Lights start dark.**
   - The flowers stay off at boot and after a crash. If settings can't be read, nothing lights by itself.
   - They only light once settings have loaded.
4. **The current cap comes last.** The cap is the final step before the LEDs. Nothing upstream can get past it.
5. **No flashing.**
   - The flowers never blink or strobe.
   - Every change fades over at least 300 ms. Only a lower current limit applies at once.
   - Slow breathing effects take 4 s or longer per cycle.
6. **Watchdog.**
   - The core's 5 s task watchdog guards the main loop. A hang reboots the board.
   - The crash cause is kept for the health report.
7. **Bounded memory.**
   - Drivers allocate nothing after startup.
   - Buffers are fixed in size, except the web server's for a reply, which grows in PSRAM. History lives there too.

## Architecture

One main loop runs a simple scheduler. Each module has `begin()` and `tick(now)`, and every tick returns quickly. Wi-Fi runs on ESP-IDF's own tasks. The LED timing hardware (RMT) and USB work by interrupts. The console reads whatever has arrived on each pass of the loop.

```
 ┌────────────────── main loop (cooperative) ───────────────────┐
 │ Power  Bus→Sensors  Lights  Time  Network  Status  Console   │
 └──────────┬───────────────────────────────────▲───────────────┘
            ▼                                   │
     State store: latest readings, health,   Event queue: the button
     the time (snapshot copies for readers)
            ▲
            │
      Web server task, store task
```

- **State store:** holds the latest readings, and how the board is doing. Each reading carries its time and a quality flag. Readers take a snapshot copy under a short lock, so the web server's task never sees a value half-written.
- **Web server task:** ESP-IDF's HTTP server, one request at a time. It reads the state store and works on the records itself, so a slow phone never holds up the loop.
- **Store task:** loads the records after a start, saves room history and the VOC state, [erases the text of removed entries](#erasing-removed-text), packs full files, and erases everything when a parent resets Clover, or when it can't be read and someone types `storage format`.
- **Locks** are always taken in this order: the records or the room history, then the file system, then the flash gate. The main loop holds the gate for each of its passes and never takes the others. No task rests while it holds one, because a request may be waiting for it. The one exception is making the new file system in a reset: no request needs a lock then.
- **Event queue:** carries what the button asks for: the status, or the setup hotspot.

## Modules

### Power

The charger's 5 V comes in through the XIAO's own USB-C port. The firmware reads it at the XIAO's 5V pin, through a divider on D0, ten times a second and averages it:

`supply mV = reading mV × 147 ÷ 47`

| Supply | Meaning | Action |
| --- | --- | --- |
| ≥ 4.6 V | Good | Full LED cap. |
| 4.4–4.6 V | Weak charger | Halve the LED cap and flag *power weak*. |
| < 4.4 V while the LEDs are on | Sagging | Lower the cap by a tenth of the family cap each second, until the supply recovers or a tenth is left. |
| < 1 V | The board couldn't run on this, so the divider isn't connected | Halve the LED cap, because the charger can't be judged. It isn't flagged as a fault. |

If the last reset was a brownout, the board starts at half cap with *power weak* set. Both clear, as after any weak charger, once an hour has passed without a reading under 4.6 V.

The reading is taken before the lights' fuse. If the fuse trips, the flowers go dark and nothing reports it.

### Lights

`device.local.json` sets the layout: plates, LEDs per plate, byte order (GRBW for SK6812 RGBW), mA per channel, the cap and the night limit. The default is two flowers, each a centre plate with one LED and a ring with six: `[1, 6, 1, 6]`. A board can be [told another](#one-image-for-every-clover) over USB, or that it has no lights.

Each frame passes through these steps:

```
status when asked, cue, scene or feeding glow → each plate's target colour (RGBW) → fade (50 Hz)
      → gamma → night limit → current cap → RMT output
```

- **Fade:** every change fades over 500 ms, and never less than 300 ms. A new target mid-fade starts from what the plate shows, so nothing jumps.
- **Gamma:** each channel's level becomes a PWM duty with gamma 2.2. On an RGB strip, white is mixed from red, green and blue.
- **Night limit:** while the light sensor says the room is dark, the whole frame is scaled down to draw no more than **7 % of the cap** (10 mA by default). Quiet hours apply it by the clock. The limit has to stay under 8 %, because light readings stop counting there. A higher limit would keep the flowers bright enough to hide the morning from the light sensor, so the generator refuses one. For the same reason, while the flowers are at 8 % or more, the room keeps its last dark or light decision.
- **Current cap:** the firmware estimates the current as each channel's PWM steps × 18 mA at full ÷ 255, summed. The 18 mA figure gets measured on the bench and set in `device.local.json`. If the frame is over the cap in force, the whole frame is scaled down, so colours keep their hue, and rounded down, so rounding can't lift it back over. The cap in force is the family cap (150 mA by default) times the power module's share. This is the last step before the LEDs, and it has a ceiling of 150 mA in the code (`ceilingMilliamps`), which nothing a board is told can lift. Every channel of 14 LEDs at full would be about 1000 mA.
- **Budget changes:** a lower budget, from the room going dark or the supply sagging, applies at once. A higher one rises by the whole family cap over 2 s, so lifting the night limit or restoring the cap brightens the flowers smoothly, never in one frame.
- **Output:** a frame is only sent when it changes, plus once a second, so a corrupted frame fixes itself. It's always as long as the longest strip's, and dark after the last LED. So LEDs that Clover was never told of stay dark, even after a restart that found them lit.
- **RMT output:** 100 ns ticks. A 0 is 0.3 µs high and 0.9 µs low, and a 1 is 0.7 µs high and 0.6 µs low. That is inside the limits of both the SK6812 and the WS2812B, so either kind of strip works. The line idles low between frames.
- **What a flower shows** is the first of these that applies: the status, when somebody asked for it; a cue; its scene; the glow of a feed.
- **Scenes,** each flower with its own:
  - *off*, which is also how the flowers start, including after a crash;
  - *night light*: low warm white, about 4 mA in all. A family can have it come on by itself for quiet hours. It then goes off by itself too, unless somebody chose a scene meanwhile;
  - *steady colour*;
  - *slow breathing*: from 20 % to full along a cosine, 6 s a breath.
- **Timer:** a scene can end by itself after up to 12 hours. It dims over its last minute.
- **Cue:** a colour for up to 10 s, not at night unless asked.
- **Feeding glow:** if a family turns it on, the flower for the side in use glows amber while it's off, or both do for a bottle or a tube. The store task works out the side from the records. A side open for more than 2 hours was forgotten, and stops glowing.
- **For the bench,** from the console:
  - *test*: each plate red, green, blue and white for a second each, then every plate at full for 3 s so the current can be measured, then off;
  - *set by plate*: one plate at a time.

The app's side of this is in [`lights`](api.md#lights). `Scenes` has its own short lock, because the web server's task changes it and the main loop reads it.

### Sensor bus

- **Bus:** `Wire` on D4/D5 at 100 kHz, with a 20 ms timeout. One transaction runs at a time. Each pass of the main loop gives one part its turn, and a turn is at most one short transaction. Any wait a part needs, such as a command's execution time, is spent away from the bus, with a millisecond or two to spare, so no part waits on another.
- **Recovery:** after a timeout, a bus fault or a short read, the firmware glances at SDA, at most once a second. Only if a part is holding it low does the firmware release the bus, clock SCL up to nine times until the part lets go, send a STOP and start the bus again. Wire allocates memory when it starts, so it isn't restarted for an ordinary NACK. If SDA stays low, the bus stays stopped, the parts go faulty, the console says the bus is stuck, and the check repeats every second.
- **Checks:** Sensirion parts return a CRC-8 (polynomial 0x31, starting value 0xFF) with every data word, and the firmware sends one with every argument. A failed check counts as an error.
- **Part states:** each part is *absent*, *starting*, *ok* or *faulty*. A part that doesn't answer its probe is absent, which is normal. Three errors in a row make a part faulty, and its readings are marked missing. Absent and faulty parts are probed again every 30 s. A part seen since boot stays faulty, not absent, until it answers again. No part ever resets the board.
- **State store:** each reading keeps its time and a quality: *missing*, *warming up*, *good* or *reduced accuracy*.

| Part | Address | Schedule | Details |
| --- | --- | --- | --- |
| STCC4 + SHT41 | 0x64 | Continuous mode, read every 10 s | CO₂, temperature and humidity. The STCC4 reads the SHT41 itself, so without the STCC4 there's no temperature or humidity. **Probe:** stop any measurement left running by a restart of the board alone (`0x3F86`, 1.2 s), check the product ID (`0x365B`, `0x0901018A`), then start continuous mode (`0x218B`). **Altitude:** if the family set one, the STCC4 is told the air pressure there (`0xE016`, in steps of 2 Pa, from the standard atmosphere): before each start, and at once when the setting changes, which it allows while measuring. It keeps that until its power goes, so going back to 0 m is told too. If it won't take it, the readings go on without, and it's told again after the next one. **Read:** `0xEC05`, then 4 words after 1 ms. If no new data is ready, it tries again 150 ms later, as the datasheet advises. CO₂ is *warming up* for the first 21.5 s after each start, because the STCC4 reports a fixed 390 ppm during that time. If the temperature or humidity can't be from a room, they are *missing* and CO₂ is *reduced accuracy*. Automatic self-calibration is built in and always on. A fresh-air calibration (`0x362F`) becomes an app action later. |
| SGP41 | 0x59 | 10 s conditioning at start (`0x2612`, once a second), then every 1 s (`0x2619`, read 50 ms later) | Each read sends the latest temperature and humidity from the pod, if they're under 30 s old. If those are missing, it sends 25 °C and 50 % and marks the result *reduced accuracy*. Sensirion's Gas Index Algorithm turns the raw signals into VOC and NOx indexes. The indexes are *warming up* while the algorithm gives 0, for its first 45 samples. After an unplug, the algorithm keeps what it has learned. Once it has learned for 3 hours, its VOC state is saved every 5 minutes. After a restart it's used only if it's under 10 minutes old, as Sensirion allows, and only if the time comes from the DS3231 or the internet. |
| VEML7700 | 0x10 | Every 2 s, adjusting its own gain and timing | Gives lux. **Probe:** the ID register (`0x07`, low byte `0x81`). **Ranging:** nine steps from gain 1/8 at 25 ms to gain 2 at 800 ms, starting at gain 1/8 and 100 ms. Below 100 counts it steps up, and above 10 000 counts it steps down. Each change waits twice the integration time before reading. Lux is 0.0042 per count at gain 2 and 800 ms, scaled for the others, with Vishay's correction above 1000 lx at the low gains. The config is re-read every 30 s, in case the part lost power and woke up shut down. The room counts as **dark** below 5 lx for 2 minutes, and as **light** above 15 lx for 2 minutes. Readings only count while the flowers are under 8 % of the cap; any other reading breaks the 2-minute run. Both thresholds are settings. |
| DS3231 | 0x68 | At boot, every hour, and after each internet time sync; status checked every minute | **Probe:** the status register (`0x0F`). If its oscillator-stop flag is set, its time is invalid and ignored, and the status is purple. Registers that hold no real date are treated the same way. **Write:** the seven time registers in 24-hour BCD, then 0 to the status register, which clears the flag and turns off the unused 32 kHz output. See [Time](#time) for when. |

### Time

Time is kept in UTC, and every value carries a quality flag:

| Source | Quality |
| --- | --- |
| Internet time server (NTP) | *synced* |
| DS3231 | *clock* |
| A phone, through [`POST clock`](api.md#post-clock) | *phone* |
| Nothing yet | *unknown* |

A better source always replaces a worse one, and a worse one never replaces a better one.

- **Internet time:** SNTP from `pool.ntp.org`, checked every hour. It starts once Wi-Fi is up. Its callback runs on the network task, so it only leaves the time in a mailbox, and the main loop collects it.
- **DS3231:** read at boot and every hour after, so a home without internet doesn't drift with the board's own crystal. After each internet sync, it's read again and compared. If it's more than 2 s off, or has lost its time, it's rewritten at the start of a second, and its oscillator-stop flag is cleared.
- **Phone:** a phone's time is used only while nothing better is known. If the DS3231 has lost its time, the phone's time sets it, so a home without internet still keeps time through power cuts. On the console, `time set` stands in for the phone.
- **Long uptimes:** the time is re-anchored to the board's millisecond counter every day, so its roll-over at 49.7 days changes nothing.
- **Local time:** from a POSIX timezone string, set by the first phone, with the build's as the default, read by the firmware's own parser so the board and the simulator agree on every platform. It handles daylight saving, including the southern hemisphere, half-hour offsets and `J`, day-number and `M` rules. Records use UTC.
- **Quiet hours:** in local time, 19:00 to 07:00 by default. During them the flowers are held to the night limit, as in a dark room. While the time is unknown, quiet hours don't apply.

### Network

- **Home Wi-Fi:** joins using the saved network. The C5 chooses 2.4 or 5 GHz itself, unless the `wifiBand` setting picks one. The network's name and password are kept in flash, in their own small NVS namespace. The password is never printed.
- **Reconnecting:** the firmware does its own reconnecting; the core's auto-reconnect is off. Each try gives up after 20 s. Retries back off from 1 s, doubling up to 60 s, and go back to 1 s once joined. The status turns amber after 3 minutes without home Wi-Fi, or while connected below −75 dBm. Wi-Fi trouble never reboots the board.
- **Setup hotspot:** starts when no network is saved, or on a 10-second button hold, or from the console. It runs beside home Wi-Fi: see [Setup hotspot](#setup-hotspot).
- **A new network** is tried before it's saved, so a wrong one never replaces one that works. Whatever goes wrong, a power cut included, the board goes back to the saved one. The name and password are saved in one write.
- **How a try ends:** joined, wrong password, not found, no address from the router, refused, or not saved. It has 20 s. If the radio gives up sooner it gets a second go, since one lost packet can look like a wrong password.
- **Local name:** an mDNS name from `device.local.json`, `clover.local` by default. It starts with the first join or the hotspot.
- **Being found:** with the name, Clover announces the mDNS service `_clover._tcp` on port 80, so that Home Assistant finds it. Its `id` is the radio's MAC address, which never changes and says nothing about the family. [`hello`](api.md#get-hello) has it too.
- **Internet time:** SNTP starts at the first join.
- **Never waiting:** the loop polls the link's state. Joining, scanning and the hotspot all run on the Wi-Fi task, and the loop only checks back. It does wait for the radio when the hotspot starts, up to a second, and when the band changes, about 100 ms.

### Setup hotspot

| Started by | Stays on | Can add a parent's phone to a Clover with a family |
| --- | --- | --- |
| No saved network | Until 2 minutes after one joins | No |
| `hotspot` on the console | 15 minutes | No |
| A 10-second hold | 15 minutes, from the last hold | One, for each hold |

- **Joining** leaves it on for 2 more minutes, so the page can show the result. A failed try leaves at least 2.
- **One radio:** the hotspot is always on the same channel as home Wi-Fi. Joining a network on another channel moves it, and a phone may drop off for a moment. The page keeps checking, and says how to reconnect.
- **Radar channels** (52–144): the board can't run a hotspot there, so it leaves such a home network until the hotspot closes. While it's on and home Wi-Fi is lost, the board doesn't look for it, because each look would drop the phones.
- **Its address** is 192.168.71.1, the same on the card and the setup page. The usual 192.168.4.1 is also what eero and some other routers use at home, and with the same addresses on both sides a reply can go out of the wrong one.
  - **If home Wi-Fi overlaps it anyway,** the hotspot moves to 10.71.71.1 and starts again. Phones on it drop off for a moment, and the setup page opens at the new address. It stays there until a restart. The card's address doesn't work then, but any made-up name does, such as `http://clover.setup`.
  - **Until it has moved,** no request counts as from the hotspot. So nobody at home can pass for a phone on it.
- **Phones on it can't reach the home network.** The core's network code (lwIP) passes packets on between the two sides, and that can't be switched off. So Clover looks at each packet from the hotspot first. It drops every IPv4 packet that isn't for Clover's address there, for everyone on the hotspot, or multicast. lwIP passes on no other kind. Each start of the hotspot takes this check off, and Clover puts it back straight after, or on the next pass of the loop if the Wi-Fi code restarted it.
- **Name lookups:** while it's on, Clover answers every name with its own address there. A phone's sign-in check then reaches Clover, which sends it to `/setup`, and the phone opens the page by itself. This covers the checks of iPhones, Macs, Android and Windows.
- **Which side a request came in on** is read from the connection's own two addresses. Both must be in the hotspot's own network, which home Wi-Fi mustn't share. Nothing the phone sends counts.
- **The page** is in [firmware/setup-page](../../firmware/setup-page/), about 9 KB compressed, and 13 KB for its font. It has no storage and loads nothing from elsewhere. A phone's time and zone go along with the network. A zone whose rule it can't work out goes as today's offset, with no name, and the app corrects that later.
- **Scanning** listens to each channel for 120 ms and goes back between them, about 5 s in all by our sums. Live streams stay open: data waits for a fraction of a second and nothing is lost. The board scans only when someone asks, at most every 15 s, and never during a try.

**Who can do what:** the hotspot's password alone gives no access to a Clover with a family, because it may be on a card on the wall. The button has to be held too, and that takes someone in the room.

- **The code** for `clover.local` is random, lasts 10 minutes, works for one phone, and is gone after a restart. It is only ever in the reply to a POST from the hotspot, and after the `#` of a link, which browsers don't send.
- **One phone for each hold,** whichever came first, the code or the hold.
- **Guessing:** five wrong codes, then a minute's wait. Only a minute without wrong guesses clears the count, so nobody can use a helper's code to go on guessing. Wrong guesses never spoil the real code, but someone on the home network can make it wait.
- **Another web page** can't reach any of this: Clover checks the name it was asked for, the page's `Origin` and its own header.
- **When the list of phones is full,** recovery uses a place kept for it.

### Service button and status

There is no separate button or status light to buy. The button is the XIAO's own **Boot** button, and the flowers show the answer.

**Button:**
- Debounce is 30 ms.
- A short press shows the status for 5 seconds.
- From 5 s of holding, one flower is blue, to mean "keep holding". Releasing the button then cancels.
- At 10 s the setup hotspot starts, and both flowers are blue for 5 seconds.
- Holding it while the power comes on starts the chip's USB download mode instead. Unplug and plug in again to leave it.

The flowers show **the most important problem only**:

| Priority | Flowers | Meaning |
| ---: | --- | --- |
| 1 | Both blue | Setup hotspot is on |
| 2 | Both red | Power is weak: the charger is too small or failing |
| 3 | One red | A sensor or the clock board stopped answering. The app and the console's `status` name it. |
| 4 | Both amber | Wi-Fi is weak or disconnected |
| 5 | Both purple | The clock's coin cell is dead, or the clock lost its time |
| 6 | Both green | No problems found |

The colours are dim, steady and faded in and out like everything else, and the scene comes back by itself. They pass through the night limit and the cap too. If a family sets a night limit under 7 %, the status alone may use 7 %, because dimmer colours can't be told apart.

"One flower" is the first half of the plates. A build with a single plate can't show the difference between one red flower and both, and a build without lights shows nothing: the app and the console still say it all.

### Updates

The **update engine** takes a firmware image in chunks from any transport. Its route shares the web server, so the main loop never waits on an upload. `tools/v2.py upload --wifi` drives it.

```
GET  /api/update   → {"nonce":"<32 hex digits>","space":<bytes in the app slot>}
POST /api/update   the raw image, with X-Update-Size, X-Update-SHA256 and X-Update-Proof
```

1. **Prove the sender.** The board issues a random 16-byte nonce from the hardware random number generator. It works once, for 10 minutes. Whoever asks within the first five gets the same one, and a wrong proof doesn't use it up, so nobody on the network can spoil an update. The sender returns:

   `HMAC-SHA256(key, nonce ‖ image SHA-256 ‖ image size as 4 bytes, little-endian)`

   v1 uses the same scheme, with MD5 where v2 uses SHA-256. The proof is checked, in constant time, before anything is written.
2. **Write and check.** The image goes into the inactive app slot, one 4 KB block at a time, letting the main loop run in between. Before anything switches, its SHA-256 and size must match the promise, and ESP-IDF must accept it as an app image for this chip.
3. **Trial boot.** The new image boots on trial: the sketch tells the core it will decide, rather than letting the core mark every image good at boot. The image marks itself good after 2 minutes in a row of health: the loop is running, and it's on home Wi-Fi if a network is saved. Someone at the cable who has seen it work can end the trial sooner, with [`api keep {}`](#the-console-for-programs). No other update is accepted during the trial.
4. **Roll back.**
   - *A crash or any reboot during the trial:* the core's bootloader has rollback enabled (`CONFIG_BOOTLOADER_APP_ROLLBACK_ENABLE`), so it goes back to the old slot.
   - *Never healthy within 10 minutes,* for example an image that breaks Wi-Fi: the image marks itself bad and restarts into the old slot.

   Because the bootloader does roll back, the fallback the first design had, the app counting three failed trial boots itself, isn't built.

**Replies:** 200 when the image is in (the board saves its room history and restarts within a few seconds), 400 without the three headers, 403 for no key or a wrong proof, 409 during a trial or without a fresh nonce, 413 for a size that doesn't fit, 422 for an image that doesn't match its promise or isn't an app, and 500 if flash fails. Each reply says why in plain words. A sender without the key gets its reply at once and the connection closes, without the board reading its body, so nobody on the network can hold the server. A sender that goes quiet for three receive timeouts in a row (about 15 s) is given up on, and so is one that keeps sending but slower than about 8 KB a second overall.

**The key:** v2 has its **own** update key, beside v1's in the per-user Clover folder, named `clover.v2.update-key`. The tooling creates it on first use, readable only by you, and never overwrites it or touches v1's. `tools/v2.py upload` stores it on the board over USB with the console's `key set`, so the key is never inside an image sent over Wi-Fi. On the board it lives in its own NVS namespace. It is never printed.

### Store

**Family records:**
- An append-only log in files of 64 KB, on littlefs. Nothing is ever changed in place: an edit or a removal adds a new version. Only [removed text](#erasing-removed-text) is ever taken out, by writing its files again. The last sound version of an entry is the entry.
- Every record carries a CRC-32. `saved` is only answered once the record is on flash. A power cut can lose only what was never answered.
- The whole log is mirrored in PSRAM with an index, so reads never wait for flash.
- **A failed mount never formats.** Only a partition that has never been written to is set up by itself. If the storage can't be read, Clover reports it on the console, in the API and in `hello`, and changes nothing by itself. `storage format` on the console is the only way to erase such storage. It tries to read the storage once more first, and erases nothing if that works. After the restart, a [sweep](#erasing-removed-text) erases the old blocks as well.
- **Missing entries are reported.** If a folder's newest state is damaged, littlefs goes back to an older one without saying so. So Clover also keeps the store's ID and the last confirmed version number in the `settings` partition, and compares them at every start:
  - newest entries gone: Clover goes on, never uses their numbers again, and says about how many are missing (`missing` in the health report). The family's phones may still hold them;
  - all the log's files gone: that counts as storage that can't be read, not as a new Clover.
- **A damaged link inside a file** would make every save fail, because littlefs reads them all to find free space. At start, Clover walks every file. It removes room history it can't read, and makes the log read-only if the log is what's damaged.
- A file from newer firmware, or one that can't be read, makes the log read-only. What did load can still be seen and downloaded.
- Records get about 1.4 MB, which grows once room history gives up its older months. As it fills, new entries are refused first, then edits. The last 28 KB is kept for removals. Each of them writes an entry too, so that space also runs out.
- [Kinds.h](../../firmware/Clover/src/store/Kinds.h) is the one table of what each kind of entry holds. Its numbers are what flash holds, so they are never used again for anything else.

**Settings:**
- Twelve settings and the timezone, listed in the [API](api.md#settings), in the `settings` partition.
- Every setting has a default from the build. Only what a parent changed is stored, so a new default reaches everyone who never touched it.
- The same partition holds the list of phones (only the SHA-256 of each token), the VOC state, the log's ID and last version number, whether removed text may still be on the chip, and the mark that a [reset](#reset) leaves.

**Phones:**
- The first phone needs a code: the setup page's, or the one from the console's `join` or the start-up message, which is new at each start. Until that phone has used its token, joining again with the code replaces it, in case the reply was lost. After that, a parent approves each phone's request, or creates a code for one helper.
- An empty or unreadable list never gives anyone access. A Clover with entries counts as claimed, and the last parent can't be removed.
- If a Clover without records has lost its phone, `join reset` on the console removes every phone, and a code works again.

**Room history:**
- One point each minute, kept for today and the two days before, by UTC, and one for each quarter of an hour, kept for 13 months, or 3 months once records need the space. A point is 8 bytes: CO₂, temperature, humidity, VOC, NOx and lux.
- Points wait in PSRAM and are saved each hour, and before a planned restart. A quarter that isn't over yet waits for the next save, so a power cut costs up to 75 minutes of graph, never a record.
- A missing reading is stored as missing, so the graph shows a gap and never a zero. Minutes measured before the time was known are filed once it is.

#### Erasing removed text

What phones see is in the [API](api.md#removed-text). The store task does this once after start-up, once more when the time can first be trusted, and then each day. Each turn does one small piece:

1. **Tidy up** what a power cut left behind.
2. **Give each entry that's due one more version** without its text. This is how phones that are up to date hear of it.
3. **Mark that a sweep is due,** in the `settings` partition. From here on, the next start finishes the job, even without the time.
4. **Write each file that still holds such text again,** newest first, as `<number>.new`. Every other record stays the same to the byte, with the same version number. Damaged bytes are left out. Read it back, compare, and rename it over the old one.
5. **Sweep:** erase every block that no file uses. littlefs only forgets old blocks, and the words would stay on the chip.

- **Saves come first.** No file stays open between turns. If a save needs the space a new file has taken, that file is dropped and written another time.
- **A request waits for one turn at most,** which writes about as much as a save. The store task rests between turns, never during one.
- **The newest file** is written again too, and goes on growing. If saves keep coming, it waits.
- **Speed,** by our sums: about 2 seconds for each file, and 40 seconds for a sweep of a nearly empty chip. It uses about 75 KB of PSRAM meanwhile.
- **What may stay on the chip:** damaged bytes in the log aren't recognised as text until their file is written again, and what a crash leaves in its own partition isn't touched. A log that is read-only isn't changed at all.

#### Packing

Unpacked, 40 entries a day would fill the records' space in a little over a year. Packed, they take a little under half: two years fit beside 13 months of room history, and about three once room history gives up its older months.

- **Files:** `<number>.z` holds a header of 16 bytes (`CLVZ`, format, unpacked size, and a CRC-32 of those) and one raw deflate stream. The records inside have their own CRCs. The chip's ROM has the code, miniz. Tests and the simulator have [their own](../../firmware/sim/Miniz.cpp), which reads and writes the same format.
- **How:** after removed text is dealt with, each full file that would save at least one block is packed in memory, unpacked again and compared. Then it's written as `.new`, read back and renamed, and only then is the `.log` removed. If both are there after a power cut, the `.log` counts and the `.z` goes.
- **Not during a trial.** Nothing is packed until the running firmware has passed its trial, because the firmware before may come back and must be able to read the log. Packed files are read, and removed text in them is erased, all the same.
- **Speed and memory:** by our sums about 5 seconds a file, most of it rest, and up to 240 KB of PSRAM. To erase text in a packed file takes 300 KB. The packing code in the chip's ROM takes 6.4 KB of stack, so the store task has 10 KB.
- **Damage costs more.** One bad byte in a packed file can take every record after it, up to 64 KB of them. Clover then goes on as with any damage, and never uses their numbers again.
- **Files with bad bytes** are never packed.
- **Memory sets two more limits.** A file takes 64 KB of PSRAM, however small it's packed, so there can be 64: that's 4 MB of the board's 8. The index takes 1.5 MB for 65,536 entries and can only double, so there can be no more. Flash is full before that: in our trials, after 45,000 entries with a note each (55 files), or 56,000 with none (36 files). A log that packs smaller still gets to one of the others first, and that's the same kind of full: `used` is whichever is furthest along, flash, files or index. So the app warns at 80 %, new entries stop first, and edits and removals go on for a while. Room history keeps its months then, because more flash wouldn't help.

#### Reset

What a parent sees is in the [API](api.md#reset). The order means a power cut leaves Clover untouched or finishes the job at the next start:

1. **The mark.** The web task writes `erasing <old ID> <new ID> <phone>` to the `settings` partition. That one small write decides it. If it fails, nothing has changed.
2. **At once, in memory,** the records are dropped and every other phone loses access. Only then does the phone get its answer.
3. **The slow part,** on the store task: it erases every block of the storage and crash partitions that isn't blank, one at a time. Then it makes a new file system and starts a new log under the ID chosen in step 1.
4. **The other phones** are removed from flash. The last phone number given out is stored first, so none is used twice.
5. **Done.** The same mark becomes `erased <old ID> <new ID> <phone>`, in one write. `hello` reads where the store came from here.

- **At start,** this mark is read before the log's own, which would take the missing files for damage. While it says `erasing`, whatever is in flash is erased, and Clover counts as claimed. Every step can be done again, and gives the same new ID.
- **Speed:** a block takes about 45 ms to erase, then the store task rests 50 ms. With 464 blocks of storage and 16 for crashes, that's about 46 s when all are full, and about 3.6 minutes at the 400 ms a slow chip may take.
- **The main loop** runs in every rest. The LEDs hold their colour while a block is erased, and no LED frame or sensor message is cut. A moving scene goes in coarser steps until it's done.
- **If flash fails,** it tries again each minute, and Clover keeps answering `erasing` until it works.
- **A planned restart** doesn't wait for it, and writes no old room history. The rest is erased after it.
- The room is measured all the while, and those readings are kept.

### Web server

The [API](api.md) and the app's page. `tools/v2.py` puts the [app](../../app/README.md) in, and builds it first if it has changed, which takes Node 24. The repo itself has a stub in its place, a page that only says Clover is running, from [firmware/app-stub](../../firmware/app-stub/). `--stub` builds with that one, and needs no Node. The [setup page](#setup-hotspot) is always beside either. After changing the stub or the setup page, run `tools/v2.py bundle`. `--app-dir` puts in another folder of files for one build.

- Up to 10 connections, 4 of them event streams. When all are taken, the next phone waits a moment, and Clover closes the one that has been idle for longest. It never closes one with a request waiting in it: ESP-IDF's own way does, and when two phones opened the app at once, one of them could go without a file. The page checks this too, and loads again if one of its files is missing.
- One request is handled at a time, and each has [a deadline](api.md#rules-for-every-request), so no phone can hold the server.
- Buffers live in PSRAM. Replies are sent whole.
- **Phones keep the app for a year:** each file with a hash in its name, and the page too, because it [looks for a newer one itself](app.md#sync-and-offline). So the app opens at once, and also where Clover isn't. A phone that kept an old page but lost its script gets a short script that fetches the current page. The stub and the setup page are never kept.

### Console

A plain-text console runs over the XIAO's USB port. Whoever can plug Clover into a computer could erase it anyway, or read all of its flash, which isn't encrypted, so the console needs no password. A program that has the port open and stops reading, such as a terminal after Ctrl-S, holds the main loop for 0.4 s at most. Output after that is dropped until the program reads again.

| Command | Does |
| --- | --- |
| `status` | Health summary: the same facts the status colours condense |
| `i2c scan` | Lists the addresses that answer |
| `sensors` | Latest readings, with their quality flags |
| `lights` | What each plate shows, the estimated current, and the cap and night limit in force |
| `lights test` / `lights off` / `lights night` | Light checks and the night light |
| `lights colour <r> <g> <b> <w>` / `lights breathe <r> <g> <b> <w>` / `lights set <plate> <r> <g> <b> <w>` | A steady colour, slow breathing, or one plate, each channel 0–255 |
| `power` | Supply voltage and its lowest, LED cap, what the flowers draw, and the last reset |
| `button` | Whether the service button is down, and for how long |
| `wifi` | State, network, signal, band, channel and address; the hotspot and its time left; the local name |
| `wifi set <ssid> <password>` / `wifi forget` / `wifi scan` | Tries a network and saves it once it has joined, forgets it, or lists networks in range. Quote a name or password with spaces; a quoted password keeps them all. |
| `time` | Current time and its source, local time, the zone, quiet hours, and how far the DS3231 is off |
| `time set 2026-12-17T18:27:26Z` | Sets the time in UTC, as a phone would |
| `hotspot` | Starts the setup hotspot, without the rights a held button gives, and shows its password |
| `key` / `key set <hex>` | Says whether an update key is set; stores one (64 hex digits). `tools/v2.py upload` does this over USB. |
| `update` | The running app slot, its trial, and whether updates over Wi-Fi are ready |
| `join` | The setup code for the first phone. `join reset` removes every phone, but keeps which numbers were used, and only works while nothing has been logged. |
| `storage` / `storage format` | How full the storage is, and anything unreadable in it. `format` erases it, and only works if it can't be read. |
| `api <route> [<json>]` | [For programs](#the-console-for-programs), such as the install page: one line of JSON |
| `reboot` | Restarts the board |

#### The console for programs

`api` gives a program at the other end of the cable the answers of [the API](api.md), so it never has to guess from sentences. A line with JSON is a POST, one without is a GET:

```
api wifi
{"api":"wifi","reply":{"network":null,"try":null,"hotspot":{"held":false,"left":null}},"status":200}
api wifi {"ssid":"Attic","password":"attic-password"}
{"api":"wifi","reply":{"network":null,"try":{"ssid":"Attic","result":"joining"},"hotspot":{"held":false,"left":null}},"status":200}
```

Each answer is one line that starts with `{"api":`, with the route it was asked for, what the route answers, and the HTTP status that would come with it. Other lines may come in between. A line holds up to 511 bytes.

| Route | Does |
| --- | --- |
| `hello`, `wifi`, `wifi/networks`, `lights/cue`, `restart` | As over Wi-Fi: see [API](api.md). Ask `wifi` again to learn how a try went. |
| `code` | The setup code for the first phone, and a link that has it: `{"code":"…","link":"http://clover.local/#join=…"}`. `409 joined` once a phone has. |
| `device` | What this board goes by from its next start, in the form of [`device.example.json`](#this-boards-settings-file), the hotspot's password included. `lightsKnown` is false until somebody has said which lights it has, or that it has none. `restart` is true while something waits for a restart. |
| `device {…}` | Tells the board any part of that. All of what's sent is stored, or none of it. |
| `keep {}` | Ends the [trial](#updates) of a new firmware. Until then, a restart brings back the one before. |

None of these routes needs a token, because whoever has the cable could also erase the board. None returns anything the family has logged, and none waits for the records or the files, because the main loop answers them.

### Health

The health report collects:

- why the board last started, such as after a crash;
- uptime, free heap and PSRAM, and the slowest loop;
- each part's state and error count;
- Wi-Fi signal and address, and on the console its band and channel;
- supply voltage and the LED cap in force;
- the state of the records, and how full their space is.

The console, the status colours and [`GET health`](api.md#reading) read it.

## How the web layer reaches the core

The web layer never touches hardware, and never calls a module that belongs to the main loop.

| Through | Goes |
| --- | --- |
| `StateStore` | Readings, and a report of the time, power, Wi-Fi, lights and health, which the loop refreshes. Copied under a short lock. |
| `Settings` | Settings, checked against their limits. The loop applies them when their version changes. |
| `Scenes` | What the flowers should show, and what they really come to under the limits |
| `StoreTask::feeding` | Which side a running feed is on, for the glow |
| `Api::takeClock` | A phone's time. The loop collects it. |
| `Api::takeRestart` | A parent's request to restart. The loop saves everything first. |
| `WifiBox` | A new network to try and a request to scan, one way. What the network is doing and the last scan, the other. Never a password. |
| `Fittings` | This board's name, for links and the check of `Host`. It doesn't change while Clover runs. |
| `CareLog`, `RoomHistory` | Records and history. The loop only reads their counters. |
| `Updates` | The update route |

## This board's settings file

`device.local.json` is optional, and only for the parts that a board has. Names, the color and everything else about the family are [set in the app](README.md#where-do-i-set-it), so all builds are the same program. The file sets:

| Setting | Default | Limits |
| --- | --- | --- |
| `lights.plates` | `[1, 6, 1, 6]`: two flowers, each a centre LED and a ring of six | Up to 4 plates, 14 LEDs in all, or `[]` for a Clover without lights |
| `lights.byteOrder` | `"GRBW"` | Any order of RGBW, or of RGB for a strip without white |
| `lights.milliampsPerChannel` | 18 | 10–60, measured on the bench |
| `lights.capMilliamps` | 150 | 20–150: the fuse holds 0.25 A in a cool room and less in a warm case |
| `lights.nightLimitPercent` | 7 | 1–7 % of the cap |
| `room.darkLux` / `room.lightLux` | 5 / 15 | Above 0, up to 1000. Dark must be below light. |
| `room.temperatureOffsetC` | 0 | −10 to 10 °C, added to what the sensor reads, and at once to the last reading. The humidity goes along. In the app it's in *Settings for room and lights*. |
| `time.timezone` | `"UTC0"` | A POSIX timezone of up to 60 characters, such as `"CST6CDT,M3.2.0,M11.1.0"` |
| `time.quietHours` | `"19:00-07:00"` | Local `HH:MM-HH:MM`; the same start and end means none |
| `network.hostname` | `"clover"` | The local name, as `clover.local`: 1–31 lowercase letters, digits and inner hyphens |
| `network.hotspotName` | `"Clover setup"` | 1–32 characters |
| `network.hotspotPassword` | A random one | 8–63 characters. The example's `clover-setup` is public, so it counts as not choosing one. |

Anything left out takes the default from `device.example.json`.

`tools/v2.py` checks every value and turns the file into `src/Device.h`. The committed `Device.h` comes from `device.example.json`, and `python3 tools/v2.py device` regenerates it; `test` fails if it's out of date. A build uses `device.local.json` in this folder, which git ignores, or the file that `--device` names. Every build works on a copy of the sketch in `build/v2/`, with that device's header, so the checkout stays clean.

**The hotspot's password and card:** without a password in `device.local.json`, the first build makes a random one and keeps it in `build/hotspot-password`, which git ignores. Later builds use it again. Each build also writes `build/hotspot-card.html`: a card to print with the hotspot's name and password, a QR code to join it and one to open the setup page. If you delete `build/`, the next build has a new password and a new card. The committed `Device.h` still has the public one, so build with `tools/v2.py`, not the Arduino IDE. Only your own user can open the password, the card and the folders that builds go in, `build/v2` and `build/v2-bench`, since each holds the password.

## One image for every Clover

The [install page](../../site/install/) puts the same image on every board: `python3 tools/v2.py build --public`. It's built from the example, but it has no lights and no password for the hotspot. Each board is told its own over USB, and keeps them. So the file's values are defaults:

| Told over USB | Kept in | In force |
| --- | --- | --- |
| Plates, byte order, mA per channel, cap, local name, the hotspot's name and password | One value beside the saved network, so a power cut leaves the old ones or the new ones, never a mix | After a restart |
| Time zone, quiet hours, dark and light, temperature offset, night limit | The settings a parent changes in the app | At once |

- **Which counts:** what the board was told, then `device.local.json`, then the example. An update of either kind leaves it alone, and so does a reset. `api device {"lights":null}` forgets the lights it was told.
- **Checks:** every value has to be within the limits above before it's stored, and again when it's read at the start. For one that isn't, the build's value is used, and the console says so. Over USB, `milliampsPerChannel` can't be under 10, because the cap is worked out from it. [The ceiling](#lights) always holds.
- **Lights** start dark, and a Clover that was never told of any has none. The app then shows it as one built without. It can be told later.
- **The hotspot's password:** a board whose image has none makes a random one at its first start and keeps it. The console shows it then, and `hotspot` shows it again. A password in `device.local.json` counts before it. `python3 tools/v2.py card --usb` asks the board and makes its card, and the install page prints the same.
- **Who built it** isn't in it: `--public` leaves out the folders that asserts would name.

### The install page

[site/install/](../../site/install/) installs Clover on a board from Chrome or Edge, over a USB cable and without other software. It finds the board, writes the image, asks which lights it has and tests them, joins the Wi-Fi, and shows the code for the first phone. It speaks to the chip's own loader through Espressif's esptool-js, and to Clover through [the console](#the-console-for-programs). It keeps nothing in the browser: when someone comes back later, it asks the board which steps are done. It loads nothing from other sites, and sends nothing to them.

**It checks the board before it writes.** It asks Clover first, and the loader only if nothing answers. Then it reads the chip, the flash size and the partition table:

| On the board | It offers | What's written |
| --- | --- | --- |
| Another chip, or less than 8 MB | Nothing | Nothing |
| Nothing of Clover's: the same partition table with the records' places never written, or another table without littlefs where the records go | *Install* | Everything |
| An older Clover | *Update* or *Erase and reinstall* | The app into the slot that isn't running, then the switch to that slot |
| Something of Clover's, but no answer | The same | The bootloader and the partition table as well |
| A newer Clover, or one with the page's own version | To continue the setup | Nothing |
| Clover, but it can't read its records | *Continue without erasing* or *Erase and reinstall* | Nothing until then |
| Clover with its records in other places | *Erase and reinstall*, after a backup in the app | Nothing until then |

- **An update** never touches the records, the settings or the running version, and it starts [on trial](#updates), like one over Wi-Fi. If the cable comes out, the old version stays. The page ends the trial once the new one has read its records and answered. If it doesn't, the bootloader brings the old one back, and the page says so.
- **Erase and reinstall** erases the records first, so none are left if the cable comes out halfway.
- **Before and after:** each part of the image is checked against its SHA-256 before anything is written, and each piece in the flash against its MD5.
- **What a build with its own settings file had built in,** such as its lights, is told to the new version, which is the one for everyone.

`site/build.ts` makes the folder from `build/v2-public`, and refuses an image that has lights or a password in it. The [Site workflow](../../.github/workflows/site.yml) builds it all. It starts by hand and publishes nothing. The tests drive the page in a browser, with [a stand-in for the board](../../site/test/desk.ts): the real esptool-js speaks to a pretend loader with real flash rules, and what it wrote starts the simulated Clover. The folder opens with [a front page](../../site/door/), where anyone can try the real app with sample data, and which links to this one.

## Code layout

```
firmware/Clover/
  Clover.ino            startup, the console's commands and the main loop
  partitions.csv
  build_opt.h           how littlefs is compiled
  src/core/             state store, events, health, calendar, flash gate
  src/power/  src/lights/  src/bus/  src/sensors/
  src/time/   src/net/     src/status/  src/update/
  src/store/            records and their daily work, packing, settings, the board's own values, room history, VOC state
  src/web/              server, API, phones, JSON, the bundled app
  src/console/  src/third_party/gas_index/  src/third_party/littlefs/
firmware/app-stub/      the page served by firmware built without the app
firmware/setup-page/    the setup hotspot's page
firmware/BenchTest/     the bench test, a sketch of its own that can light every LED fully
firmware/sim/           the simulated board
tests/v2/               host tests, simulator scenarios and web server tests
site/door/              the front page, with the app to try
site/install/           the install page, and site/build.ts makes the folder with both
site/test/              their tests, and the pretend board
```

## Build and test

`tools/v2.py` uses only Python's standard library and works on Windows, macOS and Linux. The app inside the firmware needs Node 24, and `tools/v2.py` runs that itself. Only `upload` and `bench` write to a board.

```
python3 tools/v2.py setup     # install the pinned ESP32 core (once)
python3 tools/v2.py test      # host tests and simulator scenarios; no board needed
python3 tools/v2.py sim       # run the firmware on this computer, with a simulated board
python3 tools/v2.py build     # compile with the app in it, and check that it fits (--device names a settings file, --stub without the app)
python3 tools/v2.py build --public   # the one image for every Clover, in build/v2-public
python3 tools/v2.py device    # regenerate src/Device.h from device.example.json
python3 tools/v2.py bundle    # regenerate src/web/Bundle.cpp from firmware/app-stub and firmware/setup-page
python3 tools/v2.py card      # make the setup hotspot's card, as each build does (--usb asks the board)
python3 tools/v2.py upload    # build, flash over the XIAO's USB port, and store the update key
python3 tools/v2.py upload --erase   # the same, erasing the whole board first
python3 tools/v2.py upload --wifi [--address http://clover.local]   # build and send over Wi-Fi
python3 tools/v2.py monitor   # open the console
python3 tools/v2.py bench     # flash the bench test instead, for the checks in the wiring guide (--build-only compiles it)
```

The install page and the front page need Node 24 and `npm ci` in `app/`, whose tools they share:

```
node site/build.ts            # the folder for GitHub Pages, in build/site, around the image from build --public
node site/test/run.ts         # their tests in Chromium, and the front page's in WebKit too; no board needed
```

## Simulator

The simulator compiles the **real** sketch and every module for the computer. Only the Arduino and ESP-IDF calls underneath are swapped, for a simulated XIAO in [firmware/sim](../../firmware/sim/):

- simulated pins and supply voltage;
- the service button;
- the reset reasons;
- the watchdog.

**Time:** simulated time moves one millisecond per pass of the loop. In an interactive session, it keeps pace with the wall clock.

**Web server:** `sim --web 8080` serves the real API and page at `http://localhost:8080`, to this computer only.

| Option | Does |
| --- | --- |
| `--web PORT` | Serves on that port |
| `--hotspot PORT` | With `--web`: serves the setup hotspot's side on that port while it's on. Type `hotspot`, or `!press 10.5` to hold the button, then open `http://localhost:PORT/setup`. |
| `--lan` | Lets the rest of your network in too, to try a real phone |
| `--flash FILE` | Keeps the board's flash in a file for next time. Without it, each run is a new board. |
| `--app-dir DIR` | Serves that folder instead of `app/dist`. It's compiled in at the start, so restart to see a change. |
| `--stub` | Serves a page that only says Clover is running, which needs no Node |
| `--public` | Runs [the image for every Clover](#one-image-for-every-clover), which has no lights until it's told |
| `--build FOLDER` | Only compiles the simulator into that folder, for tests that start it themselves |

**Commands:** type console commands exactly as on the device. Commands starting with `!` change the simulated hardware:

| Command | Does |
| --- | --- |
| `!supply 4.5`, `!supply unmeasured` | Sets the charger's voltage at the 5V pin, or disconnects the divider that measures it |
| `!press 0.3`, `!down`, `!up` | Work the service button |
| `!wait 3600` | Jumps an hour ahead in a fraction of a second |
| `!reset brownout` | Reboots as if after a brownout. Also `power`, `crash` and `watchdog`. |
| `!unplug pod`, `!plug pod` | Unplugs or replugs a part: `pod` (both pod boards), `co2`, `voc`, `light` or `clock` |
| `!coincell dead` | Kills the clock's coin cell, so the next power cut stops its oscillator. `good` fits a new one. |
| `!jam`, `!jam stuck`, `!unjam` | A part holds SDA low: until clocked free, or for good until `!unjam` |
| `!pressure refused`, `!pressure taken` | The CO₂ sensor refuses the air pressure, or takes it again |
| `!ntp`, `!ntp 2026-01-01T19:00:00Z` | Delivers internet time, once the firmware has started SNTP. With a time, the world's time jumps to it first. |
| `!clockdrift 30` | Puts the DS3231 that many seconds ahead, or behind if negative |
| `!network Cottage cottage-pass -60 2.4` | Puts a Wi-Fi network in range, with its password (`-` for none), signal and band. Quote a name or password with spaces. |
| `!router down`, `!router up` | Every network goes out of range, or comes back |
| `!rssi -80` | Sets every network's signal strength |
| `!wipe` | Erases the flash, as on a new board |
| `!upload good`, `!upload crash`, `!upload nowifi`, `!upload corrupt` | Sends an image over Wi-Fi as `tools/v2.py upload --wifi` does, signed with the stored key. Add `wrongkey` or `badsha` to break the proof or the promise, or `stall` for a sender that goes quiet partway through. A *crash* image crashes 5 s after boot; a *nowifi* one never joins Wi-Fi; a *corrupt* one fails ESP-IDF's image check. |
| `!expect upload 200` | Stops unless the last upload got that reply |
| `!http GET /api/v2/now`, `!http POST /api/v2/join {"code":"$CODE"}` | Asks the API as a phone would, and keeps its cookie. `$CODE` becomes the setup code, or the last code a parent made. `$REQUEST` and `$SECRET` come from the last request to join. `$LONG` is the longest text a letter may have. `!http forget` drops the cookie. |
| `!http as ash` | Is another phone from here on, with a cookie of its own |
| `!expect status 200`, `!expect body <text>`, `!expect nobody <text>` | Stops unless the last `!http` got that status, or its reply holds the text, or doesn't |
| `!room co2 1200` | Sets what the sensors sense: `co2` (ppm), `temperature` (°C), `humidity` (%), `lux`, and `voc` and `nox` as the SGP41's raw signals (VOC is about 30 000 in clean air, and lower means more VOC) |
| `!expect light green`, `!expect light one red`, `!expect said <text>` | Stops a scenario with an error when the status on the flowers or the console output doesn't match |
| `!expect pressure 83524`, `!expect pressure none` | Stops unless that's the air pressure the CO₂ sensor was last told, in Pa |
| `!expect flower 1 255 0 0 0`, `!expect flowers off` | Stops unless a plate's LEDs show those PWM steps, or every LED is dark |
| `!expect current below 150`, `!expect peak below 150` | Stops unless the strip draws less than that now, or drew less at its most since the last peak check. `above` works for `current` too. |
| `!expect step below 30` | Stops if the strip's current rose by that much from one frame to the next since the last step check: a flash, not a fade |

`!help` lists them all, with a few that mostly tests need: `!cut`, `!garble`, `!lookup`, `!packet`, `!http at hotspot` and `!expect head`.

**Sensor parts:** each simulated part answers as its datasheet says. The Sensirion parts check the CRC on every argument, send a CRC with every word, and NACK while busy, so a driver that reads too soon fails as it would on the bench. The STCC4 refuses its product ID while measuring, reports 390 ppm for its first 20 s, and keeps the air pressure it was told until its power goes. That pressure doesn't change its simulated CO₂. The VEML7700 counts depend on its gain and integration time, and the DS3231 keeps BCD time and its oscillator-stop flag.

**Wi-Fi:** the simulated world starts as a board that's already set up: a network called Home, with its password saved in the simulated flash, is in range at −55 dBm on 5 GHz. Joining takes 2 s and only succeeds with the right password for a network in range while the router is up. The simulated flash keeps what the firmware saves through restarts, as NVS does.

**Updates:** two simulated app slots and a bootloader with rollback, as ESP-IDF has. An update restarts the simulation into the new slot on trial; a reboot during the trial rolls back.

**LED strip:** the simulated strip decodes each RMT frame bit by bit and checks every bit's timing against the SK6812 and WS2812B datasheets. It's two RGBW Jewels whatever the firmware was told, and its current comes from its own model of 18 mA per channel at full. A malformed frame stops the simulation. The LEDs go dark in a power cut, and keep their last frame through a restart of the board alone.

**Watching:** the simulator prints what the flowers show each time they settle, and warns if the LED data line ever goes high.

**Restarts:** when the firmware restarts, the simulator exits, and `tools/v2.py` boots it again with the right reset reason and the same hardware: the supply, the room, which parts are plugged in, the clock and its coin cell, a jammed bus, whether the STCC4 is still measuring, what the LEDs show, the Wi-Fi networks in range, and the flash. A power cut or a brownout restarts the parts too. A restart of the board alone doesn't.

**Scenarios:** scripts in [tests/v2/sim](../../tests/v2/sim/) are run by `tools/v2.py test`.

**What it can't tell you:** real timing, real electrical behaviour, or whether a real part answers as its datasheet says. Those still need the bench.

## Tests

- **Host tests** (C++17, mocked hardware) cover the logic that has no hardware in it:
  - the current cap and gamma, including thousands of random frames that never pass their budget;
  - fades, night limits, scenes, timers, cues and the feeding glow;
  - supply-sense scaling;
  - button timing and status priority;
  - choosing a time source, POSIX timezones against known 2026 transitions, and quiet hours;
  - the network's decisions: joining, back-off, amber, the hotspot's window, each way a try can fail, odd names, name lookups, which addresses the hotspot uses, and which packets it lets in;
  - Sensirion CRC and framing, and each sensor's conversions and date decoding;
  - part state changes, the light sensor's ranging, and dark and light decisions;
  - SHA-256 and HMAC against the FIPS 180-2 and RFC 4231 vectors, the update proof against a vector `tools/v2.py` checks too, every refusal of the update engine, and the trial boot;
  - the record log on a simulated flash chip: the power cut at every flash operation of a save and of a first start, writes that fail, a bit damaged in every byte of the folders' blocks, damaged and unreadable files, a newer format, and a full store;
  - erasing removed text and packing: the power cut at every flash operation, and again in the next start; flash that fails; saves and a reset between any two pieces; a chip that's nearly full; a log that runs out of files or of its index before flash; damaged and newer packed files; and the raw chip searched for the words. All else is compared entry by entry;
  - two years at 40 entries a day with packing on, beside room history, with entries removed all along;
  - every answer to [`POST log`](api.md#post-log) and [`GET say`](api.md#get-say), word for word, in both units and both clocks;
  - every rule of the API: joining, repeats, conflicts, running entries, limits, paging and settings;
  - what a board is told over USB: every limit, damaged values in flash, and the power cut at every write;
  - a backup of every kind of entry restored to a blank board, stopped after every batch and at flash operations within one, then repeated; and thousands of damaged backup lines;
  - a reset of a full log: the power cut at every flash operation, settings writes too, and again while finishing after it; flash that fails; and the chip searched for an old note;
  - room history's gaps and late time, and when a saved VOC state may be used.
- **Web server tests** ([web_test.py](../../tests/v2/web_test.py)) drive the simulator over real sockets: other sites' pages, wrong names, tokens and sizes, a slow sender, four event streams with a refused fifth, and the setup hotspot: sign-in checks, each failure, the code and its handover, and a restart.
- **Cable tests** ([cable_test.py](../../tests/v2/cable_test.py)) take a board with the image for every Clover from its first start to home Wi-Fi over the console, as the install page does, and cut its power while it stores what it's told.
- **Simulator scenarios** run the whole firmware against simulated parts that speak their I²C protocols: unplugging parts, a dead coin cell, a jammed bus, the room changing, and a family's records through restarts.
- **Bench checks:** each milestone ends with console commands on the real board.
- **CI:** the public repo's Checks workflow runs `tools/v2.py test` and `tools/v2.py build` on Windows, macOS and Linux. The Mac has an Intel chip, because GitHub often has no Apple silicon Mac free. A run started by hand uses Apple silicon.

## Milestones

| # | Milestone | Bench check |
| ---: | --- | --- |
| 1 | Skeleton: loop, console, health, status, button, supply sense, watchdog. **Built and simulated; bench check pending hardware.** | Button and colours work; `power` reads the supply; a terminal that's stopped with Ctrl-S for 5 minutes doesn't restart the board |
| 2 | Sensor bus and all four drivers. **Built and simulated; bench check pending hardware.** | `i2c scan`, `sensors`; unplugging the pod doesn't disturb the rest; briefly shorting SDA to ground is recovered |
| 3 | Lights: pipeline, cap, fades, test scene. **Built and simulated; bench check pending hardware.** | `lights test`; the measured current stays under the cap |
| 4 | Time: NTP, DS3231, timezone, quiet hours. **Built and simulated; bench check pending hardware.** SNTP starts with Wi-Fi in milestone 5. | `time` after a power cut, with and without the coin cell |
| 5 | Network: join, reconnect, hotspot, mDNS. **Built and simulated; bench check pending hardware.** | A 10-second hold starts the hotspot; the board survives router restarts |
| 6 | Updates: engine, proof, trial boot, rollback. **Built and simulated; bench check pending hardware.** | A good image commits; a deliberately bad image rolls back |
| 7 | Records and web: the record log, settings, room history, VOC state, the API and its server, and restoring a backup. **Built and simulated; bench check pending hardware.** | An entry survives pulling the plug; history and VOC learning survive a reboot; four phones stay live |

## Open questions

- **Rollback:** settled: the core's C5 bootloader has app rollback enabled, so the firmware relies on it.
- **Update details to check on the bench (milestone 6):**
  - *Key over USB:* that `tools/v2.py upload` can store the key by piping `key set` into `arduino-cli monitor` on each platform. This is the least certain piece; if it fails, `tools/v2.py monitor` and typing `key set` by hand does the same.
  - *Trial and rollback:* that the sketch's `verifyRollbackLater()` keeps the core from marking a new image good at boot, that a crash during the trial rolls back, and that a good image is kept after 2 minutes.
  - *Bad images:* that `esp_ota_end` refuses an image for another chip, or a truncated one.
  - *Speed:* how long a 1.9 MB upload takes over Wi-Fi, and that the main loop and lights carry on meanwhile.
- **Sensor details to check on the bench (milestone 2):**
  - *STCC4, latest reading:* the datasheet says the buffer empties on reading, but not whether a read every 10 s gets the newest of the ten samples or the oldest. The firmware assumes the newest.
  - *STCC4 without its SHT41:* the datasheet doesn't say what temperature and humidity it reports then. The firmware treats anything outside −10 to 60 °C or −2 to 102 % as missing.
  - *STCC4 status word:* only the testing-mode bit is documented. The firmware reads the word but doesn't act on it.
  - *STCC4 bypass:* the datasheet ties the fixed 390 ppm to the first 20 s of continuous mode during initial operation. The firmware marks the first 21.5 s after every start as warming up, to be safe.
  - *STCC4 air pressure:* that it takes `0xE016` while measuring, with no new errors on the health page, and how far CO₂ moves in the same air when the altitude goes from 0 to 1,600 m. The datasheet doesn't say how much.
  - *SGP41 timings:* 50 ms for conditioning and measuring, and 10 s of conditioning, come from Sensirion's driver and datasheet. Check that reads 52 ms after the command succeed.
  - *VEML7700 scale:* the current datasheet (rev. 1.8) gives 0.0042 lx per count at gain 2 and 800 ms. Older revisions, and Adafruit's library, use 0.0036. Compare with a lux meter or a phone at about 5 and 15 lx, the thresholds that matter.
  - *VEML7700 correction:* Vishay's polynomial is applied above 1000 lx at gains 1/8 and 1/4, per their application note. Adafruit applies it to any reading at those gains.
  - *VEML7700 ID:* the high byte should be `0xC4` for address 0x10. The firmware only checks the low byte, `0x81`.
  - *Stuck SDA:* the simulator assumes Wire reports a timeout while SDA is held low. Check what the C5 core really returns, that `digitalRead` sees SDA correctly while Wire owns the pin (the core warns it may not), and that the recovery frees a part held mid-byte.
- **Light details to check on the bench (milestone 3):**
  - *LED current:* the real mA per channel for the chosen strip, from `lights test`'s full step and single channels. It goes into `device.local.json`.
  - *Timing:* the bit timings on a scope, and that the RMT refills its memory cleanly for up to 448 symbols (14 LEDs). It uses two of the C5's 48-word blocks, the most its transmit channels can share.
  - *Night light:* whether a low warm white (4 PWM steps on all 14 LEDs, about 4 mA) suits a sleeping room, whether its fade looks smooth over so few steps, and whether 7 % of the cap is the right night limit.
  - *Status colours:* that amber and purple look different from red and blue through the petals, at 10 mA in the dark.
  - *Boot button:* that GPIO28 reads as an ordinary input once the board has started.
- **Time details to check on the bench (milestone 4):**
  - *DS3231 write:* that writing the seconds register restarts the second, so a write at the start of a second keeps the DS3231 in step, and that writing 0 to the status register clears the oscillator-stop flag.
  - *Coin cell:* `time` after a power cut with the cell, and without it, which should show the time lost and the status purple.
  - *SNTP:* that the sync callback arrives once Wi-Fi is up (milestone 5), with the C library's own clock left unused.
- **Hotspot password:** settled: each build has [its own](#this-boards-settings-file), and each board with the public image makes one.
- **Network details to check on the bench (milestone 5):**
  - *Band:* that `setBandMode(WIFI_BAND_MODE_AUTO)` lets the C5 pick 5 GHz, and how the bundled antenna does on each band.
  - *Router restarts:* that the board rejoins without a reboot, and how long the core takes to report a lost link.
  - *Local name:* that `clover.local` answers on home Wi-Fi and on the hotspot.
  - *Scanning:* how long a scan takes, and that phones stay on the hotspot and live streams stay open meanwhile.
  - *Hotspot beside home Wi-Fi:* that a phone comes back by itself after the channel changes, also to 5 GHz, and what happens on a radar channel.
  - *Reason codes:* that a wrong password and a missing network are told apart, with WPA2 and WPA3 routers.
  - *Sign-in window:* that it opens on iPhone, Android and Windows, and stays open through the join.
  - *Phones kept out of the home network:* with a computer on the hotspot, and home Wi-Fi joined, add a route to the home network by way of Clover, such as `sudo route add -net 192.168.1.0/24 192.168.71.1` on a Mac. Watch with `tcpdump` on a computer at home: a `ping` or a UDP packet to it must never arrive. A program with this check left out should let it through, or the test shows nothing. Check too that phones still get an address, that the setup page opens, and that `clover.local` answers there. Repeat after the hotspot has closed and opened again, and after a channel or band change.
  - *Hotspot's address:* that phones get 192.168.71.x and the setup page opens. Then set the home router to 192.168.71.x: the hotspot should move to 10.71.71.1, the phone should come back by itself and see the result, and `clover.local` should work at home meanwhile. A phone at home should get nothing by sending to the hotspot's address.
- **Records and web details to check on the bench (milestone 7):**
  - *Power cuts:* pull the plug many times while saving. The tests cut a simulated chip between and within operations, but a real chip can also leave a half-erased block.
  - *Erase pauses:* how long a save really stops the loop, and that the flowers don't flicker.
  - *Reset:* how long it takes on a full store, how a moving scene looks meanwhile, and whether 50 ms between blocks is enough for the network.
  - *Removed text and packing:* how long each takes, how long a request waits meanwhile, whether the flowers move smoothly, and whether 1 KB packed in one piece takes about 3 ms, as assumed. Check too that a file packed on the board is read by the tests' own code, and the other way round.
  - *Slow phones:* the deadline while headers arrive. The simulator only covers bodies.
  - *Streams:* that four phones stay live through sleep, weak signal and a router restart.
  - *Memory:* free heap with ten connections open, and the web server's and store task's spare stack, once a file has been packed.
