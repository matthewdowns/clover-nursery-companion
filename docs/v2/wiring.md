[Clover](../../README.md) / [v2 design](README.md) / Wiring

# v2 wiring

This is the electrical design for v2. Everything solders to one **main board**: a piece cut from a 2.54 mm double-sided perfboard. The XIAO lies flat on that board, on a layer of Kapton tape. Wires run from the main board to the sensors, to the light plates and to the antenna.

Exact hole positions and wire lengths are set in the housing stage, because the shell decides the board outline. The electrical connections below are final.

```
                       ┌──────────── sensor bus (3V3, GND, SDA, SCL) ────────────┐
                       │                     │                                   │
                  real-time clock      light sensor              outside pod: CO₂ + temp/RH → VOC
                       │
 USB-C ─ switch ─ fuse ┤ 5V_SW ─┬─ 1N5819 ─ XIAO 5V    XIAO D7 ─ 330 Ω ─ DATA ─┐
  (well)    (well)     │        └─ 1N4001 ─ LED_5V ───────────────────────────┴─ plate 1 ─ plate 2 ─ …
                 TVS + 47 µF + supply sense → XIAO A0
                                            XIAO D1 ← service button (well)
                                            XIAO D8–D10 → status light (well)
```

## Parts

### Boards and sensors

| Qty | Part | Role |
| ---: | --- | --- |
| 1 | Seeed XIAO ESP32-C5, no headers | The controller: dual-band Wi-Fi 6, Thread radio, 8 MB flash, 8 MB PSRAM. It has no antenna of its own. |
| 1 | Adafruit STCC4 + SHT41 (6478) | CO₂ plus temperature and humidity. Sits in the outside pod. |
| 1 | Adafruit SGP41 (6455) | VOC and NOx index, for air freshness. Sits in the outside pod. |
| 1 | Adafruit VEML7700, right-angle (5378) | Room light level, used to tell day from night. |
| 1 | Adafruit DS3231 (5188) + CR1220 cell | Keeps the time through power cuts. Optional: without it, the time comes from the internet or a phone. |
| 1 | SK6812 RGBW strip, 5 V, 60/m, warm white, IP30 | Flower lights. The family build sets the number of LEDs. Cut segments, each on its own plate. |
| 1 | 2.4/5 GHz FPC antenna, U.FL | Wi-Fi antenna stuck inside the shell. The antenna in the XIAO box may be 2.4 GHz only: check its label. |

### Power and protection

| Qty | Part | Role |
| ---: | --- | --- |
| 1 | USB-C female breakout **with 5.1 kΩ CC resistors** | Wall power input. Without the CC resistors, USB-C chargers supply nothing. A breakout that only has CC1 and CC2 pads also works, if you add one 5.1 kΩ resistor from each pad to GND. |
| 1 | Mini SPDT slide switch, rated ≥ 0.5 A | Power switch. Upright switches go on a small tab soldered at 90°. |
| 1 | Bourns MF-R050 or similar 0.5 A radial PTC fuse | Opens on a short circuit and resets itself afterwards. |
| 1 | SA5.0A TVS diode (through-hole) | Absorbs voltage spikes from a faulty charger. |
| 1 | 1N5819 Schottky diode | Feeds the XIAO, and stops its USB port and the wall supply from back-feeding each other. |
| 1 | 1N4001 diode | Drops the LED supply to about 4.3 V, so the LEDs accept the XIAO's 3.3 V data signal. |
| 1 | 47 µF 16 V electrolytic capacitor | Holds up the supply when the LEDs or Wi-Fi draw a burst of current. |
| 1 | 10 µF capacitor, ≥ 10 V | Smooths the LED supply. |

### Small parts

