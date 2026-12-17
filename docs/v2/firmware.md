[Clover](../../README.md) / [v2 design](README.md) / Firmware

# v2 core firmware

The core firmware is everything on the device except the web server and the app. It covers:

- reading the sensors;
- driving the lights;
- keeping time;
- staying on Wi-Fi;
- taking updates;
- running the service light and button;
- storing settings and sensor history.

It exposes all of this to the web layer (stage 4) through a small set of interfaces. A USB serial console exposes the same things, so the core can be built and bench-tested before any web code exists.

This page is the design. Code follows it, milestone by milestone.

## Platform

| Choice | Value | Why |
| --- | --- | --- |
| Framework | Arduino-ESP32 **3.3.x** (3.3.5 or later), on ESP-IDF 5.5 | Supports the XIAO ESP32-C5. Builds with `arduino-cli` on Windows, macOS and Linux, and ESP-IDF calls are available where Arduino falls short. The exact version is pinned in the tooling. |
| Board | `esp32:esp32:XIAO_ESP32C5`, with PSRAM on and USB CDC on boot | |
| Language | C++17 | |
| Libraries | **None from outside.** Small drivers are written for each part. | Fewer moving parts, and no library breaks the build. |
| Vendored code | Sensirion's Gas Index Algorithm (BSD-3-Clause) | Turns the SGP41's raw signals into the 1–500 VOC and NOx indexes. Copied into the source tree, with its notice. |
| Tooling | `tools/clover.py`, standard-library Python only | Same as v1. |

**Flash layout (8 MB):**

| Partition | Size |
| --- | --- |
| Settings (NVS) | 20 KB |
| OTA state | 8 KB |
| Two app slots | 3 MB each |
| Crash dump | 64 KB |
| LittleFS data | about 1.8 MB |

## Rules

These hold for every module.

1. **Never block.**
   - Every I²C transaction times out within 20 ms.
   - The main loop never waits longer than 1 ms.
   - Anything slower is a state machine that comes back later.
2. **Missing is normal.**
   - Every part is in one of four states: *absent*, *starting*, *ok* or *faulty*.
   - Parts are probed at boot, and re-probed every 30 s until they're ok.
   - Three errors in a row mark a part faulty, and it's probed again later.
   - No part's failure ever resets the board.
3. **Lights start dark.**
   - The flowers stay off at boot, after a crash, while the LED supply is dead, and whenever settings can't be read.
   - They only light once settings have loaded.
4. **The current cap comes last.** The cap is the final step before the LEDs. Nothing upstream can get past it.
5. **No flashing.**
   - The flowers never blink or strobe.
   - Every change fades over at least 300 ms.
   - Slow breathing effects take 4 s or longer per cycle.
6. **Watchdog.**
   - The core's 5 s task watchdog guards the main loop. A hang reboots the board.
   - The crash cause is kept for the health report.
7. **Bounded memory.**
   - Drivers allocate nothing after startup.
   - Buffers are fixed in size, and history lives in PSRAM.

## Architecture

One main loop runs a simple scheduler. Each module has `begin()` and `tick(now)`, and every tick returns quickly. Wi-Fi, the LED timing hardware (RMT) and the USB driver run on their own ESP-IDF tasks. The console reads whatever has arrived on each pass of the loop.

```
 ┌───────────── main loop (cooperative, ~1 kHz) ─────────────┐
 │ Power  Bus→Sensors  Lights  Time  Network  Status  Store  │
 └──────────┬───────────────────────────────────▲────────────┘
            ▼                                   │
     State store: latest readings, health,   Event queue: button,
     settings (snapshot copies for readers)  time synced, power weak…
            ▲                                   ▲
            │                                   │
      Console (USB)                     Web layer (stage 4)
```

- **State store:** holds the latest value of everything. Each reading carries its time and a quality flag. Readers take a snapshot copy under a short lock, so the web server's task never sees a value half-written.
- **Event queue:** carries one-off happenings between modules, such as "button held 10 s", "time synced" or "power weak".

## Modules

### Power

The firmware reads the supply on A0 ten times a second and averages it:

`supply mV = reading mV × 147 ÷ 47`

| Supply | Meaning | Action |
| --- | --- | --- |
| ≥ 4.6 V | Good | Full LED cap. |
| 4.4–4.6 V | Weak charger | Halve the LED cap and flag *power weak*. |
| < 4.4 V while the LEDs are on | Sagging | Lower the cap in steps until the supply recovers. |
| < 1 V | The switch is off, and the board runs from its own USB port | The LED supply is dead. Hold the data line low and skip the LEDs. |

