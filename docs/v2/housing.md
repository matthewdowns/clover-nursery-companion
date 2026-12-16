[Clover](../../README.md) / [v2 design](README.md) / Housing

# v2 housing

This page sets the shape, layout and mounting of the v2 case. No CAD yet. Every size here is a target, to be checked against the parts in hand and then fixed in the model.

The case has three printed parts:

| Part | What it holds |
| --- | --- |
| **Backplate** | Nothing electrical. It has one wall-screw hole, four M3 heat-set inserts and a notch for the cable. |
| **Shell** | Everything: the main board, the light plates, the clock, the light sensor and the antenna. Its front carries the family artwork. |
| **Sensor pod** | The CO₂, temperature, humidity and VOC sensors, in an open cage that hangs below the shell. |

## Size

The shell is **80 × 115 × 20 mm** (W × H × D), about the size of a light-switch plate, and sits on the wall at light-switch height. With the pod below it, the whole unit is about **150 mm** tall.

| Measurement | Target | What sets it |
| --- | --- | --- |
| Shell outside | 80 × 115 mm | The interior bands below, plus 2 mm walls |
| Depth from the wall | 20 mm | 3 mm backplate + 15 mm interior + 2 mm front |
| Interior depth | 15 mm | The tallest stack is the clock: 3 mm boss + 7.8 mm board and cell, plus wire room |
| Corner radius | 8–10 mm | Soft and round, with no sharp corners in a nursery |
| Sensor pod | 32 × 26 × 18 mm | Two 25.4 × 17.8 mm boards side by side, with air all round |
| Gap from shell to pod | 10 mm | Keeps the shell's heat away from the sensors |

## Front view

```
                 80 mm
   ┌──────────────────────────────┐
   │ ●                          ● │   ● M3 screw under a flush cap
   │  ═══ antenna ═══   [ clock ] │   top band, about 22 mm
   │             ⊕                │   ⊕ wall screw (behind)
   │ ┌───────────┐  ┌───────────┐ │
   │ │  flower   │  │  flower   │ │   light zone, 76 × 40 mm
   │ └───────────┘  └───────────┘ │
   │ ┌────────┐  ┌──────────────┐ │
   │ │ light  │  │  main board  │ │   bottom band, about 49 mm
   │ │ sensor │  │   40 × 35    │ │
   │ └────────┘  ├──────────────┤ │
   │ ●           │     well     │●│
   └───┬──────┬──┴──────────────┴─┘
       │ pod  │                        hangs 10 mm below
       └──────┘
```

Heat rises, so the warm parts sit low on the right and the air sensors sit lowest and furthest left, outside the shell. The antenna is at the top, away from the main board and the LED wiring.

## Bottom view

```
   front
   ┌──────────────────────────────┐
   │  [pod neck]   ·   [   well  ]│   · light-sensor pinhole
   └──────────────────────────────┘
   wall                       ↑ cable leaves here, down into the cord cover
```

## Inside the shell

Everything mounts to the inside of the front wall. With the shell off the backplate, every part faces you.

