[Clover](../../README.md) / [v2 design](README.md) / Wiring

# v2 wiring

This guide builds Clover v2's main board on a ready-made perfboard. You need to be able to solder neatly and use a multimeter. Work through it in order.

> [!WARNING]
> **Nobody has built this yet.** The design was checked on paper, against datasheets and photos. Nothing has been soldered, powered or measured.
>
> **Don't leave it running unattended in a nursery until every [bench check](#bench-checks) passes.** Two of those checks need a test program that doesn't exist yet, so today no build can pass.
>
> **Clover doesn't detect smoke, gas or carbon monoxide.** Keep your normal alarms.

**Contents:** [Rules](#four-rules) · [Parts](#parts) · [Circuit](#circuit) · [Pictures](#the-board) · [Build](#build) · [First power](#6-first-wall-power) · [Bench checks](#bench-checks) · [Custom board](#custom-circuit-board)

## Four rules

1. **Never connect a computer while the wall cable is powered.** Unplug the wall cable first, every time. The XIAO's USB jack only blocks backward current above about 0.5 A. Below that, the wall supply can push current into your computer's port and damage it. The other way round is safe: with the wall cable out, a computer powers only the XIAO and sensors.
2. **Unplug the wall cable before you touch or solder the board.** The slide switch isn't enough, because the jack and fuse stay live.
3. **Use orange wire for 5 V, and nothing else.** 5 V on a sensor wire can destroy the XIAO.
4. **Hole names are not pin names.** "Hole D7" is a place on the perfboard. "XIAO pin D7" is a pin on the controller, and it sits in hole M8.

## Parts

Prices are in US dollars, checked on 22 December 2026. **Tax, shipping and tools aren't included.** You will order from at least four shops, so shipping can cost more than any saving on parts. Packs are counted at full price.

| Build | Parts total |
| --- | ---: |
| **Essential:** CO₂, temperature, humidity and two flower lights | **$111.42** |
| **Recommended:** plus the room light sensor | **$117.87** |
| **Recommended, plus the SGP41** air-quality sensor (out of stock when checked) | **$139.07** |
| **Everything:** plus one NFC sticker | **$142.02** |

About $20 of each total is an **allowance**: our estimate, not a price from a shop. Those lines are marked.

### Essential

| Part | Qty | Price | Buy |
| --- | ---: | ---: | --- |
| Seeed XIAO ESP32-C5, with antenna and header pins | 1 | 6.90 | [Seeed](https://www.seeedstudio.com/Seeed-Studio-XIAO-ESP32C5-p-6609.html) |
| STCC4 + SHT41 sensor board: CO₂, temperature, humidity | 1 | 27.50 | [Adafruit 6478](https://www.adafruit.com/product/6478) |
| NeoPixel Jewel, warm-white RGBW, 7 LEDs | 2 | 13.90 | [Adafruit 2858](https://www.adafruit.com/product/2858). 14 left when checked. [2859](https://www.adafruit.com/product/2859), natural white, costs the same. |
| Raspberry Pi 15 W USB-C supply, 5.1 V | 1 | 8.74 | [Adafruit 4298](https://www.adafruit.com/product/4298) |
| Perfboard, 60 × 40 mm, pack of three | 1 | 2.50 | [Adafruit 4785](https://www.adafruit.com/product/4785) |
| USB-C jack board with its 5.1 kΩ resistors | 1 | 2.95 | [Adafruit 6050](https://www.adafruit.com/product/6050) |
| Slide switch board | 1 | 4.49 | [Pololu 2810](https://www.pololu.com/product/2810). Stock is rationed. |
| Ideal diode board | 1 | 3.79 | [Pololu 5382](https://www.pololu.com/product/5382) |
| Header pins, one strip of 40, for the diode board | 1 | 0.95 | [Pololu 965](https://www.pololu.com/product/965) |
| 74AHCT14 chip, 14-pin DIP. It must say **AHCT**. | 1 | 0.95 | [Adafruit 3877](https://www.adafruit.com/product/3877) |
| Slim two-pin button, pack of five | 1 | 2.09 | [Pololu 1400](https://www.pololu.com/product/1400) |
| 5 mm RGB LED, diffused, common cathode | 1 | 2.30 | [SparkFun COM-09264](https://www.sparkfun.com/led-rgb-diffused-common-cathode.html) |
| 3-pin JST-PH cable pair, for the lights | 1 | 0.95 | [Adafruit 5087](https://www.adafruit.com/product/5087) |
| 26 AWG silicone wire, 2 m each of six colours | 6 | 5.70 | Adafruit [orange](https://www.adafruit.com/product/1883), [black](https://www.adafruit.com/product/1881), [white](https://www.adafruit.com/product/1882), [blue](https://www.adafruit.com/product/1878), [gray](https://www.adafruit.com/product/1884), [green](https://www.adafruit.com/product/1880) |
| STEMMA QT cable, 300 mm, to cut in half | 1 | 1.25 | [Adafruit 5384](https://www.adafruit.com/product/5384) |
| M3 heat-set inserts, pack of 50 (the housing uses one) | 1 | 5.95 | [Adafruit 4256](https://www.adafruit.com/product/4256) |
| MF-R110 resettable fuse | 1 | 0.45 | Allowance |
| SA5.0A surge diode | 1 | 0.62 | Allowance |
| Resistors, ¼ W or smaller: one each of 47 kΩ, 100 kΩ, 10 kΩ, 470 Ω and 330 Ω, and two of 100 Ω. Capacitors: two 100 nF ceramic, and one 47 µF electrolytic rated 16 V, about 5 × 11 mm. | - | 1.00 | Allowance |
| Kapton tape and heat-shrink | - | 2.00 | Allowance |
| M2 inserts and screws, one M3 × 12 screw, two #8 wall screws with anchors | - | 4.00 | Allowance |
| Cord cover | 1 | 7.94 | Allowance |
| Printer filament | - | 4.50 | Allowance |

**The button:** we couldn't confirm a suitable single button, so this is a pack of five instead of the 20-pack in the earlier plan ([Adafruit 1489](https://www.adafruit.com/product/1489), $4.95). Pololu doesn't list its exact size. Measure it when it arrives: the body should be close to 6 × 3.5 mm.

### Add-ons

| Part | Price | Buy |
| --- | ---: | --- |
| VEML7700 light sensor, right-angle | 4.95 | [Adafruit 5378](https://www.adafruit.com/product/5378) |
| 50 mm QT cable, which joins it to the STCC4 | 1.50 | [SparkFun](https://www.sparkfun.com/flexible-qwiic-cable-50mm.html) |
| SGP41 air-quality sensor. Don't buy an SGP40 instead: the firmware can't use it. | 19.95 | [Adafruit 6455](https://www.adafruit.com/product/6455), out of stock |
| A second 300 mm QT cable, for the SGP41 | 1.25 | [Adafruit 5384](https://www.adafruit.com/product/5384) |
| NFC sticker | 2.95 | [Adafruit 4032](https://www.adafruit.com/product/4032) |

**If you can't get the Pololu 5382:** a 1N5819 diode can replace it, but it wastes about 0.3 V. You must then use 2.4 GHz Wi-Fi only and set the light cap to about 110 mA. This guide's pictures don't cover that build.

### Tools

Temperature-controlled soldering iron, thin solder, side cutters, wire strippers, eye protection, a pen that marks circuit boards, and a multimeter that beeps for continuity. You also need a 3 V coin cell to test the LED. The bench checks need an oscilloscope, a USB-C power meter and a thermometer probe. A makerspace may lend you those.

## Circuit

```
wall supply ─ USB-C jack ─ fuse ─ switch ─┬─ switched 5 V ─┬─ lights
             (6050)     (MF-R110) (2810)  │                ├─ 74AHCT14 buffer
                                          │                ├─ 47 µF and SA5.0A, to ground
                                          │                └─ 100 kΩ ─┬─ 47 kΩ ─ ground
                                          │                           └─ XIAO D0 (supply sense)
                                          └─ diode board (5382) ─ XIAO 5V

XIAO D7 ─┬─ 74AHCT14, two gates ─ 330 Ω ─ left Jewel ─ right Jewel
         └─ 10 kΩ ─ ground

XIAO 3V3, GND, D4, D5 ─ sensor lead ─ light sensor ─ CO₂ sensor ─ SGP41
XIAO D8, D9, D10 ─ 470 Ω, 100 Ω, 100 Ω ─ status light ─ ground
XIAO D1 ─ button ─ ground
```

- **The fuse** limits a short circuit and resets itself when it cools. It **won't** trip if the lights stick fully on. That is why there is a [heat test](#one-hour-heat-test).
- **The diode board** lets wall power reach the XIAO, and stops a computer from powering the lights or the wall jack.
- **The 74AHCT14** raises the XIAO's 3.3 V data signal to the 5 V the lights need. The 10 kΩ resistor keeps them dark during start-up.
- **The SA5.0A** only softens short voltage spikes. It doesn't protect against a faulty charger, so use the supply on the list.

### Pin map

| XIAO pin | GPIO | Hole | Use |
| --- | ---: | --- | --- |
| D0 | 1 | S14 | Supply sense. Reads about 1.63 V at 5.1 V. |
| D1 | 0 | R14 | Button to ground, with the XIAO's internal pull-up |
| D2, D3 | 25, 7 | Q14, P14 | Leave free: they affect start-up |
| D4 | 23 | O14 | Sensors, SDA |
| D5 | 24 | N14 | Sensors, SCL |
| D6 | 11 | M14 | Leave free: it prints start-up messages |
| D7 | 12 | M8 | Light data |
| D8 | 8 | N8 | Status light, red, through 470 Ω |
| D9 | 9 | O8 | Status light, green, through 100 Ω |
| D10 | 10 | P8 | Status light, blue, through 100 Ω |
| 3V3 | - | Q8 | 3.3 V out to the sensors |
| GND | - | R8 | Ground |
| 5V | - | S8 | 5 V in, from the diode board |

Don't connect anything to the pads under the XIAO. GPIO 2, 3, 7, 25, 26, 27 and 28 affect start-up.

## The board

> [!IMPORTANT]
> **Hole names are for the front. Ignore the letters printed on the back:** they run the other way, so front A is back T. Count rows from the bottom, because row 6 may be printed "08". Before soldering, mark A, T, 1 and 14 on the back with a pen.

The cable side is always the bottom. On the front, column A is on the left. On the back, column A is on the **right**.

These pictures and every table of holes and wires come from one list, in [`tools/v2_wiring.py`](../../tools/v2_wiring.py). The script stops if two nets share a hole or a net isn't fully joined.

### Front

![Front of the perfboard, with every part and hole named](images/wiring/front.svg)

### Back

![Back of the perfboard, mirrored, with all 40 numbered wires](images/wiring/back.svg)

Each build step below repeats this view with only its own wires. The 3.3 V wire is white, but it is drawn as a dotted pink line so that you can see it.

### Holes for every part

<!-- holes: from tools/v2_wiring.py -->
| Part | Hole and pin |
| --- | --- |
| USB-C jack | **E4** GND, **F4** VBUS, **G4** SBU2 (no wire), **H4** CC1 (no wire), **I4** D- (no wire), **J4** D+ (no wire), **K4** SBU1 (no wire), **L4** CC2 (no wire) |
| Fuse | **K8** either leg, **K6** either leg |
| Switch, on the back | **M5** VIN, **M4** VIN, **M3** GND, **R5** VOUT, **R4** VOUT, **R3** GND |
| Diode board | **S2** IN, **S6** OUT, **T2** GND, **T6** GND |
| XIAO | **S8** 5V, **R8** GND, **Q8** 3V3, **P8** D10, **O8** D9, **N8** D8, **M8** D7, **S14** D0, **R14** D1, **Q14** D2 (no wire), **P14** D3 (no wire), **O14** D4, **N14** D5, **M14** D6 (no wire) |
| Status light | **N6** red, **O6** longest leg, **P6** green, **Q6** blue |
| Button | **B2** either leg, **D2** other leg |
| 47 µF | **A8** long leg, +, **B8** striped side, - |
| SA5.0A | **H10** banded end, **C10** plain end |
| 100k | **D9** either leg, **D7** either leg |
| 47k | **C7** either leg, **C9** either leg |
| 74AHCT14 | **J14** 1, **I14** 2 (no wire), **H14** 3, **G14** 4 (no wire), **F14** 5, **E14** 6 (no wire), **D14** 7, **D11** 8 (no wire), **E11** 9, **F11** 10, **G11** 11, **H11** 12, **I11** 13, **J11** 14 |
| 10k | **I10** either leg, **K10** either leg |
| 330 | **B10** either leg, **B12** either leg |
<!-- /holes -->

"Either leg" means the part works both ways round. For everything else, direction matters.

## Build

**How to make the joints**

- The perfboard has no tracks. Its holes only connect where you add a wire.
- Solder the part's pin first. Then lay the stripped end of the wire against the pin on the back and solder it there.
- Strip only about 2 mm. Bare wire that sticks out can touch the next joint.
- For a **bare link** between neighbouring holes, use a leg you cut off a resistor.
- Cutting lengths in the tables follow the drawn route, with a little spare. Test each length before you strip it. The route can differ a little, but both ends must match the table.
- Keep wires off the four corner holes and at least 3 mm away from them. The board sits on posts there.
- The side edges of the board have bare silver pads. Don't let solder run onto them from holes A8 to A14.
- After each wire, check with the meter that its two **pins** beep together.

### 1. Test the XIAO and LED on their own

1. Click the antenna onto the XIAO's small round socket. See [Antenna](#antenna).
2. Nothing else is connected yet, so a computer is safe. Make a file called `device.local.json` in the main Clover folder, next to `device.example.json`. (If you keep a separate family folder, use its `device.json`.) Put this in it:

   ```json
   {
     "lights": { "plates": [1, 6, 1, 6], "milliampsPerChannel": 18, "capMilliamps": 250 },
     "network": { "hotspotPassword": "choose-your-own" }
   }
   ```

   The example file shows the other settings, such as your time zone.
3. Plug the XIAO into the computer and run `python3 tools/v2.py setup`, then `python3 tools/v2.py upload`.
4. Run `python3 tools/v2.py monitor` and type `status`. If it answers, the XIAO works. Unplug it.
5. Find the LED's legs with the coin cell. Hold the **longest** leg to the cell's negative side, and touch each other leg briefly to the positive side. With the lens pointing down and the legs up, the order from left to right should be red, longest, green, blue. If yours differs, go by colour and not by position.

### 2. Prepare the board

1. Mark **A, T, 1 and 14** on the back with a pen. From the back, A is on the right and T is on the left.
2. **Dry fit.** Place every part without solder and compare it with the front picture. Check that the parts sit inside their outlines and the switch's lever is at the bottom edge.
3. **Test one hole.** With the meter, check that the silver ring on the front of an empty hole beeps with the ring on its back. The switch step relies on this. If it doesn't beep, stop: this board needs a different method for the switch.

### 3. Solder the low parts on the front

Push each part in from the front and solder it on the back. **Don't fit the switch, diode board, status light or XIAO yet.**

1. **Resistors:** 330 Ω, 100 kΩ, 47 kΩ and 10 kΩ. Check each value with the meter first. Save the cut-off legs for links.
2. **SA5.0A:** the banded end goes in **H10**.
3. **74AHCT14:** the notch points **right**, towards the XIAO. Pin 1 is in J14.
4. **Fuse:** in K8 and K6, lying flat to the left.
5. **USB-C jack:** put Kapton tape on the perfboard under it. Its labels face you and the jack points down, level with the board's edge. Fix it with short pieces of cut-off leg through all eight pads, for strength. Only E4 and F4 get wires.
6. **47 µF capacitor:** the long leg (+) goes in **A8** and the striped side (−) in **B8**. Lay it down over the board. The wrong way round, it can burst.
7. **Button:** its legs are short and don't quite match the holes. Solder a cut-off resistor leg to each one. Lay the button on its side with the plunger pointing down, and put the wires through B2 and D2. The meter should beep only while you press it.
8. **Leads.** Cut the QT cable in half. Cut one half of the light cable pair to about 100 mm. Pass the bare ends through from the front, as below. Tape over the loose plugs for now. **Two of these wires are red:** wrap orange tape or heat-shrink on the light lead's red wire now, because it carries 5 V.

<!-- leads: from tools/v2_wiring.py -->
| Lead | Hole | Lead colour | Carries |
| --- | --- | --- | --- |
| Sensor lead | **A9** | Black | Ground |
| Sensor lead | **B9** | Red | 3.3 V |
| Sensor lead | **A10** | Blue | SDA |
| Sensor lead | **A11** | Yellow | SCL |
| Light lead | **A12** | Yellow | Light data, to the lights |
| Light lead | **A13** | Black | Ground |
| Light lead | **A14** | Red | Switched 5 V |
<!-- /leads -->

Cable colours can change between batches. Check with the meter that the light lead's **middle** wire is ground before you rely on colour.

### 4. Fit the switch, then the diode board

The order matters. The switch hides its own holes, and the diode board half covers three of the switch's joints.

![Back, wiring step 1](images/wiring/back-1.svg)

<!-- wires-1: from tools/v2_wiring.py -->
| Wire | From | To | Colour | Cut to about | Carries |
| ---: | --- | --- | --- | --- | --- |
| 1 | M5 | M4 | - | bare link | 5 V after the fuse |
| 2 | M5 | K6 | Orange | 25 mm | 5 V after the fuse |
| 3 | M3 | E4 | Black | 40 mm | Ground |
| 4 | M3 | K10 | Black | 40 mm | Ground |
| 5 | R5 | R4 | - | bare link | Switched 5 V |
| 6 | R5 | J11 | Orange | 55 mm | Switched 5 V |
| 7 | R4 | S2 | Orange | 25 mm | Switched 5 V |
| 8 | R3 | T2 | Black | 25 mm | Ground |
<!-- /wires-1 -->

1. **Wires first.** On the back, solder wires 1 to 8 to the silver rings at M3, M4, M5, R3, R4 and R5. Solder them **beside** the holes and **keep the holes open**. Lead each wire outwards or upwards, never across the space where the switch goes.
2. Solder the far ends at K6, E4, K10 and J11. Leave the ends for S2 and T2 loose, and tape them.
3. **Prepare the switch.** Solder its header pins on so they stick out of the side **with** the components. Use only the six pins that match M3 to M5 and R3 to R5.
4. **Fit the switch from the back.** Its components face the perfboard, and the black plastic of the pins keeps the two apart. The lever is at the bottom. VIN goes to **M4 and M5**, VOUT to **R4 and R5**, and GND to **M3 and R3**. Read the printed names before you solder.
5. Turn the board over and **solder the six pins from the front**.
6. The meter should beep from each pin to its wire's far end: M5 to K6, M3 to E4 and K10, and R5 to J11. If one doesn't, reheat that joint from the front.
7. **Trim the pins** close to the solder on both sides. There is only about 0.6 mm of space behind the switch in the housing. Cover its red power light with a dot of black tape, and put Kapton over the back of the switch.
8. **Now the diode board.** Solder two 2-pin pieces of header strip to its underside, one at each end. Fit it from the front with the components facing you: **IN at the bottom, in S2**, and **OUT at the top, in S6**. T2 and T6 are ground.
9. Solder it on the back, then add the loose ends of wire 7 to S2 and wire 8 to T2.

**On** is to the right from the front, and to the **left** from the back.

### 5. Wire power, ground and light data

![Back, wiring step 2](images/wiring/back-2.svg)

This picture shows only the new wires. The ones from step 4 are still there.

<!-- wires-2: from tools/v2_wiring.py -->
| Wire | From | To | Colour | Cut to about | Carries |
| ---: | --- | --- | --- | --- | --- |
| 9 | F4 | K8 | Orange | 40 mm | 5 V from the jack |
| 10 | J11 | H10 | Orange | 25 mm | Switched 5 V |
| 11 | H10 | D9 | Orange | 30 mm | Switched 5 V |
| 12 | D9 | A8 | Orange | 30 mm | Switched 5 V |
| 13 | H10 | A14 | Orange | 45 mm | Switched 5 V |
| 14 | T2 | T6 | Black | 30 mm | Ground |
| 15 | E4 | D2 | Black | 25 mm | Ground |
| 16 | E4 | B8 | Black | 35 mm | Ground |
| 17 | B8 | A9 | Black | 25 mm | Ground |
| 18 | B8 | C9 | Black | 25 mm | Ground |
| 19 | C9 | C10 | - | bare link | Ground |
| 20 | C10 | E11 | Black | 25 mm | Ground |
| 21 | E11 | D14 | Black | 30 mm | Ground |
| 22 | D14 | F14 | Black | 25 mm | Ground |
| 23 | F14 | H14 | Black | 25 mm | Ground |
| 24 | H14 | J14 | Black | 25 mm | Ground |
| 25 | D14 | A13 | Black | 30 mm | Ground |
| 26 | I11 | I10 | - | bare link | Light data, 3.3 V |
| 27 | H11 | G11 | - | bare link | Inside the buffer |
| 28 | F11 | B10 | Green | 30 mm | Light data, 5 V |
| 29 | B12 | A12 | - | bare link | Light data, to the lights |
| 30 | D7 | C7 | - | bare link | Supply sense |
<!-- /wires-2 -->

Then add the two 100 nF capacitors on the back, J11 to K10 and C7 to C9. They fit either way round. Sleeve their legs with heat-shrink or wire insulation.

#### Meter checks before first power

Do these with **everything unplugged**. Set the meter to beep.

1. **Each supply against ground.** Hold one probe on E4 and touch **F4, M5, J11, S6 and B9** in turn. None may beep steadily. A short chirp from a capacitor is fine.
2. **Neighbouring holes.** Check every pair below. None may beep. A hair of solder between two of them could damage something.

<!-- bridges: from tools/v2_wiring.py -->
| Holes | A bridge here |
| --- | --- |
| E4 and F4 | Shorts the wall supply |
| M3 and M4 | Shorts the wall supply, after the fuse |
| R3 and R4 | Shorts switched 5 V |
| S2 and T2 | Shorts switched 5 V |
| S6 and T6 | Shorts the XIAO's 5 V |
| A8 and A9 | Shorts switched 5 V |
| A8 and B8 | Shorts switched 5 V |
| C9 and D9 | Shorts switched 5 V |
| A13 and A14 | Shorts switched 5 V |
| B9 and B10 | Puts 5 V data on the 3.3 V line |
| H10 and I10 | Puts 5 V on XIAO pin D7 |
| I11 and J11 | Puts 5 V on XIAO pin D7 |
| B8 and B9 | Shorts 3.3 V |
| B9 and C9 | Shorts 3.3 V |
| A9 and B9 | Shorts 3.3 V |
| Q8 and R8 | Shorts 3.3 V |
| R8 and S8 | Shorts the XIAO's 5 V |
<!-- /bridges -->

3. **Wires that should connect.** E4 must beep with A9, A13, B8, D14, J14, K10 and T6. J11 must beep with A8, A14, D9, H10 and S2.
4. **Look** at every joint under a bright light. Reheat any that look dull or cracked.

If anything is wrong, fix it and start this list again.

### 6. First wall power

The XIAO isn't fitted yet, so a mistake here can't damage it. Leave the lights and sensors unplugged. Rest the board on something dry that doesn't conduct, back facing up, and wear eye protection.

1. Slide the switch to **off** (right, seen from the back).
2. Plug in the Raspberry Pi supply. If you smell or hear anything odd, or a part gets hot, unplug it at once.
3. Set the meter to DC volts, with the black probe on **E4**. Measure:

| Red probe on | Switch off | Switch on |
| --- | --- | --- |
| F4, from the jack | about 5.1 V | about 5.1 V |
| M5, after the fuse | about 5.1 V | about 5.1 V |
| J11 and A14, switched 5 V | near 0 V | about 5.1 V |
| S6, to the XIAO | near 0 V | about 5.1 V |
| C7, supply sense | near 0 V | about 1.6 V |
| A12, light data | near 0 V | near 0 V |
| B9, sensor 3.3 V | 0 V | 0 V |

4. **Don't go on unless every reading matches.** If F4 reads 0 V, check the jack board: this supply only turns on when it finds the jack's resistors.
5. Slide the switch off and **unplug the wall cable**.

### 7. Fit the status light and XIAO

1. **Status light:** lay it on the front with its lens pointing down. Bend the legs into N6 red, **O6 longest**, P6 green and Q6 blue. Solder on the back.
2. **XIAO:** solder its header pins to it, with the long ends pointing down, away from the components. Fit it with the components facing you and the USB jack pointing **right**. The pin marked 5V must be in **S8**. Solder all 14 pins on the back.
3. Add the wires below, on the back.
4. Add the three small resistors, joint to joint.

![Back, wiring step 3](images/wiring/back-3.svg)

<!-- wires-3: from tools/v2_wiring.py -->
| Wire | From | To | Colour | Cut to about | Carries |
| ---: | --- | --- | --- | --- | --- |
| 31 | S6 | S8 | Orange | 25 mm | XIAO 5 V |
| 32 | K10 | R8 | Black | 40 mm | Ground |
| 33 | R8 | O6 | Black | 35 mm | Ground |
| 34 | R8 | T6 | Black | 30 mm | Ground |
| 35 | Q8 | B9 | White | 60 mm | 3.3 V |
| 36 | M8 | I11 | Green | 35 mm | Light data, 3.3 V |
| 37 | S14 | D7 | Green | 75 mm | Supply sense |
| 38 | R14 | B2 | Green | 95 mm | Button |
| 39 | O14 | A10 | Blue | 65 mm | SDA |
| 40 | N14 | A11 | Gray | 60 mm | SCL |
<!-- /wires-3 -->

Small parts on the back, including the two capacitors from step 5:

<!-- back-parts: from tools/v2_wiring.py -->
| Part | From | To |
| --- | --- | --- |
| 470 Ω | N8 | N6 |
| 100 Ω | O8 | P6 |
| 100 Ω | P8 | Q6 |
| 100 nF | J11 | K10 |
| 100 nF | C7 | C9 |
<!-- /back-parts -->

5. **Repeat all the [meter checks](#meter-checks-before-first-power).** This time also check that R8 beeps with E4 and O6, S8 beeps with S6, Q8 beeps with B9, and M8 beeps with I10.
6. **Label the XIAO's USB jack** with a sticker right beside it:

   > **Wall power OFF first**

### 8. Power up with the XIAO

Keep the lights and sensors unplugged for the first two parts.

1. **Wall power only.** Plug in the wall cable and switch on. With the black probe on E4, S8 should read about 5 V, **Q8 and B9 about 3.3 V**, and O14 and N14 no more than 3.3 V. Press the button briefly: the status light should show a colour for about five seconds. Switch off and **unplug the wall cable**.
2. **Computer only.** Check that the wall cable is out, then plug the XIAO into the computer. Measure A14, F4 and M5: **all must be near 0 V.** If any isn't, unplug the computer. Current is getting past the diode board, so look for a bridge between S2 and S6 or a wire in the wrong hole. Otherwise, run `python3 tools/v2.py monitor` and type `led red`, `led green` and `led blue`. The status light should match.
3. **Sensors.** Unplug the computer. Join the sensors as in [Sensors](#sensors), one at a time. After each one, connect the computer and type `i2c scan`. Its address should appear. Unplug before you add the next one.
4. **Lights.** Unplug everything. Wire the Jewels as in [Lights](#lights) and do the checks there. Plug in the light lead, then the wall cable, and switch on. **The lights should stay dark**, because the firmware starts with them off. Nothing should get warm.

You can't test the light colours yet. The firmware's light commands only work through a computer, and the lights only have power from the wall. Rule 1 says never to use both.

## Sensors

Everything here runs on **3.3 V**. The boards plug together in a chain, and either socket on a board will do.

| From | Cable | To |
| --- | --- | --- |
| Main board | The pigtail you cut | VEML7700 light sensor, address `0x10` |
| VEML7700 | 50 mm | STCC4 + SHT41, address `0x64` |
| STCC4 + SHT41 | 300 mm | SGP41, address `0x59` |

- **No light sensor?** Plug the pigtail straight into the STCC4.
- The SHT41 doesn't show its own address.
- Each board has a power light that never turns off. Cut its LED jumper if it has one, or cover the light with black tape.
- Before you first plug in a sensor, measure the pigtail's plug with wall power on: red to black should be **3.3 V, never 5 V**. Then unplug the wall cable again.

## Lights

Solder the other half of the light cable to the left Jewel, then carry on to the right one. Left and right are as seen from the front.

| From | To | Wire |
| --- | --- | --- |
| Light cable, data | Left Jewel **IN** | Cable |
| Light cable, 5 V | Left Jewel **PWR** | Cable |
| Light cable, ground | Left Jewel **GND** | Cable |
| Left Jewel **OUT** | Right Jewel **IN** | Green |
| Left Jewel **PWR** | Right Jewel **PWR** | Orange |
| Left Jewel **GND** | Right Jewel **GND** | Black |

**Meter every light lead before power.** With all power off and the lead plugged in, check that:

- A14 beeps with PWR on both Jewels
- A13 beeps with GND on both Jewels
- A12 beeps with IN on the left Jewel only
- A14 and A13 don't beep steadily together

The two halves of a cable pair may not match in colour, so trust the meter. A Jewel has two ground holes, and one is close to the OUT label: check which is which before you solder.

## Antenna

Use the small antenna that comes with the XIAO. It covers both 2.4 GHz and 5 GHz. Press it straight down onto the round socket until it clicks. The socket wears out quickly, so fit it once and leave it. In the housing, keep the antenna away from the wall screws and the light wires.

## Bench checks

These decide whether a build can be trusted. **All of them must pass before Clover runs unattended.** Keep the device and its whole cable at least 1 m (3 ft) from every part of the crib.

> [!NOTE]
> **The supply and heat tests can't be run yet.** They need a test program that starts by itself on wall power, without a computer. It must hold the lights at their cap while sending 5 GHz Wi-Fi traffic, and separately hold all 14 LEDs at full for an hour. Today's firmware does neither: light commands need a computer, the light cap can't be set above 350 mA, and the firmware dims the lights when the supply dips.

### Supply voltage

The XIAO's power chip can switch away from its 5 V pin at up to 4.75 V. Nothing powers its other input, so Clover would restart.

1. Run the test program with the lights at their 250 mA cap and heavy 5 GHz Wi-Fi traffic.
2. Connect an oscilloscope to **S8**, with its ground clip on **R8**. Catch the lowest point over at least 10 minutes. A multimeter misses these short dips.
3. Then measure **J11** in the same way.

| Point | Pass |
| --- | --- |
| S8, the XIAO's 5V pin | Never below **4.80 V** |
| J11, switched 5 V | Never below **4.5 V** |

**Test with the supply you will really use.** The Raspberry Pi supply is the right one to buy, but one at the low end of its own specification could still fail. Our sums give S8 about 4.91 V with typical parts and 4.80 V in the worst case, if the supply gives 5.10 V.

**If S8 falls below 4.80 V,** use 2.4 GHz Wi-Fi only, or lower `capMilliamps`. Then test again. Don't use a build that still fails.

### One-hour heat test

A fault could leave every light fully on. That is about 1 A and 5 W, which may never trip the fuse. The housing must stay safe even then.

1. Fit the finished housing, **with both skins on**, and put it on a surface that can't burn.
2. Put a USB-C power meter between the supply and the jack. Tape the temperature probe to the skin over a flower, where it feels warmest.
3. Run all 14 LEDs at full for **one hour**. Stay with it the whole time. Write down the temperature and current every five minutes.
4. The current should stay near 1 A or more. If it drops, the lights have dimmed, the fuse has tripped or the XIAO has restarted. The test then doesn't count.

**Pass:** the skin stays well below 52 °C, where PLA starts to soften, and has stopped rising. Aim for 45 °C or less. **Unplug it at once** at 50 °C, or if anything smells, softens or changes shape. The 45 and 50 °C figures are our own margins, not a safety standard.

### Other checks

| Check | Pass |
| --- | --- |
| Computer only, wall cable out | No voltage at the wall jack (F4) or lights (A14) |
| Short circuit on switched 5 V. Only for someone experienced, with the XIAO, sensors and lights removed. | The current is limited, nothing gets too hot to touch, and it recovers after cooling |
| Temperature in the housing, against a good thermometer | A steady difference of 1.5 °C or less |
| CO₂, after settling for 12 hours | Believable next to outdoor air |
| Wi-Fi where the device will hang | As good as the bare board |
| Light sensor | Tells a dark room from a lit one, and the flowers don't fool it |

## Custom circuit board

There is a design for a custom board of the same size. **It isn't ready to order.** Its automatic checks pass with no faults, but they can't catch a wrong part or a wrong pin in the parts list. We already found one such mistake: the light cable on its list (Adafruit 4046) can't plug into its socket, because both sides have pins. [Adafruit 3894](https://www.adafruit.com/product/3894) or half of a [4336](https://www.adafruit.com/product/4336) should fit instead.

Before anyone orders it:

1. Plug a real light cable into a real socket, and check the wire order with a meter.
2. Have a second person check every pin of every part against its datasheet.
3. Open the final Gerber and drill files in a separate viewer.
4. Order one set, build it, and pass all the bench checks above.

Build on perfboard first. It tests the ideas the custom board relies on.

## Sources

- XIAO: [pin map](https://wiki.seeedstudio.com/xiao_esp32c5_getting_started/), [power chip (TPS2116)](https://www.ti.com/lit/ds/symlink/tps2116.pdf) and [USB switch (TPS22916)](https://www.ti.com/lit/ds/symlink/tps22916.pdf)
- [MF-R fuse](https://bourns.com/docs/Product-Datasheets/mfr.pdf), [74AHCT14](https://www.ti.com/lit/ds/symlink/sn74ahct14.pdf) and [the diode board's chip (LM74700)](https://www.ti.com/lit/ds/symlink/lm74700-q1.pdf)
- [Crib and cord safety, from the CPSC](https://www.cpsc.gov/s3fs-public/5066.pdf)
