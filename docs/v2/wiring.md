[Clover](../../README.md) / [v2](README.md) / Wiring

# v2 wiring

**To build one, use the [building guide](Clover-building-guide.pdf) (PDF).** It shows every step with a picture, from the parts to the first logged feed, and explains how to solder and measure. It's made from the tables on this page.

This page is the reference: the parts and prices, the circuit, every hole and wire, and the checks.

> [!WARNING]
> **Nobody has built this yet.** The design was checked on paper, against data sheets and photos. Nothing has been soldered, powered or measured.
>
> **Don't leave it running unattended in a nursery until every [bench check](#bench-checks) passes.** Nobody has done them yet.
>
> **Clover is never a medical or safety monitor.** It doesn't detect smoke, gas or carbon monoxide. Keep your normal alarms.
>
> **Keep Clover and its whole cable at least 1 m (3 ft) from the crib,** with the cable in a cord cover.

**Contents:** [Rules](#four-rules) · [Parts](#parts) · [Start small](#start-small) · [Circuit](#circuit) · [Pin map](#pin-map) · [The board](#the-board) · [Build tables](#build) · [Bench checks](#bench-checks) · [If something is wrong](#if-something-is-wrong)

## Four rules

1. **One cable, one jack.** Clover is powered only through the XIAO's own USB-C jack. Never connect a second supply to the 5V pin or anywhere else. With two supplies, one can push current into the other, or into your computer.
2. **Unplug before you touch or solder.** There is no switch. If the cable is in, the board is live.
3. **Use orange wire for 5 V, and nothing else.** 5 V on a sensor wire can destroy the XIAO.
4. **Hole names are not pin names.** "Hole K5" is a place on the perfboard. "XIAO pin D4" is a pin on the controller, and it sits in hole K5.

## Parts

Prices are in US dollars, read from the shops' pages on 22 December 2026. Packs are counted at full price. **Sales tax and tools aren't included.**

| Build | Parts | With shipping | If you own a supply, wire and filament |
| --- | ---: | ---: | ---: |
| **Base:** lights, CO₂, temperature, humidity and room light | $115.23 | **$122.23** | **$97.35** |
| **Full:** plus air quality and the clock | $134.07 | **$148.07** | **$123.19** |

- **Shipping is an estimate:** $7 for each parcel from Adafruit and DFRobot, and none from Amazon, which is free above $35.
- **The base build uses two shops:** Adafruit ($43.19) and Amazon ($72.04, with $3 for the hardware shop).
- **The full build uses three.** The clock comes from DFRobot, so the CO₂ board does too, where it costs $5 less: 115.23 + 15.99 + 6.90 + 0.95 − 5.00 = 134.07.
- **Packs leave spares:** 9 fuses, over 80 screws and about 0.9 kg of filament. A second Clover, or a friend's, costs much less.

### Start small

The XIAO alone runs the whole app, on any USB-C phone charger. You don't have to solder anything for that: do [step 1](#1-test-the-xiao-on-its-own), then stand it out of a child's reach, on something that doesn't conduct. Clover has no lights and no room readings then, and the app leaves them out. The records stay when you add the rest later.

**The flowers and the clock need the housing.** The fuse can pass 100 °C and lies open without it, and nothing covers the coin cell. So don't use an open board with either of them in a nursery. An open board without them stays 1 m from the crib with its whole cable, out of reach, on something that doesn't conduct.

| Step | Adds | Total |
| --- | ---: | ---: |
| 1. The XIAO | 12.99 | **12.99** |
| 2. CO₂, temperature and humidity: the sensor, the perfboard, wire, resistors and capacitors | 33.30 | **46.29** |
| 3. The room light sensor and its cable | 6.20 | **52.49** |
| 4. The flowers: two Jewels, their chip and the fuses | 23.78 | **76.27** |
| 5. The housing: filament, screws and the cord cover | 30.22 | **106.49** |
| 6. A charger, if you don't have one | 8.74 | **115.23** |

### Base build

| Part | Qty | Price | Buy |
| --- | ---: | ---: | --- |
| Seeed XIAO ESP32-C5, with antenna and two 7-pin headers | 1 | 12.99 | [Amazon](https://www.amazon.com/dp/B0GWQ8K461), or [6.90 plus shipping from Seeed](https://www.seeedstudio.com/Seeed-Studio-XIAO-ESP32C5-p-6609.html). Amazon's page sells other XIAOs too: choose **ESP32C5, 1PCS**. |
| DFRobot SEN0678: CO₂, temperature, humidity | 1 | 19.90 | [Amazon](https://www.amazon.com/dp/B0H33G1MPK), or [14.90 plus shipping from DFRobot](https://www.dfrobot.com/product-3098.html) |
| NeoPixel Jewel, RGBW, 7 LEDs | 2 | 13.90 | Adafruit [2858](https://www.adafruit.com/product/2858), warm white, was sold out on 23 December. [2859](https://www.adafruit.com/product/2859), natural white, and [2860](https://www.adafruit.com/product/2860), cool white, cost and work the same. |
| VEML7700 light sensor, right-angle | 1 | 4.95 | [Adafruit 5378](https://www.adafruit.com/product/5378) |
| STEMMA QT cable, 300 mm, for the light sensor | 1 | 1.25 | [Adafruit 5384](https://www.adafruit.com/product/5384) |
| USB-C charger with its own cable: Raspberry Pi 15 W | 1 | 8.74 | [Adafruit 4298](https://www.adafruit.com/product/4298). Any good USB-C phone charger and cable will do. |
| 74AHCT14 chip, 14-pin DIP. It must say **AHCT**. | 1 | 0.95 | [Adafruit 3877](https://www.adafruit.com/product/3877) |
| Resettable fuse, XF025, 0.25 A, pack of 10 | 1 | 8.93 | [Amazon](https://www.amazon.com/dp/B093LBTGL6), with $2 delivery. It can take three weeks, so order it first. |
| Perfboard, 60 × 40 mm, pack of 3 | 1 | 2.50 | [Adafruit 4785](https://www.adafruit.com/product/4785) |
| Resistor packs: 330 Ω, 10 kΩ, 47 kΩ, 100 kΩ | 1 each | 3.20 | Adafruit [470 Ω](https://www.adafruit.com/product/2781) (it does the 330 Ω job), [10 kΩ](https://www.adafruit.com/product/2784), [47 kΩ](https://www.adafruit.com/product/2786), [100 kΩ](https://www.adafruit.com/product/2787) |
| Capacitor packs: 100 nF ceramic, and 100 µF 16 V | 1 each | 3.90 | Adafruit [100 nF](https://www.adafruit.com/product/753), [100 µF](https://www.adafruit.com/product/2193) |
| 26 AWG silicone wire, 2 m each: orange, black, white, blue | 1 each | 3.80 | Adafruit [orange](https://www.adafruit.com/product/1883), [black](https://www.adafruit.com/product/1881), [white](https://www.adafruit.com/product/1882), [blue](https://www.adafruit.com/product/1878) |
| M2 × 6 mm self-tapping screws, pack of 100. Clover uses 18. | 1 | 5.89 | [Amazon](https://www.amazon.com/dp/B0FJDKDFL6) |
| **White** PETG filament, 1 kg. Clover uses about 100 g. White alone can print every part. The pink planter and the green stems in the pictures each take one more roll. | 1 | 12.34 | [Amazon](https://www.amazon.com/dp/B0BZCXYF8G) |
| Cord cover | 1 | 8.99 | [Amazon](https://www.amazon.com/dp/B07D8WVJWF) |
| Two #8 wall screws with anchors, one cable tie up to 2.5 mm wide, a little black foam about 7 mm thick | - | 3.00 | Hardware shop. This is an allowance, not a price. |

### Add-ons

Every sensor is optional, and Clover works without any of them. The board has a place for each, so you can add one later.

| Part | Price | Buy |
| --- | ---: | --- |
| Air quality: a GY-SGP41 board, about 10 × 13 mm | 15.99 | [Amazon](https://www.amazon.com/dp/B0FR98V8YT) |
| Clock: DFRobot DFR0641, with a DS3231M | 6.90 | [DFRobot](https://www.dfrobot.com/product-1991.html) |
| CR1220 coin cell, for the clock | 0.95 | [Adafruit 380](https://www.adafruit.com/product/380) |
| NFC sticker that opens the app. Not in the totals. | 2.95 | [Adafruit 4032](https://www.adafruit.com/product/4032) |

### What each function costs

This is what you save by leaving it out.

| Function | Cost | Without it |
| --- | ---: | --- |
| Colour lights, with their chip and fuses | 23.78 | Clover is a room monitor. The status colours go too. |
| CO₂, temperature and humidity | 19.90, or 14.90 direct | All three readings go |
| Air quality | 15.99 | No VOC or NOx index |
| Room light | 6.20 | Only quiet hours dim the flowers |
| Clock | 7.85, plus a DFRobot parcel | The time comes from the internet or a phone. It is lost only when the power fails and neither is there. |

### If you can't get a part

| Part | Use instead | Take care |
| --- | --- | --- |
| RGBW Jewel | [2226](https://www.adafruit.com/product/2226), or a generic 23 mm board with 7 WS2812B LEDs | RGB only, so white is mixed. Set `"byteOrder": "GRB"` in `device.local.json`. A generic board needs two holes 19 mm apart to fit the housing. |
| XIAO ESP32-C5 | Nothing else | Its metal lid must say **XIAO-ESP32-C5**. Other XIAO boards have other pins. |
| SEN0678 | [Adafruit 6478](https://www.adafruit.com/product/6478), 27.50, for the electronics only | It doesn't fit the housing. Boards sold for "eCO₂" don't measure CO₂. |
| GY-SGP41 | Nothing cheaper | An **SGP40** looks the same and answers at the same address, but it won't work: `sensors` calls it faulty. |
| DFR0641 | Another DS3231 board, for the electronics only | **Not a ZS-042.** Many of those try to charge the coin cell, which can make it leak or burst. |
| XF025 fuse | Another 0.25 A **hold** resettable fuse with two legs 5.1 mm apart, no bigger than 7.4 × 12.7 mm | It must be rated for at least 6 V. A bigger one won't protect the lights. |

### Tools

Soldering iron with a fine tip and a sponge or brass wool to clean it, thin solder with flux inside (0.6 to 0.8 mm, for electronics), solder wick, tweezers or small pliers for the hot links, side cutters, wire strippers, eye protection, a multimeter that beeps for continuity, and a silver or white pen, because the perfboard is black. You also need a computer and a USB-C **data** cable, because the listed charger's cable doesn't come off. The bench checks also need a thermometer probe.

**For the housing:** a 3D printer or a printing service, a small cross-head screwdriver for the M2 screws, a 2.5 mm drill bit in case a corner hole of the perfboard is tight, and a drill and a screwdriver for the two wall screws.

## Circuit

```
phone charger ─ USB-C ─ XIAO ─ 5V pin ─┬─ 0.25 A fuse ─┬─ left flower ── right flower
                         │             │               └─ 74AHCT14 buffer
                         │             └─ 100 kΩ / 47 kΩ ─ D0, reads the supply
                         ├─ D7 ─ buffer ─ 330 Ω ─ light data
                         └─ 3V3, SDA, SCL, GND ─ CO₂ · light · air quality · clock
```

- **The charger does the protecting.** A good one limits its own current and shuts off in a short circuit.
- **The fuse guards the lights.** It sits right beside the 5V pin and heats up and closes almost completely if too much flows. Unplug for a few minutes and it recovers. It doesn't cover the short wire before it.
- **A tripped fuse can pass 100 °C.** It must stand clear of the plastic and of every wire. The housing leaves it room.
- **The firmware keeps the lights at 150 mA or less.** With Wi-Fi, all of Clover should take about 0.5 A at its peak. This is calculated, not measured.
- **The buffer** turns the XIAO's 3.3 V light signal into the 5 V one the Jewels need. The 10 kΩ resistor holds the signal still while the XIAO starts, so the lights stay dark.

### Pin map

| XIAO pin | Chip pin | Hole | Used for |
| --- | --- | --- | --- |
| D0 | GPIO1 | K1 | Supply sense: 100 kΩ from the 5V pin, 47 kΩ to ground. About 1.6 V. |
| D1 | GPIO0 | K2 | Free |
| D2 | GPIO25 | K3 | Leave unused. The chip reads it as it starts. |
| D3 | GPIO7 | K4 | Leave unused. The chip reads it as it starts. |
| D4 | GPIO23 | K5 | SDA, for every sensor |
| D5 | GPIO24 | K6 | SCL, for every sensor |
| D6 | GPIO11 | K7 | Leave unused. It carries the start-up log. |
| D7 | GPIO12 | E7 | Light data, through the buffer and 330 Ω |
| D8, D9, D10 | GPIO8, 9, 10 | E6, E5, E4 | Free |
| Boot button | GPIO28 | - | The service button, already on the XIAO |

## The board

Every part goes on the front. The back has only wires.

![Front of the perfboard, with every part and hole](images/wiring/front.svg)

The back is the front turned over like a page, so column A is on the right.

![Back of the perfboard, with every wire](images/wiring/back.svg)

These pictures and the tables below come from one list, in [`tools/v2_wiring.py`](../../tools/v2_wiring.py). The script stops if two circuits share a hole or a circuit isn't fully joined.

**Hole names are for the front.** Ignore the letters printed on the back: front column A is printed T there. The printed row numbers sit between two rows, and row 6 may say "08". So count up from the bottom row, which is 1.

<!-- holes: from tools/v2_wiring.py -->
| Part | Hole and pin |
| --- | --- |
| XIAO | **E1** 5V, **E2** GND, **E3** 3V3, **E4** D10 (no wire), **E5** D9 (no wire), **E6** D8 (no wire), **E7** D7, **K1** D0, **K2** D1 (no wire), **K3** D2 (no wire), **K4** D3 (no wire), **K5** D4, **K6** D5, **K7** D6 (no wire) |
| Fuse | **C1** either leg, **A1** either leg |
| 100 kΩ | **L1** either leg, **P1** either leg |
| 47 kΩ | **L2** either leg, **Q2** either leg |
| 100 nF | **L3** either leg, **N3** either leg |
| 10 kΩ | **E9** either leg, **A9** either leg |
| 330 Ω | **H9** either leg, **L9** either leg |
| 100 µF | **N9** long leg, +, **O9** striped side, - |
| 74AHCT14 | **E10** 1, **F10** 2, **G10** 3, **H10** 4, **I10** 5, **J10** 6 (no wire), **K10** 7, **K13** 8 (no wire), **J13** 9, **I13** 10, **H13** 11, **G13** 12, **F13** 13, **E13** 14 |
| 100 nF | **C13** either leg, **C11** either leg |
<!-- /holes -->

"Either leg" means the part works both ways round. For the others, direction matters.

## Build

**The [building guide](Clover-building-guide.pdf) has the steps in order, with pictures.** These are its tables, for looking things up. The guide is made from them, and a check stops if the two differ.

**Joints**

- **Some holes hold no part at first:** A12 to A14, and Q4 to T7. The link or wire lies flat across them, and the hole is filled with solder. Later the new wire's tinned end goes in from the front.
- **Bare ends** are about 2 mm long. Joints on the back are 2 mm high or less.
- A **link** is bare wire: a leg cut off a resistor. No wire of another circuit crosses one. `tools/v2_wiring.py` checks that.
- **Lengths** follow the drawn route, with a little spare. The route can differ. The two ends must match.
- **Keep clear:** 3 mm round each corner hole, for the screws, and the bare silver pads at the side edges.
- **Two parts can be the wrong way round.** The chip's notch points left, with pin 1 in E10. The 100 µF capacitor has its long leg in N9 and its stripe at O9. It can burst if it's reversed.
- **The fuse** lies flat, pointing up the board, about half a millimetre above it. Nothing may touch it.

<!-- later: from tools/v2_wiring.py -->
**Lights later?** Leave out the fuse, the 74AHCT14, the 10 kΩ and 330 Ω resistors, the 100 µF capacitor and the 100 nF one at C11. Skip links a, b and d to h, wires 2 to 9 and 16, and their holes in the checks. They all fit later with the XIAO in place.
<!-- /later -->

### 1. Test the XIAO on its own

Before anything is soldered, the XIAO gets Clover's program.

- **In a browser:** plug the XIAO into a computer, open Clover's [install page](firmware.md#the-install-page) there in Chrome or Edge, and follow it. **It isn't published yet,** so use the commands until it is. When it asks for the lights, choose *Not connected yet*.
- **With the commands,** which the sensors, the lights and the bench checks need too:
  1. Install [Python](https://www.python.org/downloads/) 3.10 or newer, [Node 24](https://nodejs.org) or newer, and the [Arduino CLI](https://arduino.github.io/arduino-cli/latest/installation/) or Arduino IDE 2. On Windows, type `py` instead of `python3`.
  2. [Download this project](https://github.com/matthewdowns/clover-nursery-companion/archive/refs/heads/v2.zip), unpack it and open a terminal in its folder.
  3. Plug in the XIAO. Run `python3 tools/v2.py setup`, then `python3 tools/v2.py upload --erase`. That clears the program a new XIAO comes with. If that first upload fails, repeat it with `--erase`: nothing is stored yet. **Leave `--erase` out from then on:** it erases Clover's records, settings, Wi-Fi network and update key too.
  4. Print the card for Clover's setup hotspot, `build/hotspot-card.html`. It has the password.
  5. Run `python3 tools/v2.py monitor` and type `status`. If it answers, the XIAO works.

The settings fit the listed parts. To change one, copy `device.example.json` to `device.local.json`, edit that and upload again. `"plates": []` means no lights. (If you keep a separate family folder, use its `device.json`.)

### 5 V and ground

![Back, wiring step 1](images/wiring/back-1.svg)

<!-- links-1: from tools/v2_wiring.py -->
| Link | Holes, in order | Carries |
| --- | --- | --- |
| a | E1, C1 | 5 V from the XIAO |
| b | C13, E13, F13 | 5 V after the fuse |
<!-- /links-1 -->

<!-- wires-1: from tools/v2_wiring.py -->
| Wire | From | To | Colour | Cut to about | Carries |
| ---: | --- | --- | --- | --- | --- |
| 1 | E1 | P1 | Orange | 45 mm | 5 V from the XIAO |
| 2 | A1 | C13 | Orange | 55 mm | 5 V after the fuse |
| 3 | C13 | A14 | Orange | 25 mm | 5 V after the fuse |
| 4 | E13 | N9 | Orange | 50 mm | 5 V after the fuse |
| 5 | E2 | A9 | Black | 45 mm | Ground |
| 6 | A9 | A12 | Black | 25 mm | Ground |
| 7 | A9 | C11 | Black | 30 mm | Ground |
| 8 | C11 | K10 | Black | 40 mm | Ground |
| 9 | K10 | O9 | Black | 30 mm | Ground |
| 10 | E2 | N3 | Black | 45 mm | Ground |
| 11 | N3 | Q2 | Black | 30 mm | Ground |
| 12 | Q2 | Q7 | Black | 30 mm | Ground |
<!-- /wires-1 -->

### Signals and sensor places

![Back, wiring step 2](images/wiring/back-2.svg)

<!-- links-2: from tools/v2_wiring.py -->
| Link | Holes, in order | Carries |
| --- | --- | --- |
| c | K1, L1, L2, L3 | Supply sense |
| d | E7, E9, E10 | Light data, 3.3 V |
| e | F10, G10 | Inside the buffer |
| f | H9, H10, I10 | Light data, 5 V |
| g | G13, H13 | Unused gate, held still |
| h | I13, J13 | Unused gate, held still |
| i | Q4, R4, S4, T4 | 3.3 V |
| j | Q5, R5, S5, T5 | SDA |
| k | Q6, R6, S6, T6 | SCL |
| l | Q7, R7, S7, T7 | Ground |
<!-- /links-2 -->

<!-- wires-2: from tools/v2_wiring.py -->
| Wire | From | To | Colour | Cut to about | Carries |
| ---: | --- | --- | --- | --- | --- |
| 13 | E3 | Q4 | White | 55 mm | 3.3 V |
| 14 | K5 | Q5 | Blue | 35 mm | SDA |
| 15 | K6 | Q6 | Blue | 35 mm | SCL |
| 16 | L9 | A13 | Blue | 55 mm | Light data, to the lights |
<!-- /wires-2 -->

### Meter checks before power

The XIAO is still off, and nothing is plugged in. **If anything is wrong, fix it and start again.**

**None of these may beep.** A short chirp from a capacitor is fine.

<!-- bridges: from tools/v2_wiring.py -->
| Holes | If they're joined |
| --- | --- |
| E1 and E2, E2 and E3 | The charger or the 3.3 V is shorted |
| E1 and E3 | 5 V destroys the XIAO and the sensors |
| E10 and F10 | 5 V reaches XIAO pin D7 and can destroy it |
| N9 and O9 | The lights' 5 V is shorted |
| F13 and G13, G10 and H10, H13 and I13, I10 and J10, J10 and K10, J13 and K13 | The chip overheats |
| A12 and A13, A13 and A14 | The lights stay dark |
| Q4 and Q5, Q5 and Q6, Q6 and Q7 | No sensor answers |
<!-- /bridges -->

**All of these should beep:**

<!-- beeps: from tools/v2_wiring.py -->
| From | To |
| --- | --- |
| E1 | C1, P1 |
| A1 | A14, C13, E13, F13, N9 |
| E2 | A9, A12, C11, K10, N3, O9, Q2, Q7 to T7 |
| E3 | Q4 to T4 |
| K5 | Q5 to T5 |
| K6 | Q6 to T6 |
| K1 | L1, L2, L3 |
| E7 | E9, E10 |
| F10 | G10 |
| H9 | H10, I10 |
| L9 | A13 |
| H13 | G13 |
| J13 | I13 |
<!-- /beeps -->

**In ohms,** with the red probe on the first hole and the black one on the second:

| Between | Reading |
| --- | --- |
| A1 and C1, the fuse | about 1 to 3 Ω |
| E7 and E2 | about 10 kΩ |
| H9 and L9 | the resistor you used, 220 to 470 Ω |
| E1 and K1 | about 100 kΩ after a minute. It climbs while the 100 µF capacitor fills. |
| K1 and E2 | about 47 kΩ after a minute, the same way |

### First power

The XIAO is on its pins, with its jack pointing down and the pin called **VBUS** in E1. The lights and sensors aren't connected yet. The black probe is on **T7**: it's ground too, and 18 mm from the nearest 5 V. E2, beside E1 and E3, is where a slip shorts the charger.

| Red probe on | Reading |
| --- | --- |
| E1, the XIAO's 5 V | 4.75 to 5.5 V |
| A14, after the fuse | the same, or a hair less |
| E3 | about 3.3 V |
| K1, supply sense | about 1.6 V |
| A13, light data | near 0 V |

**Don't go on unless every reading matches.** [If something is wrong](#if-something-is-wrong) says where to look.

### Sensors

<!-- sensors: from tools/v2_wiring.py -->
| Column | For | Row 4: 3V3 | Row 5: SDA | Row 6: SCL | Row 7: GND |
| --- | --- | --- | --- | --- | --- |
| Q | CO₂, temperature and humidity | **Q4** | **Q5** | **Q6** | **Q7** |
| R | Room light | **R4** | **R5** | **R6** | **R7** |
| S | Air quality | **S4** | **S5** | **S6** | **S7** |
| T | Clock | **T4** | **T5** | **T6** | **T7** |
<!-- /sensors -->

The order of the wires is **not the same on each board.** Read the name printed at each hole.

| Sensor | Prepare | 3V3 | SDA | SCL | GND | Cut to about |
| --- | --- | --- | --- | --- | --- | --- |
| CO₂, SEN0678 | Leave both small switches **off**. Cut the four black sockets off its cable and keep the white plug. | red | green | blue | black | 180 mm, with the plug |
| Light, 5378 | Cut the QT cable, and keep one plug | red | blue | yellow | black | 150 mm, with the plug |
| Air, GY-SGP41 | Solder wires straight to the board. Its holes are marked on the chip's side: VIN, GND, SCL, SDA. | white, to VIN | blue | blue | black | 90 mm |
| Clock, DFR0641 | Solder wires straight to the board. Don't fit its header. The first four holes are VCC, GND, SCL, SDA. | white, to VCC | blue | blue | black | 90 mm |

- **Cable colours can change between batches.** Check each one against the name on its board with the meter.
- **SDA and SCL are both blue** on the last two. Finish both ends of one before you start the other.
- **In ohms,** from Q4 to Q5 and from Q4 to Q6: about **4.7 kΩ** with the first sensor, then **2.4 kΩ**, **1.9 kΩ** and **1.6 kΩ**, as each board adds its own resistors.
- **Without the light sensor** they are about 3.1 kΩ with the first extra and 2.4 kΩ with both.
- **On the bus,** `i2c scan` in the monitor lists each one:

| Address | Part |
| --- | --- |
| `0x64` | CO₂. Its temperature sensor has no address of its own here. |
| `0x10` | Light |
| `0x59` | Air quality |
| `0x68` | Clock |

**Coin cell:** it goes in just before the clock is screwed down, with its + side showing. **A child who swallows one can die within hours.** In the housing it is trapped behind the clock board: a screw holds the planter, and two more hold the board. Keep spares locked away.

### Lights

Left and right are as seen from the front.

| From | To | Wire | Cut to about |
| --- | --- | --- | --- |
| Hole **A14**, 5 V | Left Jewel **PWR** | Orange | 80 mm |
| Hole **A13**, data | Left Jewel **IN** | Blue | 80 mm |
| Hole **A12**, ground | Left Jewel **GND** | Black | 80 mm |
| Left Jewel **PWR** | Right Jewel **PWR** | Orange | 60 mm |
| Left Jewel **OUT** | Right Jewel **IN** | Blue | 60 mm |
| Left Jewel **GND** | Right Jewel **GND** | Black | 60 mm |

- **A Jewel's back has longer names:** PWR is **5V DC Power**, IN is **Data Input** and OUT is **Data Out**. The guide's picture has them where Adafruit's [board files](https://github.com/adafruit/Adafruit-NeoPixel-Jewel-7) put them.
- **Both orange wires share the left Jewel's PWR hole.** It has two GND holes, one for each black wire. One of them is right beside Data Out.
- **`lights test`** in the monitor shows the left flower's middle light in red, green, blue and white, then its ring, then the same on the right. If the colours are in the wrong order, change `byteOrder` in the settings.

### Housing

[Put it together](../../hardware/v2/README.md#put-it-together) says where each part goes.

**Antenna:** use the small one that comes with the XIAO. It's marked 2.4G, but [covers 5 GHz too](https://files.seeedstudio.com/Bazaar/product_pdf/318020748.pdf).

## The Boot button

With the planter off, the printed key marked **BOOT** presses the XIAO's own Boot button.

| Press | Result |
| --- | --- |
| Short | The flowers show the status for 5 seconds |
| Hold for 10 seconds | The setup hotspot starts. One flower turns blue after 5 seconds: release the button then to cancel. |
| Hold **while plugging in** | USB download mode, the rescue route below |

| Flowers | Meaning |
| --- | --- |
| Both green | No problems found |
| Both blue | The setup hotspot is on |
| Both red | The power is weak |
| One red | A sensor or the clock stopped answering |
| Both amber | Wi-Fi is weak or disconnected |
| Both purple | The clock's cell is dead, or it lost the time |

**Rescue.** If an update leaves Clover unable to start, hold Boot while you plug it into the computer, then release it and open the install page, or run `python3 tools/v2.py upload`. Both keep your records. Unplug it and plug it in again to leave this mode. The listed charger's cable doesn't fit a computer: cut its cable tie and use your data cable.

## Bench checks

These decide whether a build can be trusted. **All of them must pass before Clover runs unattended.** None has been done yet, by anyone.

Three of them use a separate program, the **bench test**. It can force the lights past their cap, which the normal firmware never does.

> [!WARNING]
> **Never leave the bench test on a Clover in use.** Stay with every run, and put the normal firmware back when you finish. The bench test has only been compiled and tested on a computer. It has never run on a real board.

### Start the bench test

1. Save your home Wi-Fi with the normal firmware first. The bench test uses the same network, and keeps your records and settings.
2. Plug the XIAO into the computer and run `python3 tools/v2.py bench`. The lights stay dark.
3. Unplug it, and plug it into **the wall charger and cable you will really use**.
4. On a computer on the same Wi-Fi, run `python3 tools/v2.py bench --wifi`. Without home Wi-Fi, join Clover's setup hotspot, with the password on its card, and add `--address 192.168.71.1`. The supply check does need home Wi-Fi.
5. Type `status`. It shows the supply voltage and why Clover last restarted.

`python3 tools/v2.py monitor` opens the same console over USB, for a first look.

| Type | What it does | Stops by itself after |
| --- | --- | --- |
| `help`, `status` | The commands. The voltage now, and the lowest seen. | - |
| `fuse` | Every LED fully on. **Only on the wall charger.** | 1 minute |
| `red`, `green`, `blue` or `white` | One colour fully on, about 0.25 A | 10 minutes |
| `cap` | Steady at the normal 150 mA cap | 75 minutes |
| `supply` | The same, with heavy Wi-Fi traffic | 10 minutes |
| `off` | Lights off | - |
| `band 5`, `band 2.4`, `band auto` | Which Wi-Fi to use, until the next restart. The Wi-Fi console closes, so open it again. | - |

- **Every run asks first.** Type `yes` within 30 seconds to start it.
- **To stop a run,** press Enter, press the Boot button, or unplug.
- **Over Wi-Fi, a run also stops** if the console closes or the computer sleeps. Keep the computer awake. Over USB, closing the console doesn't stop it.
- **The voltage is printed every second,** and the lowest one at the end. It is only a guide: it misses short dips.
- **After any restart the lights stay dark.** A run that ends early because Clover restarted has failed, whatever `status` gives as the last reset: `brownout` if the 3.3 V sagged, or `power on` if the 5 V was gone for a moment.

### The checks

| Check | How | Pass |
| --- | --- | --- |
| **Fuse** | Bench test on the wall charger, board on the bench: `fuse`, then `yes`. Stay with it. Don't touch the fuse. | Within the minute the lights go out, or sink to a faint glow, while the console keeps counting. After a few minutes unplugged, `cap` lights them again. |
| **Supply at full load** | Bench test on the wall charger: `supply`, then `yes`. If the router has 5 GHz and `status` says 2.4, type `band 5` first and open the console again. | It runs for all 600 seconds and stops with `time limit`. The lowest supply is **4.75 V** or more. |
| **One hour at the cap** | Bench test, in the finished housing, with the arch and the planter on: `cap`, then `yes`. Tape the probe where the outside feels warmest. | **45 °C or less** after an hour, and no longer rising |
| **Dark start** | Normal firmware. Plug in 20 times, five seconds apart. | No flash, not even a short one |
| **Wi-Fi** | Normal firmware: `wifi`, where Clover will hang, before and after it goes in the housing | About as strong as the bare board |
| **Temperature** | Normal firmware, next to a good thermometer, after an hour | A steady difference of 1.5 °C or less. If it's off, the app corrects it: *More*, *Settings*, *Room and lights*, *Temperature on another thermometer*. |
| **CO₂** | Normal firmware. After settling for 12 hours, next to an open window. | Believable for outdoor air, about 430 ppm |
| **Light sensor** | Normal firmware: `sensors`, in a dark and a lit room, with the flowers on and off | It can tell them apart, with the flowers on too |

**If the lights are still bright when `fuse` stops by itself, the fuse has failed.** Look for a bridge from A1 to C1, check that the fuse says XF025, and test another one from the pack. If that fails too, don't use the build. A tripped fuse lets a little current through, so they may glow faintly. If the console stops too, the charger gave up before the fuse did: that isn't a pass either.

**To go back to the normal firmware,** plug the XIAO into the computer and run `python3 tools/v2.py upload`. Then `python3 tools/v2.py monitor` and `status` must show Clover's version, not the bench test.

**To light the flowers with the normal firmware,** type `lights colour 255 255 255 255` from a computer, or use [`POST lights`](api.md#lights) on the wall charger. Do it in a lit room, outside quiet hours, or the night limit holds them down.

**If the supply falls below 4.75 V,** try a better charger or a shorter cable. Then use 2.4 GHz only (in the app: *More*, *Settings*, *Status and restart*, *Wi-Fi*), or lower `capMilliamps`, build and flash the bench test again, and repeat the check. (`band 2.4` tests 2.4 GHz.) The XIAO's power chip may disconnect the 5 V at up to about 4.7 V, and Clover would restart.

**What the fuse can't catch.** If a fault leaves only one colour fully on, that takes about 0.25 A, and the fuse may never trip. That is about 1.2 W, shared between the flowers. `red`, `green`, `blue` and `white` in the bench test show how warm that gets.

Unplug at once if anything smells, softens or changes shape, or if the outside gets warmer than 45 °C. That limit is our own margin, not a safety standard.

### A check for the project itself

**The supply, with an oscilloscope.** The supply check above notices a dip only if Clover restarts, or if it lasts long enough for a reading ten times a second. Nobody who builds one Clover needs more: a dip makes Clover restart, and it isn't a hazard. The records are saved, the lights start dark, and the app says that the power is low. The project still wants to know how close a good charger comes to the limit.

- Bench test on the wall charger, on 5 GHz: `band 5`, open the console again, then `supply` and `yes`.
- Probe tip on E1, its ground clip on a wire in T7. DC, 1 V a division, single trigger on a falling edge at 4.75 V, for the 10 minutes.
- **Pass:** it never triggers.

## If something is wrong

Unplug first, every time.

| What you see | Look at |
| --- | --- |
| Nothing at all | The flowers start dark. Press Boot once: they should light for 5 seconds. If they don't, try another charger and cable. E1 should read about 5 V. If it reads 0 V, look for a bridge at E1 and E2, and check that the XIAO isn't turned round. |
| The computer doesn't see the XIAO | Use a data cable, not a charge-only one. Then try the rescue route above. |
| 5 V at E1, but little or none at A14 | The fuse has tripped or a joint is open. Leave it unplugged for a few minutes. If it trips again, look for a short at A12 to A14, N9 and O9, or on a Jewel, and for a chip or a 100 µF capacitor that is turned round. |
| A wrong reading at E3, K1 or A13 | E3: a bridge at E2 and E3. K1: the 100 kΩ and 47 kΩ resistors may be swapped. A13: links d, e and f. |
| The lights never light | `lights` shows what they should be doing. Check A13 to the left Jewel's **IN**, not OUT. Check that the chip's notch points left and that it says AHCT. |
| Only the left flower lights | Left **OUT** to right **IN** |
| Wrong colours, or some LEDs odd | The other type of lights on the install page, or `byteOrder`: `GRBW` for the listed Jewels, `GRB` for RGB boards |
| The lights are always dim | `lights` names the limit. A dark room, quiet hours or a weak charger all lower it. |
| One sensor missing from `i2c scan` | Its four wires. SDA and SCL are easy to swap. |
| CO₂ at the wrong address | Both small switches on its board must be off |
| Air quality answers, but is faulty | It may be an SGP40, which looks the same |
| No sensor answers | 3.3 V at Q4, and no bridge from Q5 to Q6. Disconnect the last one you added. |
| Each sensor worked when you added it, but all four together fail or drop out now and then | Together their resistors ask the chips for 3.3 mA, and the chips only promise 3. This is calculated, and nobody has seen it yet. To test it, pull the light sensor's plug: the other three should be steady. The simplest cure is to leave the clock off. To keep it, take out the coin cell and remove two resistors. On the chip's side of the clock board, four tiny black ones stand in a line beside the holes ([photo](https://dfimg.dfrobot.com/enshop/DFR0641/DFR0641_Main_01.jpg)). Remove the two marked **103**, at the VCC end: melt solder over both ends of one and push it off. The two marked **104** stay. Q4 to Q5 and Q4 to Q6 then read 1.9 kΩ again. If yours are marked differently, leave the clock off. |
| Clover restarts when the lights or Wi-Fi work hard | `power`. Then the charger, the cable, and the joints at E1 and E2. |
| Weak Wi-Fi | The antenna's plug, and whether its lead lies along the light wires |

## Sources

- XIAO: [pin map](https://wiki.seeedstudio.com/xiao_esp32c5_getting_started/), [power chip (TPS2116)](https://www.ti.com/lit/ds/symlink/tps2116.pdf) and [load switch (TPS22916)](https://www.ti.com/lit/ds/symlink/tps22916.pdf)
- Sensors: [SEN0678](https://www.dfrobot.com/product-3098.html) and [DFR0641](https://www.dfrobot.com/product-1991.html). The GY-SGP41 has no data sheet of its own. Its pins and size were read from the seller's photos.
- [74AHCT14](https://www.ti.com/lit/ds/symlink/sn74ahct14.pdf) and [the original of the fuse, RXEF025](https://assets.rs-online.com/v1698748464/Datasheets/47799923a3fa9c3dacd9b89a8b65e886.pdf)
- [Crib and cord safety, from the CPSC](https://www.cpsc.gov/s3fs-public/5066.pdf)