| Qty | Part | Role |
| ---: | --- | --- |
| 1 | 3 mm diffused common-cathode RGB LED | Service light. |
| 1 | Right-angle tactile button, 6 × 3.5 mm | Service button. |
| 2 | 100 kΩ resistor | Supply sense (top half of the divider), and the LED data pull-down. |
| 1 | 47 kΩ resistor | Supply sense (bottom half of the divider). |
| 1 | 100 nF capacitor | Filters the supply-sense reading. |
| 1 | 330 Ω resistor | LED data line. |
| 1 | 470 Ω resistor | Service light, red. |
| 2 | 100 Ω resistor | Service light, green and blue. |
| 1 | U.FL to RP-SMA bulkhead pigtail, ~10 cm (optional) | External antenna port. Only needed if the inside antenna is too weak. |
| 1 | 2.4/5 GHz RP-SMA antenna (optional) | Screws onto that port. |
| 1 | STEMMA QT cable, 100–150 mm | Sensor pod lead. Cut it and solder the cut end to the main board. |
| 1 | STEMMA QT cable, 50 mm | Links the two pod boards. |

### Wire and supplies

- **28 AWG stranded silicone wire,** six colours: sensor and signal runs.
- **24 AWG stranded silicone wire,** red and black: 5 V and ground to the light plates.
- **Heat-shrink tubing** (1.5–3 mm), **Kapton tape**, M2 screws. The board outline and screw-hole positions come from the housing stage.

## Power path

| Step | Connection |
| --- | --- |
| 1 | USB-C **VBUS** → switch **middle pin**. Leave the other outer pin unconnected. |
| 2 | Switch outer pin → **PTC fuse** → the **5V_SW** node. |
| 3 | At 5V_SW: **SA5.0A** (band to 5V_SW, other end to GND), **47 µF** (stripe to GND), and the **supply sense** divider (below). |
| 4 | 5V_SW → **1N5819** (band toward the XIAO) → XIAO **5V** pad. |
| 5 | 5V_SW → **1N4001** (band toward the LEDs) → **LED_5V** pads, with **10 µF** from LED_5V to GND. |
| 6 | USB-C **GND** → common ground. Every GND on the board joins it. |
| 7 | XIAO **3V3** pad → **sensor 3V3** pads. |

**Supply sense:** 5V_SW → 100 kΩ → **A0** node → 47 kΩ → GND, with 100 nF from A0 to GND. The XIAO reads about 1.6 V at 5 V. With this reading the firmware can:

- see a weak charger sagging, and lower the LED brightness cap before the board resets;
- tell when the switch is off but the XIAO is powered from its own USB port. In that case the LED supply is dead, so the firmware holds the data line low.

**Current budget:** the switch and the fuse are both about 0.5 A. The XIAO and sensors average about 120 mA, with short Wi-Fi bursts above that. The firmware caps the LEDs at 250 mA by default, so the steady total stays under the rating. A charger rated 1 A or more gives full brightness. A weaker one still works, but dimmer.

**Expected voltages** with the switch on and the LEDs off:

| Point | Reading |
| --- | --- |
| 5V_SW | 4.9–5.2 V |
| XIAO 5V pad | 4.6–4.9 V |
| LED_5V | 4.3–4.5 V |
| A0 node | about 1.6 V |
| XIAO 3V3 pad | 3.3 V |

## Pin map

| XIAO pad | GPIO | Connect to | Notes |
| --- | --- | --- | --- |
| D0 | 1 | Supply sense, A0 node | ADC input. |
| D1 | 0 | Service button → GND | Internal pull-up. |
| D2 | 25 | — | Boot strapping pin. Leave free. |
| D3 | 7 | — | Boot strapping pin. Leave free. |
| D4 | 23 | Sensor bus **SDA** | |
| D5 | 24 | Sensor bus **SCL** | |
| D6 | 11 | — | Serial TX. The chip prints boot messages here, which would flash the LEDs. Spare for a debug serial line. |
| D7 | 12 | 330 Ω → **LED DATA** pad | 100 kΩ from the DATA pad to GND keeps the LEDs dark while the board boots. |
| D8 | 8 | 470 Ω → service light **red** | |
| D9 | 9 | 100 Ω → service light **green** | |
| D10 | 10 | 100 Ω → service light **blue** | |
| 5V | — | 1N5819 from 5V_SW | |
| 3V3 | — | Sensor 3V3 pads | |
| GND | — | Common ground | |

