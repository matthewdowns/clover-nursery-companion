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

The family build sets the layout: plates, LEDs per plate, byte order (GRBW for SK6812 RGBW) and the brightness cap.

Each frame passes through these steps:

```
scene → each flower's target colour (RGBW + level) → fade (50 Hz)
      → gamma → night limit → current cap → RMT output
```

- **Current cap:** the firmware estimates current as the channels in use × about 15 mA at full, per channel. That figure gets measured on the bench and set in the family build. It then scales the whole frame down to fit the cap: 250 mA by default, less if the power module says so.
- **Night limit:** a lower maximum, applied when the room is dark or during quiet hours.
- **Output:** a frame is only sent when it changes, plus once a second, so a corrupted frame fixes itself.
- **Core scenes:** off, night light (low warm white), steady colour, slow breathing, and a test that lights each plate in turn. The web stage builds its own scenes from these.

### Sensor bus

- **Bus:** `Wire` on D4/D5 at 100 kHz, with a 20 ms timeout. One transaction runs at a time, and the drivers take turns.
- **Recovery:** if a device holds SDA low, the firmware clocks SCL nine times, sends a STOP and restarts the bus.
- **Checks:** Sensirion parts return a CRC-8 (polynomial 0x31, starting value 0xFF) with every data word. A failed check counts as an error.

| Part | Address | Schedule | Details |
| --- | --- | --- | --- |
| STCC4 + SHT41 | 0x64 | Continuous mode, read every 10 s | CO₂, temperature and humidity. The STCC4 reads the SHT41 itself, so without the STCC4 there's no temperature or humidity. Automatic self-calibration is on. A fresh-air calibration becomes an app action later. Commands come from the STCC4 datasheet. |
| SGP41 | 0x59 | 10 s conditioning at start, then every 1 s | Each read is corrected with the latest temperature and humidity. If those are missing, it uses 25 °C and 50 % and marks the result *reduced accuracy*. The Gas Index Algorithm learns over hours, so its VOC state is saved hourly and restored after a reboot if it's recent. |
| VEML7700 | 0x10 | Every 2 s, adjusting its own gain and timing | Gives lux. The room counts as **dark** below 5 lx for 2 minutes, and as **light** above 15 lx for 2 minutes. Readings only count while the flowers are under 5 % of the cap. Both thresholds are settings. |
| DS3231 | 0x68 | At boot, and after each internet time sync | If its oscillator-stop flag is set, its time is invalid and ignored. When internet time differs by more than 2 s, the clock is rewritten and the flag cleared. |

### Time

Time is kept in UTC, and every value carries a quality flag:

| Source | Quality |
| --- | --- |
| Internet time server (NTP) | *synced* |
| DS3231 | *clock* |
| A phone, through the web stage | *phone* |
| Nothing yet | *unknown* |

A better source always replaces a worse one. Local time comes from a POSIX timezone string in settings, which also handles daylight saving. Quiet hours use local time. Records use UTC.

### Network

- **Home Wi-Fi:** joins using the saved network. The C5 chooses 2.4 or 5 GHz itself.
- **Reconnecting:** retries back off from 1 s up to 60 s. The status turns amber after 3 minutes disconnected, or below −75 dBm. Wi-Fi trouble never reboots the board.
- **Setup hotspot:** starts when no network is saved, or on a 10-second button hold. Its name and password come from the family build. If a home network is saved, it closes after 15 minutes and the board rejoins home. The pages the hotspot serves belong to stage 4.
- **Local name:** an mDNS name from the family build, such as `clover.local`.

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

The **update engine** takes a firmware image in chunks from any transport. The web stage provides the HTTP route, and `clover.py upload --wifi` drives it.

1. **Prove the sender.** The board issues a random nonce. The sender returns:

   `HMAC-SHA256(key, nonce ‖ image SHA-256 ‖ image size)`

   v1 uses the same scheme. The key is stored in the board's settings during the first USB flash.
2. **Write and check.** The image goes into the inactive app slot. Its own SHA-256 and the proof are checked before anything switches.
3. **Trial boot.** The new image boots on trial. It marks itself good after 2 minutes of health: the loop is running with no crash, and Wi-Fi is connected if a network is saved.
4. **Roll back.**
   - *Primary:* if the Arduino core's bootloader has rollback enabled, a failed trial returns to the old slot. This has to be checked on the board.
   - *Fallback:* three failed trial boots make the app switch back to the old slot itself.

**The key:** v2 gets its **own** update key file. The tooling creates it if missing, and never overwrites an existing key or touches v1's.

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
| `lights test` / `lights off` / `lights set <plate> <r> <g> <b> <w>` | Light checks |
| `power` | Supply voltage, LED cap and brownout history |
| `wifi set <ssid> <password>` / `wifi forget` / `wifi scan` | Network |
| `time` | Current time and its source |
| `hotspot` | Starts the setup hotspot |
| `key set <hex>` | Stores the update key |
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

- the light layout, byte order, mA per channel, cap and night limit;
- the timezone;
- the mDNS name;
- the hotspot name and password;
- the dark and light thresholds.

A standard-library Python script turns it into a header at build time. The public build uses `device.example.json`.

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
python3 tools/v2.py build     # compile, and check the image fits its app slot
python3 tools/v2.py upload    # build, then flash over the XIAO's USB port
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
| `!expect light green`, `!expect said <text>` | Stops a scenario with an error when the light or the console output doesn't match |

**Watching:** the simulator prints every change of the service light, and warns if the LED data line ever goes high.

**Restarts:** when the firmware restarts, the simulator exits, and `tools/v2.py` boots it again with the right reset reason and the same supply.

**Scenarios:** scripts in [tests/v2/sim](../../tests/v2/sim/) are run by `tools/v2.py test`.

**What it can't tell you:** real timing, real electrical behaviour, or whether a real part answers as its datasheet says. Those still need the bench.

## Tests

- **Host tests** (C++17, mocked hardware) cover the logic that has no hardware in it:
  - the current cap and gamma;
  - fades and night limits;
  - supply-sense scaling;
  - button timing and status priority;
  - choosing a time source;
  - Sensirion CRC and parsing, with a fake I²C bus;
  - part state changes;
  - update proofs;
  - history ring buffers.
- **Bench checks:** each milestone ends with console commands on the real board.
- **CI:** a compile job for the C5 is added to the public repo's existing workflow.

## Milestones

| # | Milestone | Bench check |
| ---: | --- | --- |
| 1 | Skeleton: loop, console, health, status light, button, supply sense, watchdog. **Built and simulated; bench check pending hardware.** | Button and colours work; `power` reads the supply |
| 2 | Sensor bus and all four drivers | `i2c scan`, `sensors`; unplugging the pod doesn't disturb the rest |
| 3 | Lights: pipeline, cap, fades, test scene | `lights test`; the measured current stays under the cap |
| 4 | Time: NTP, DS3231, timezone | `time` after a power cut, with and without the coin cell |
| 5 | Network: join, reconnect, hotspot, mDNS | A 10-second hold starts the hotspot; the board survives router restarts |
| 6 | Updates: engine, proof, trial boot, rollback | A good image commits; a deliberately bad image rolls back |
| 7 | Store: settings, history, VOC state | History and VOC learning survive a reboot |

## Open questions

- **Rollback:** whether the Arduino core's bootloader has app rollback enabled. Check in milestone 6.
- **STCC4 commands:** the exact continuous-mode and calibration commands, from the datasheet, in milestone 2.
- **LED current:** the real mA per channel for the chosen strip, measured in milestone 3.
- **Hotspot password:** the policy (per device, or set in the family build) is settled with the web stage's setup pages.