| Part | Mounting | Notes |
| --- | --- | --- |
| Main board | 4 × M2 screws into heat-set inserts, on 3 mm standoffs | Its parts face the backplate. A printed stop sits over the USB-C socket and takes the push when the plug goes in. |
| Light plates | 2 × M2 each, on the rim of their light chamber | See [Light zone](#light-zone). |
| Clock | 2 × M2 on bosses in the top band | Swap its coin cell with the shell off. Keep it clear of the wall screw's head. |
| Light sensor | 2 × M2, flat against the front wall, lower left | It senses light parallel to its board, through a 3 mm pinhole in the bottom face. Hidden from the front, it never sees the flowers' glow directly. |
| Antenna | Its own adhesive on a flat pad, top band | Run its cable away from the LED data wire. |
| Optional antenna port | RP-SMA bulkhead in the top face, closed by a printed plug | Only for the external antenna. See [wiring](wiring.md#antenna). |
| Wires | Printed hooks and clips on the ribs | No hot glue. |

**Heat-set inserts:** use M2 inserts in every shell boss. Screws in plain plastic wear out after a few openings.

**Vents:** a row of short slots on each side wall, near the backplate. They can't be seen from the front. Warm air leaves at the top slots and cool air comes in at the bottom ones. The whole device makes about 1.5 W at full light, so the shell only warms a few degrees.

## Light zone

Each flower has its own **light chamber**: a printed wall about 7 mm deep, running from the front wall to its light plate. The chambers keep the flowers from bleeding into each other, and the distance spreads each LED into an even glow. Paint or print the inside of each chamber white.

The front window over each flower is a **thin skin of white or natural filament**, 2–3 layers (0.6 mm), printed as part of the front. A coloured shell needs either a second material for the windows (multi-material printing) or a pressed-in white diffuser disc behind an open window.

The zone measures 76 × 40 mm and holds:

| Layout | Plates | Flower window |
| --- | --- | --- |
| 2 flowers, 2 LEDs each | 2 plates, 33 mm segments | About 30 mm |
| 3 flowers, 1 LED each | 3 plates, 17 mm segments | About 22 mm |
| 4 flowers, 1 LED each | 4 plates, 17 mm segments | About 18 mm |

Every layout is at most 4 LEDs, which is well within the 250 mA cap. **The default is 2 flowers of 2 LEDs each.** A family build can choose another layout, and its etched artwork is drawn around the windows.

## Backplate

- **Size:** 76 × 111 × 3 mm. It fits inside the shell's rim, so the seam only shows from the side.
- **Wall screw:** one countersunk hole at the top centre for a #8 screw and anchor. With the screw near the top and the weight below, the unit hangs level by itself.
- **Inserts:** four M3 inserts in 8 mm bosses at the corners.
- **Cable notch:** under the well, sized for the smallest cord cover that takes one USB-C cable. Its exact profile is measured at the CAD stage.
- **Optional:** a strip of thin foam tape on the back stops any twist on an uneven wall.

## Shell screws

The four corner screws are **M3**, set in counterbores in the front. A press-fit cap in the shell colour covers each one, with a small notch on its underside for prying it off. The front then reads as one smooth surface.

## The well

The well is a pocket in the bottom face, about **42 × 15 × 14 mm** (W × D × H), under the main board. It's open at the back so the cable can reach the wall.

- **In the ceiling:** the USB-C port (flush), the slide switch lever, the service button and the service light.
- **The cable:** use a **right-angle USB-C cable**, whose plug turns 90° toward the wall. The plug lies flat in the well, the cable runs back to the notch in the backplate, then down into the cord cover. USB-C plugs either way up, so turn it to point at the wall.
- **Service:** the button and switch sit a fingertip deep. Use a toothpick if the plug is in the way. The service light shines down, so it's seen by looking under the unit.

## Sensor pod

The pod is an open cage of thin vertical slats, so air passes straight through. It hangs from the shell's bottom-left on a short hollow neck. The neck carries the STEMMA QT cable and two M2 screws into inserts in the shell, so the whole pod comes off in one piece.

- **Inside:** the STCC4 + SHT41 board and the SGP41 board stand side by side, at the same height, on M2.5 posts. The SGP41's warm element never sits below the SHT41.
- **Neck:** about 10 mm long and as narrow as the cable allows, so little heat travels down it.
- **Openings:** none face up, so dust doesn't settle on the sensors.

## Printing

| Part | Orientation | Notes |
| --- | --- | --- |
| Shell | **Front face down** | Gives the front a flat, even finish from the bed. The flower windows print as the first layers, and the chambers and bosses grow upward without supports. The only bridge is the well ceiling. |
| Backplate | Flat | |
| Pod | Upright | The slats print as plain walls. |

**Artwork:** the front prints plain, then the artwork is **laser-etched** onto it as a separate step. Printing face down gives the flat, even surface the laser needs.

- **Line it up:** use a printed jig that holds the shell by its outline, so the etch lines up with the flower windows every time.
- **Mind the windows:** keep the etch off the 0.6 mm windows, or etch them only lightly. A full-power pass can burn straight through.
- **Ventilate:** PLA and PETG fumes are irritating, and ASA gives off styrene, so vent the laser outdoors.
- **Test first:** run a small power and speed test on an offcut of the same filament before etching a finished shell.

**Materials:** PLA+ for test fits and the first build, then ASA or PETG for the final case. See the [design notes](README.md).

## Fit tests before the full print

1. **Insert test:** one M2 and one M3 insert in sample bosses. Check that each holds a screw without spinning.
2. **Well test:** the bottom 25 mm of the shell, with the main board fitted. Check that the plug clicks home, the button and switch can be reached, and the light shows.
3. **Window test:** a strip of 1-, 2- and 3-layer windows over a lit LED plate. Choose the thinnest one with no visible hot spot.
4. **Pod test:** the pod with both boards. Check the neck screws and the cable bend.

## Assembly order

1. Fit the inserts in the backplate and shell.
2. Mount the pod, sensors, plates and main board in the shell, and wire them per [wiring](wiring.md). Bench-test with the shell lying face down.
3. Mark the wall at light-switch height, at least 1 m from the crib. Fit the anchor and screw the backplate on.
4. Run the cord cover from the outlet up to the backplate notch.
5. Plug the cable into the shell's well, lay the cable in the notch, and set the shell over the backplate.
6. Drive the four M3 screws and press on the caps.

## Open questions

- **Antenna size:** whether the bundled antenna is dual-band, and its size, set the top band. Check this with the board in hand.