**Leave the XIAO's underside pads unconnected.** These are the debug pads (GPIO2–5) and the battery pads. They face the Kapton, which keeps them clear of the plated holes. The board's own yellow LED (GPIO27) and BOOT button (GPIO28) are strapping pins, and stay as they are.

## Sensor bus

The sensors connect in a star. Each sensor has its own 4-wire run from a row of four junction pads on the main board: **3V3, GND, SDA, SCL**. Every Adafruit board already has its own pull-up resistors, so add none. The firmware runs the bus at 100 kHz.

| Run | Goes to | Address | Notes |
| --- | --- | --- | --- |
| A | DS3231 clock, on a boss inside the shell | 0x68 | Use its VIN, GND, SCL and SDA. Leave 32K, SQW, RST and BAT open. Fit the CR1220 cell. |
| B | VEML7700, flat behind the front wall, lower left | 0x10 | It looks out through a pinhole in the bottom face, away from the flowers' glow. See [housing](housing.md#inside-the-shell). |
| C | Outside pod: STCC4 + SHT41 board | 0x64 | A STEMMA QT cable, with its cut end soldered to the junction pads. The pod can then be unplugged. |
| — | SGP41, beside or above the combo board | 0x59 | A 50 mm STEMMA QT cable from the combo board's second socket. |

The SHT41 sits on the STCC4's own internal bus, so it doesn't appear at an address of its own. The firmware uses its temperature and humidity to correct the SGP41's VOC readings. The SGP41 warms a tiny element while it measures, and warm air rises. That's why it sits beside or above the SHT41, never below it.

## Lights

The light plates are wired in a chain. Each link is 3 wires: **LED_5V** and **GND** in 24 AWG, and **DATA** in 28 AWG. The main board's LED pads feed the first plate's input, and each plate's output feeds the next plate's input.

Each plate is a small piece of perfboard with M2 screw holes. A strip segment is stuck on with its own adhesive and soldered to the plate at both ends. Mind the arrows on the strip: data flows the way they point.

The number of plates and the LEDs per plate are set in the family build. They stay open until the housing shows how much room there is. Two plates of two LEDs is the starting point.

If the first LED flickers or shows wrong colours, the 3.3 V data signal is marginal for that strip. Fit a 74AHCT1G125 level shifter, powered from LED_5V, on the DATA line. This is unlikely with the 1N4001 in place.

## Service corner

These parts sit along the board's bottom edge and face down into the recessed well beside the wall cable.

| Part | Mounting | Wiring |
| --- | --- | --- |
| USB-C breakout | Flat on the main board, its port flush with the well opening. The shell must have a printed stop behind it, because plugging in pushes hard on the solder joints. | VBUS, GND |
| Slide switch | Upright on a small tab of perfboard, soldered at 90° to the bottom edge. The lever points down. | Middle pin and one outer pin |
| Service button | Right-angle, at the edge, with the plunger pointing down. | D1 and GND |
| Service light | 3 mm RGB LED with its leads bent 90°, so it points down. | Longest lead (cathode) to GND. The others go through their resistors to D8, D9 and D10. |

**Button behaviour:**
- A short press shows the status for about 5 seconds.
- A 10-second hold starts the setup hotspot, and the light turns blue to confirm.

The colour meanings belong to the firmware stage.

## Antenna

The XIAO's U.FL socket takes **one** antenna at a time:

- **Default:** the FPC antenna, stuck to the inside of the shell near the top. Keep it away from the wall, the light plates and the LED data wire.
- **Optional:** a U.FL to RP-SMA pigtail to a capped port in the shell, with a screw-on dual-band antenna. Use this if the firmware reports a weak signal.