If the last reset was a brownout, the board starts at half cap with *power weak* set. Both clear after an hour without a sag.

### Lights

The family build sets the layout in `device.json`: plates, LEDs per plate, byte order (GRBW for SK6812 RGBW), mA per channel, the cap and the night limit. The default is two plates of two LEDs.

Each frame passes through these steps:

```
scene → each plate's target colour (RGBW) → fade (50 Hz)
      → gamma → night limit → current cap → RMT output
```

- **Fade:** every change fades over 500 ms, and never less than 300 ms. A new target mid-fade starts from what the plate shows, so nothing jumps.
- **Gamma:** each channel's level becomes a PWM duty with gamma 2.2. On an RGB strip, white is mixed from red, green and blue.
- **Night limit:** while the light sensor says the room is dark, the whole frame is scaled down to draw no more than **4 % of the cap** (10 mA by default). Quiet hours will apply it by the clock from milestone 4. The limit has to stay under 5 %, because light readings stop counting above that. A higher limit would keep the flowers bright enough to hide the morning from the light sensor, so the generator refuses one. For the same reason, while the flowers are above 5 %, the room keeps its last dark or light decision.
- **Current cap:** the firmware estimates the current as each channel's PWM steps × 15 mA at full ÷ 255, summed. The 15 mA figure gets measured on the bench and set in the family build. If the frame is over the cap in force, the whole frame is scaled down, so colours keep their hue, and rounded down, so rounding can't lift it back over. The cap in force is the family cap (250 mA by default) times the power module's share. Every channel of four LEDs at full is 240 mA.
- **Budget changes:** a lower budget, from the room going dark or the supply sagging, applies at once. A higher one rises by the whole family cap over 2 s, so lifting the night limit or restoring the cap brightens the flowers smoothly, never in one frame.
- **Output:** a frame is only sent when it changes, plus once a second, so a corrupted frame fixes itself. Just before each frame, the firmware reads the supply itself: the power module's average takes most of a second to see the switch go off, and data sent into unpowered LEDs can light the first one through its data pin. While the supply is off, the data line stays low. The LEDs come back dark, so the flowers fade in from dark once it returns.
- **RMT output:** 100 ns ticks. A 0 is 0.3 µs high and 0.9 µs low, and a 1 is 0.6 µs high and 0.6 µs low, from the SK6812 datasheet. The line idles low between frames.
- **Core scenes:**
  - *off*, which is also how the flowers start, including after a crash;
  - *night light*: warm white at a quarter level;
  - *steady colour*;
  - *slow breathing*: from 20 % to full along a cosine, 6 s a breath and never under 4 s;
  - *test*: each plate red, green, blue and white for a second each, then every plate at full for 3 s so the current can be measured, then off;
  - *set by plate*: one plate at a time, from the console.

  The web stage builds its own scenes from these.

### Sensor bus

- **Bus:** `Wire` on D4/D5 at 100 kHz, with a 20 ms timeout. One transaction runs at a time. Each pass of the main loop gives one part its turn, and a turn is at most one short transaction. Any wait a part needs, such as a command's execution time, is spent away from the bus, so no part waits on another.
- **Recovery:** after a timeout, a bus fault or a short read, the firmware glances at SDA, at most once a second. Only if a part is holding it low does the firmware release the bus, clock SCL up to nine times until the part lets go, send a STOP and start the bus again. Wire allocates memory when it starts, so it isn't restarted for an ordinary NACK. If SDA stays low, the bus stays stopped, the parts go faulty, the console says the bus is stuck, and the check repeats every second.
- **Checks:** Sensirion parts return a CRC-8 (polynomial 0x31, starting value 0xFF) with every data word, and the firmware sends one with every argument. A failed check counts as an error.
- **Part states:** each part is *absent*, *starting*, *ok* or *faulty*. A part that doesn't answer its probe is absent, which is normal. Three errors in a row make a part faulty, and its readings are marked missing. Absent and faulty parts are probed again every 30 s. A part seen since boot stays faulty, not absent, until it answers again. No part ever resets the board.
- **State store:** each reading keeps its time and a quality: *missing*, *warming up*, *good* or *reduced accuracy*.