A U.FL socket is rated for only about 30 plug-ins. Choose one option and leave it connected. Without any antenna, Wi-Fi only reaches a router a few metres away.

## Wire colours

| Colour | Gauge | Signal |
| --- | --- | --- |
| Red | 24 AWG | 5 V power and LED_5V |
| Black | 24 AWG | Ground for power and lights |
| Red | 28 AWG | 3V3 to sensors |
| Black | 28 AWG | Ground to sensors |
| Blue | 28 AWG | SDA |
| Yellow | 28 AWG | SCL |
| Green | 28 AWG | LED DATA |
| White | 28 AWG | Anything else, like the service corner and on-board jumps |

The gauge tells the two reds apart. A mix-up does no harm: every sensor accepts up to 5 V. STEMMA QT cables already follow this scheme: red, black, blue and yellow.

## Main board layout

The board is roughly 40 × 35 mm. Hole positions are set in the housing stage. The plan below is the component side, as mounted, with the bottom edge facing the well:

```
                 top: antenna side
 ┌──────────────────────────────────────────┐
 │ ○                                      ○ │  ○ = M2 screw hole
 │   sensor pads: 3V3 GND SDA SCL  (A B C)  │
 │  ┌──────────────────┐   LED pads:        │
 │  │                  │   LED_5V GND DATA  │
 │  │  XIAO ESP32-C5   │   330 Ω  100 kΩ    │
 │  │  flat on Kapton  │   1N4001  10 µF    │
 │  │  U.FL → antenna  │                    │
 │  └──────────────────┘   100k 47k 100n    │
 │  470 100 100   1N5819  SA5.0A  PTC  47 µF│
 │ ○                                      ○ │
 │  LED  BTN      [ USB-C ]       SW tab    │
 └──────────────────────────────────────────┘
            bottom edge: recessed well
```

- **Soldering the XIAO:** run a short tinned wire up through the perfboard hole under each castellated edge pad, and solder it to the pad. Do all 14 pads, even unused ones, for strength.
- **Keep power and signal apart:** power parts sit along the bottom, and signal pads sit along the top and right.
- **Close the gaps:** fit the board's screws snug, so nothing flexes when the USB cable goes in.

## Build order and bench checks

Build and test one stage at a time. Disconnect USB before soldering.

1. **Power stage, without the XIAO.** Fit the USB-C, switch, fuse, TVS, capacitors, both diodes and the supply divider. Plug in a charger and check the expected voltages above. If 5V_SW reads 0 V with the switch on, the breakout is missing its CC resistors.
2. **XIAO.** Put Kapton on the board, then solder the XIAO. With wall power on, the 3V3 pad should read 3.3 V. Flash a test sketch through the XIAO's own USB port.
3. **Service corner.** Check that each status colour lights, and that the button reads LOW when pressed.
4. **Sensors, one run at a time.** After each run, an I²C scan should add that sensor's address: 0x68, then 0x10, then 0x64, then 0x59.
5. **Lights.** Connect the first plate, test it, then add each plate in turn. Test at low brightness.
6. **Antenna.** Check the Wi-Fi signal strength from where the device will hang.

## References

- [XIAO ESP32-C5 pin map](https://wiki.seeedstudio.com/xiao_esp32c5_getting_started/)
- [Arduino pin definitions for the XIAO ESP32-C5](https://github.com/espressif/arduino-esp32/blob/master/variants/XIAO_ESP32C5/pins_arduino.h)
- [Adafruit SGP41 guide](https://learn.adafruit.com/adafruit-sgp41-multi-pixel-gas-sensor-breakout)
- [Adafruit STCC4 + SHT41](https://www.adafruit.com/product/6478)
- [Adafruit VEML7700](https://www.adafruit.com/product/5378)
- [Adafruit DS3231](https://www.adafruit.com/product/5188)