| Part | Address | Schedule | Details |
| --- | --- | --- | --- |
| STCC4 + SHT41 | 0x64 | Continuous mode, read every 10 s | CO₂, temperature and humidity. The STCC4 reads the SHT41 itself, so without the STCC4 there's no temperature or humidity. **Probe:** stop any measurement left running by a restart of the board alone (`0x3F86`, 1.2 s), check the product ID (`0x365B`, `0x0901018A`), then start continuous mode (`0x218B`). **Read:** `0xEC05`, then 4 words after 1 ms. If no new data is ready, it tries again 150 ms later, as the datasheet advises. CO₂ is *warming up* for the first 21 s after each start, because the STCC4 reports a fixed 390 ppm during that time. If the temperature or humidity can't be from a room, they are *missing* and CO₂ is *reduced accuracy*. Automatic self-calibration is built in and always on. A fresh-air calibration (`0x362F`) becomes an app action later. |
| SGP41 | 0x59 | 10 s conditioning at start (`0x2612`, once a second), then every 1 s (`0x2619`, read 50 ms later) | Each read sends the latest temperature and humidity from the pod, if they're under 30 s old. If those are missing, it sends 25 °C and 50 % and marks the result *reduced accuracy*. Sensirion's Gas Index Algorithm turns the raw signals into VOC and NOx indexes. The indexes are *warming up* while the algorithm gives 0, for its first 45 samples. After an unplug, the algorithm keeps what it has learned. Its VOC state is saved hourly and restored after a reboot if it's recent: that arrives with the store in milestone 7. |
| VEML7700 | 0x10 | Every 2 s, adjusting its own gain and timing | Gives lux. **Probe:** the ID register (`0x07`, low byte `0x81`). **Ranging:** nine steps from gain 1/8 at 25 ms to gain 2 at 800 ms, starting at gain 1/8 and 100 ms. Below 100 counts it steps up, and above 10 000 counts it steps down. Each change waits twice the integration time before reading. Lux is 0.0042 per count at gain 2 and 800 ms, scaled for the others, with Vishay's correction above 1000 lx at the low gains. The config is re-read every 30 s, in case the part lost power and woke up shut down. The room counts as **dark** below 5 lx for 2 minutes, and as **light** above 15 lx for 2 minutes. Readings only count while the flowers are under 5 % of the cap; any other reading breaks the 2-minute run. Both thresholds become settings in milestone 7. |
| DS3231 | 0x68 | At boot, every hour, and after each internet time sync; status checked every minute | **Probe:** the status register (`0x0F`). If its oscillator-stop flag is set, its time is invalid and ignored, and the status light shows purple. Registers that hold no real date are treated the same way. **Write:** the seven time registers in 24-hour BCD, then 0 to the status register, which clears the flag and turns off the unused 32 kHz output. See [Time](#time) for when. |

### Time

Time is kept in UTC, and every value carries a quality flag:

| Source | Quality |
| --- | --- |
| Internet time server (NTP) | *synced* |
| DS3231 | *clock* |
| A phone, through the web stage | *phone* |
| Nothing yet | *unknown* |

A better source always replaces a worse one, and a worse one never replaces a better one.

- **Internet time:** SNTP from `pool.ntp.org`, checked every hour. It starts once Wi-Fi is up, in milestone 5. Its callback runs on the network task, so it only leaves the time in a mailbox, and the main loop collects it.
- **DS3231:** read at boot and every hour after, so a home without internet doesn't drift with the board's own crystal. After each internet sync, it's read again and compared. If it's more than 2 s off, or has lost its time, it's rewritten at the start of a second, and its oscillator-stop flag is cleared.
- **Phone:** a phone's time is used only while nothing better is known. If the DS3231 has lost its time, the phone's time sets it, so a home without internet still keeps time through power cuts. On the console, `time set` stands in for the phone.
- **Long uptimes:** the time is re-anchored to the board's millisecond counter every day, so its roll-over at 49.7 days changes nothing.
- **Local time:** from a POSIX timezone string in `device.json`, read by the firmware's own parser so the board and the simulator agree on every platform. It handles daylight saving, including the southern hemisphere, half-hour offsets and `J`, day-number and `M` rules. Records use UTC.
- **Quiet hours:** in local time, 19:00 to 07:00 by default. During them the flowers are held to the night limit, as in a dark room. While the time is unknown, quiet hours don't apply.

### Network

- **Home Wi-Fi:** joins using the saved network. The C5 chooses 2.4 or 5 GHz itself. The network's name and password are kept in flash, in their own small NVS namespace, until the settings store takes them over in milestone 7. The password is never printed.
- **Reconnecting:** the firmware does its own reconnecting; the core's auto-reconnect is off. Each try gives up after 20 s. Retries back off from 1 s, doubling up to 60 s, and go back to 1 s once joined. The status turns amber after 3 minutes without home Wi-Fi, or while connected below −75 dBm. Wi-Fi trouble never reboots the board.
- **Setup hotspot:** starts when no network is saved, or on a 10-second button hold, or from the console. Its name and password come from `device.json`. While it's on, the board leaves home Wi-Fi. If a home network is saved, it closes after 15 minutes and the board rejoins home. Saving a network closes it at once. Forgetting the network starts it, with no time limit. The pages the hotspot serves belong to stage 4.
- **Local name:** an mDNS name from `device.json`, `clover.local` by default. It starts with the first join or the hotspot.
- **Internet time:** SNTP starts at the first join.
- **Never waiting:** the loop polls the link's state. Joining, scanning and the hotspot all run on the Wi-Fi task, and the loop only checks back.

### Status light and button

**Button:**
- Debounce is 30 ms.
- A short press shows the status for 5 seconds.
- From 5 s of holding, the light blinks slowly blue to mean "keep holding".
- At 10 s the setup hotspot starts, and the light shows solid blue for 5 seconds.

The light shows **the most important problem only**:

| Priority | Light | Meaning |
| ---: | --- | --- |
| 1 | Blue, steady | Setup hotspot is on |
| 2 | Red, steady | Power is weak: the charger is too small or failing |
| 3 | Red, N blinks | Sensor problem: 1 = pod (CO₂, temperature, humidity), 2 = VOC, 3 = light, 4 = clock |
| 4 | Amber | Wi-Fi is weak or disconnected |
| 5 | Purple | The clock's coin cell is dead, or the clock lost its time |
| 6 | Green | All good |

At boot, the light shows green for half a second to prove the LED works. After that it stays dark unless the button is pressed.

### Updates

The **update engine** takes a firmware image in chunks from any transport. For now that's a small route on ESP-IDF's own HTTP server, which runs on its own task, so the main loop never waits on an upload. The web stage adds its pages to the same server. `tools/v2.py upload --wifi` drives it.

```
GET  /api/update   → {"nonce":"<32 hex digits>","space":<bytes in the app slot>}
POST /api/update   the raw image, with X-Update-Size, X-Update-SHA256 and X-Update-Proof
```

1. **Prove the sender.** The board issues a random 16-byte nonce from the hardware random number generator. It works once, for 10 minutes, and a new one replaces it. The sender returns:

   `HMAC-SHA256(key, nonce ‖ image SHA-256 ‖ image size as 4 bytes, little-endian)`

   v1 uses the same scheme, with MD5 where v2 uses SHA-256. The proof is checked, in constant time, before anything is written.
2. **Write and check.** The image goes into the inactive app slot. Before anything switches, its SHA-256 and size must match the promise, and ESP-IDF must accept it as an app image for this chip.
3. **Trial boot.** The new image boots on trial: the sketch tells the core it will decide, rather than letting the core mark every image good at boot. The image marks itself good after 2 minutes in a row of health: the loop is running, and it's on home Wi-Fi if a network is saved. No other update is accepted during the trial.
4. **Roll back.**
   - *A crash or any reboot during the trial:* the core's bootloader has rollback enabled (`CONFIG_BOOTLOADER_APP_ROLLBACK_ENABLE`), so it goes back to the old slot.
   - *Never healthy within 10 minutes,* for example an image that breaks Wi-Fi: the image marks itself bad and restarts into the old slot.

   Because the bootloader does roll back, the fallback the first design had, the app counting three failed trial boots itself, isn't built.

**Replies:** 200 when the image is in (the board restarts half a second later), 403 for no key or a wrong proof, 409 during a trial or without a fresh nonce, 413 for a size that doesn't fit, 422 for an image that doesn't match its promise or isn't an app, and 500 if flash fails. Each reply says why in plain words. A sender without the key gets its reply at once and the connection closes, without the board reading its body, so nobody on the network can hold the server. A sender that goes quiet for three receive timeouts in a row (about 15 s) is given up on.

**The key:** v2 has its **own** update key, beside v1's in the per-user Clover folder, named `<family>.v2.update-key` (`clover.v2.update-key` outside a family repo). The tooling creates it on first use, readable only by you, and never overwrites it or touches v1's. `tools/v2.py upload` stores it on the board over USB with the console's `key set`, so the key is never inside an image sent over Wi-Fi. On the board it lives in its own NVS namespace until the settings store takes it over in milestone 7. It is never printed.

### Store

**Settings:**
- Kept in NVS: Wi-Fi, lights, timezone, thresholds, calibration, the update key and the saved VOC state.
- Every setting has a default from the family build.
- One layout number covers all of them. Until the device is handed over, a mismatch just resets to defaults, with no migrations.

**Sensor history:**
- Two ring buffers live in PSRAM: 1-minute samples for 48 hours, and 15-minute averages for a year. Together they take under 1 MB.
- The history is written to LittleFS once an hour, in small chunks that spread flash wear, and reloaded at boot.
- Care records belong to the web stage.

### Console

A plain-text console runs over the XIAO's USB port. Plugging in a cable means opening the case, so the console needs no password.

| Command | Does |
| --- | --- |
| `status` | Health summary: the same facts the status light condenses |
| `i2c scan` | Lists the addresses that answer |
| `sensors` | Latest readings, with their quality flags |
| `lights` | What each plate shows, the estimated current, and the cap and night limit in force |
| `lights test` / `lights off` / `lights night` | Light checks and the night light |
| `lights colour <r> <g> <b> <w>` / `lights breathe <r> <g> <b> <w>` / `lights set <plate> <r> <g> <b> <w>` | A steady colour, slow breathing, or one plate, each channel 0–255 |
| `power` | Supply voltage, LED cap and brownout history |
| `wifi` | State, network, signal, band, channel and address; the hotspot and its time left; the local name |
| `wifi set <ssid> <password>` / `wifi forget` / `wifi scan` | Saves and joins a network, forgets it, or lists networks in range. Quote a name or password with spaces; a quoted password keeps them all. |
| `time` | Current time and its source, local time, the zone, quiet hours, and how far the DS3231 is off |
| `time set 2026-12-17T18:27:26Z` | Sets the time in UTC, as a phone would |
| `hotspot` | Starts the setup hotspot |
| `key` / `key set <hex>` | Says whether an update key is set; stores one (64 hex digits). `tools/v2.py upload` does this over USB. |
| `update` | The running app slot, its trial, and whether updates over Wi-Fi are ready |
| `reboot` | Restarts the board |

### Health

The health report collects:

- reset reason and the last crash;
- uptime, free heap and PSRAM, and the slowest loop;
- each part's state and error count;
- Wi-Fi signal, band and channel;
- supply voltage and the LED cap in force.

The console and the status light read it now, and the web app reads it later.

## Interfaces for the web stage

The web layer only talks to the core through these. It never touches hardware.

| Interface | Gives |
| --- | --- |
| `Readings` | Latest values and history, with quality flags |
| `Lights` | Set a scene or flower colours. Read what's showing and the cap in force. |
| `Settings` | Read and change settings, checked against their limits |
| `Network` | Status, scan, join, forget, hotspot |
| `TimeSource` | Current time and quality. Accept time from a phone. |
| `Updates` | Nonce, chunked write, commit |
| `Health` | The health report |

## Family build inputs

A new optional file, `device.json`, joins the profile and theme in a family repo. It sets:

| Setting | Default | Limits |
| --- | --- | --- |
| `lights.plates` | `[2, 2]`: two plates of two LEDs | 1–4 plates, 8 LEDs in all |
| `lights.byteOrder` | `"GRBW"` | Any order of RGBW, or of RGB for a strip without white |
| `lights.milliampsPerChannel` | 15 | 1–60, measured on the bench |
| `lights.capMilliamps` | 250 | 20–350: the switch and fuse carry about 0.5 A, and the board takes about 120 mA |
| `lights.nightLimitPercent` | 4 | 1–4 % of the cap |
| `room.darkLux` / `room.lightLux` | 5 / 15 | Dark must be below light |
| `time.timezone` | `"UTC0"` | A POSIX timezone, such as `"CST6CDT,M3.2.0,M11.1.0"` |
| `time.quietHours` | `"19:00-07:00"` | Local `HH:MM-HH:MM`; the same start and end means none |
| `network.hostname` | `"clover"` | The local name, as `clover.local`: 1–31 lowercase letters, digits and inner hyphens |
| `network.hotspotName` | `"Clover setup"` | 1–32 characters |
| `network.hotspotPassword` | `"clover-setup"` | 8–63 characters. The example's is public, so the build warns if a family's `device.json` keeps it. |

Anything left out takes the default from `device.example.json`.

`tools/v2.py` checks every value and turns the file into `src/Device.h`. The committed `Device.h` comes from `device.example.json`, and `python3 tools/v2.py device` regenerates it; `test` fails if it's out of date. A family build uses `device.json` beside the `clover` submodule, or `--device` names another file. In a plain checkout, `device.local.json` does the same. The build then copies the sketch to `build/v2-custom/` with that device's header, so the checkout stays clean.

## Code layout

```
firmware/Clover/
  Clover.ino            startup and the main loop only
  partitions.csv
  src/core/             scheduler, state store, events, settings
  src/power/  src/lights/  src/bus/  src/sensors/
  src/time/   src/net/     src/status/  src/update/
  src/console/  src/third_party/gas_index/
tests/v2/               host tests, with mocked hardware
```

## Build and test

`tools/v2.py` uses only Python's standard library and works on Windows, macOS and Linux. Only `upload` writes to a board.

```
python3 tools/v2.py setup     # install the pinned ESP32 core (once)
python3 tools/v2.py test      # host tests and simulator scenarios; no board needed
python3 tools/v2.py sim       # run the firmware on this computer, with a simulated board
python3 tools/v2.py build     # compile, and check the image fits its app slot (--device for a device.json)
python3 tools/v2.py device    # regenerate src/Device.h from device.example.json
python3 tools/v2.py upload    # build, flash over the XIAO's USB port, and store the update key
python3 tools/v2.py upload --wifi [--address http://clover.local]   # build and send over Wi-Fi
python3 tools/v2.py monitor   # open the console
```

## Simulator

The simulator compiles the **real** sketch and every module for the computer. Only the Arduino and ESP-IDF calls underneath are swapped, for a simulated XIAO in [firmware/sim](../../firmware/sim/):

- simulated pins and supply voltage;
- the service button and service light;
- the reset reasons;
- the watchdog.

**Time:** simulated time moves one millisecond per pass of the loop. In an interactive session, it keeps pace with the wall clock.

**Commands:** type console commands exactly as on the device. Commands starting with `!` change the simulated hardware:

| Command | Does |
| --- | --- |
| `!supply 4.5` | Sets the switched 5 V supply |
| `!press 0.3`, `!down`, `!up` | Work the service button |
| `!wait 3600` | Jumps an hour ahead in a fraction of a second |
| `!reset brownout` | Reboots as if after a brownout. Also `power`, `crash` and `watchdog`. |
| `!unplug pod`, `!plug pod` | Unplugs or replugs a part: `pod` (both pod boards), `co2`, `voc`, `light` or `clock` |
| `!coincell dead` | Kills the clock's coin cell, so the next power cut stops its oscillator. `good` fits a new one. |
| `!jam`, `!jam stuck`, `!unjam` | A part holds SDA low: until clocked free, or for good until `!unjam` |
| `!ntp`, `!ntp 2026-01-01T19:00:00Z` | Delivers internet time, once the firmware has started SNTP. With a time, the world's time jumps to it first. |
| `!clockdrift 30` | Puts the DS3231 that many seconds ahead, or behind if negative |
| `!network Cottage cottage-pass -60 2.4` | Puts a Wi-Fi network in range, with its password (`-` for none), signal and band. Quote a name or password with spaces. |
| `!router down`, `!router up` | Every network goes out of range, or comes back |
| `!rssi -80` | Sets every network's signal strength |
| `!wipe` | Erases the flash, as on a new board |
| `!upload good`, `!upload crash`, `!upload nowifi`, `!upload corrupt` | Sends an image over Wi-Fi as `tools/v2.py upload --wifi` does, signed with the stored key. Add `wrongkey` or `badsha` to break the proof or the promise, or `stall` for a sender that goes quiet partway through. A *crash* image crashes 5 s after boot; a *nowifi* one never joins Wi-Fi; a *corrupt* one fails ESP-IDF's image check. |
| `!expect upload 200` | Stops unless the last upload got that reply |
| `!room co2 1200` | Sets what the sensors sense: `co2` (ppm), `temperature` (°C), `humidity` (%), `lux`, and `voc` and `nox` as the SGP41's raw signals (VOC is about 30 000 in clean air, and lower means more VOC) |
| `!expect light green`, `!expect said <text>` | Stops a scenario with an error when the light or the console output doesn't match |
| `!expect flower 1 255 0 0 0`, `!expect flowers off` | Stops unless a plate's LEDs show those PWM steps, or every LED is dark |
| `!expect current below 250`, `!expect peak below 250` | Stops unless the strip draws less than that now, or drew less at its most since the last peak check. `above` works for `current` too. |
| `!expect step below 30` | Stops if the strip's current rose by that much from one frame to the next since the last step check: a flash, not a fade |

**Sensor parts:** each simulated part answers as its datasheet says. The Sensirion parts check the CRC on every argument, send a CRC with every word, and NACK while busy, so a driver that reads too soon fails as it would on the bench. The STCC4 refuses its product ID while measuring and reports 390 ppm for its first 20 s. The VEML7700 counts depend on its gain and integration time, and the DS3231 keeps BCD time and its oscillator-stop flag.

**Wi-Fi:** the simulated world starts as a board that's already set up: a network called Home, with its password saved in the simulated flash, is in range at −55 dBm on 5 GHz. Joining takes 2 s and only succeeds with the right password for a network in range while the router is up. The simulated flash keeps what the firmware saves through restarts, as NVS does.

**Updates:** two simulated app slots and a bootloader with rollback, as ESP-IDF has. An update restarts the simulation into the new slot on trial; a reboot during the trial rolls back.

**LED strip:** the simulated SK6812 strip decodes each RMT frame bit by bit and checks every bit's timing against the datasheet. Its current comes from its own model of 15 mA per channel at full. A malformed frame, or any frame sent while the LED supply is off, stops the simulation. The LEDs go dark when the supply does, and keep their last frame through a restart of the board alone. The simulator prints what the flowers show each time they settle.

**Watching:** the simulator prints every change of the service light, and warns if the LED data line ever goes high.

**Restarts:** when the firmware restarts, the simulator exits, and `tools/v2.py` boots it again with the right reset reason and the same hardware: the supply, the room, which parts are plugged in, the clock and its coin cell, a jammed bus, whether the STCC4 is still measuring, what the LEDs show, the Wi-Fi networks in range, and the flash. A power cut or a brownout restarts the parts too. A restart of the board alone doesn't.

**Scenarios:** scripts in [tests/v2/sim](../../tests/v2/sim/) are run by `tools/v2.py test`.

**What it can't tell you:** real timing, real electrical behaviour, or whether a real part answers as its datasheet says. Those still need the bench.

## Tests

- **Host tests** (C++17, mocked hardware) cover the logic that has no hardware in it:
  - the current cap and gamma, including thousands of random frames that never pass their budget;
  - fades, night limits and scenes;
  - supply-sense scaling;
  - button timing and status priority;
  - choosing a time source, POSIX timezones against known 2026 transitions, and quiet hours;
  - the network's decisions: joining, back-off, amber, the hotspot's window, and saving or forgetting a network at any moment;
  - Sensirion CRC and framing, and each sensor's conversions and date decoding;
  - part state changes, the light sensor's ranging, and dark and light decisions;
  - SHA-256 and HMAC against the FIPS 180-2 and RFC 4231 vectors, the update proof against a vector `tools/v2.py` checks too, every refusal of the update engine, and the trial boot;
  - history ring buffers.
- **Simulator scenarios** run the whole firmware against simulated parts that speak their I²C protocols: unplugging parts, a dead coin cell, a jammed bus, and the room changing.
- **Bench checks:** each milestone ends with console commands on the real board.
- **CI:** the public repo's Checks workflow runs `tools/v2.py test` and `tools/v2.py build` on Windows, macOS and Linux.

## Milestones

| # | Milestone | Bench check |
| ---: | --- | --- |
| 1 | Skeleton: loop, console, health, status light, button, supply sense, watchdog. **Built and simulated; bench check pending hardware.** | Button and colours work; `power` reads the supply |
| 2 | Sensor bus and all four drivers. **Built and simulated; bench check pending hardware.** | `i2c scan`, `sensors`; unplugging the pod doesn't disturb the rest; briefly shorting SDA to ground is recovered |
| 3 | Lights: pipeline, cap, fades, test scene. **Built and simulated; bench check pending hardware.** | `lights test`; the measured current stays under the cap |
| 4 | Time: NTP, DS3231, timezone, quiet hours. **Built and simulated; bench check pending hardware.** SNTP starts with Wi-Fi in milestone 5. | `time` after a power cut, with and without the coin cell |
| 5 | Network: join, reconnect, hotspot, mDNS. **Built and simulated; bench check pending hardware.** | A 10-second hold starts the hotspot; the board survives router restarts |
| 6 | Updates: engine, proof, trial boot, rollback. **Built and simulated; bench check pending hardware.** | A good image commits; a deliberately bad image rolls back |
| 7 | Store: settings, history, VOC state | History and VOC learning survive a reboot |

## Open questions

- **Rollback:** settled: the core's C5 bootloader has app rollback enabled, so the firmware relies on it.
- **Update details to check on the bench (milestone 6):**
  - *Key over USB:* that `tools/v2.py upload` can store the key by piping `key set` into `arduino-cli monitor` on each platform. This is the least certain piece; if it fails, `tools/v2.py monitor` and typing `key set` by hand does the same.
  - *Trial and rollback:* that the sketch's `verifyRollbackLater()` keeps the core from marking a new image good at boot, that a crash during the trial rolls back, and that a good image is kept after 2 minutes.
  - *Bad images:* that `esp_ota_end` refuses an image for another chip, or a truncated one.
  - *Speed:* how long a 1.25 MB upload takes over Wi-Fi, and that the main loop and lights carry on meanwhile.
- **Sensor details to check on the bench (milestone 2):**
  - *STCC4, latest reading:* the datasheet says the buffer empties on reading, but not whether a read every 10 s gets the newest of the ten samples or the oldest. The firmware assumes the newest.
  - *STCC4 without its SHT41:* the datasheet doesn't say what temperature and humidity it reports then. The firmware treats anything outside −10 to 60 °C or 0 to 100 % as missing.
  - *STCC4 status word:* only the testing-mode bit is documented. The firmware reads the word but doesn't act on it.
  - *STCC4 bypass:* the datasheet ties the fixed 390 ppm to the first 20 s of continuous mode during initial operation. The firmware marks the first 21 s after every start as warming up, to be safe.
  - *SGP41 timings:* 50 ms for conditioning and measuring, and 10 s of conditioning, come from Sensirion's driver and datasheet. Check that reads 52 ms after the command succeed.
  - *VEML7700 scale:* the current datasheet (rev. 1.8) gives 0.0042 lx per count at gain 2 and 800 ms. Older revisions, and Adafruit's library, use 0.0036. Compare with a lux meter or a phone at about 5 and 15 lx, the thresholds that matter.
  - *VEML7700 correction:* Vishay's polynomial is applied above 1000 lx at gains 1/8 and 1/4, per their application note. Adafruit applies it to any reading at those gains.
  - *VEML7700 ID:* the high byte should be `0xC4` for address 0x10. The firmware only checks the low byte, `0x81`.
  - *Stuck SDA:* the simulator assumes Wire reports a timeout while SDA is held low. Check what the C5 core really returns, that `digitalRead` sees SDA correctly while Wire owns the pin (the core warns it may not), and that the recovery frees a part held mid-byte.
- **Light details to check on the bench (milestone 3):**
  - *LED current:* the real mA per channel for the chosen strip, from `lights test`'s full step and single channels. It goes into `device.json`.
  - *Timing:* the SK6812 bit timings on a scope, and that the RMT refills its 48-word memory cleanly for the 128 symbols of four LEDs.
  - *First LED:* that it takes the 3.3 V data signal through the 330 Ω resistor without flicker. If not, fit the level shifter from the wiring guide.
  - *Night light:* whether a quarter-level warm white (12 PWM steps, about 3 mA) suits a sleeping room, and whether 4 % of the cap is the right night limit.
  - *Supply check:* that reading the supply just before each frame keeps the data line quiet when the switch goes off.
- **Time details to check on the bench (milestone 4):**
  - *DS3231 write:* that writing the seconds register restarts the second, so a write at the start of a second keeps the DS3231 in step, and that writing 0 to the status register clears the oscillator-stop flag.
  - *Coin cell:* `time` after a power cut with the cell, and without it, which should show the time lost and the light purple.
  - *SNTP:* that the sync callback arrives once Wi-Fi is up (milestone 5), with the C library's own clock left unused.
- **Hotspot password:** settled: the family build sets the hotspot's name and password in `device.json`.
- **Network details to check on the bench (milestone 5):**
  - *Band:* that `setBandMode(WIFI_BAND_MODE_AUTO)` lets the C5 pick 5 GHz, and how the bundled antenna does on each band.
  - *Router restarts:* that the board rejoins without a reboot, and how long the core takes to report a lost link.
  - *Local name:* that `clover.local` answers on home Wi-Fi and on the hotspot.
  - *Scanning:* scans are refused while the hotspot is on, because the board runs it alone. The stage 4 setup pages will want a list of networks; running the hotspot and home Wi-Fi together is the likely answer.
