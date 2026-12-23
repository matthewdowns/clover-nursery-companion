# Clover v2 housing

![Clover on a nursery wall, computer render](images/nursery-wall.jpg)

An arch rises from a small planter, and two flowers light up inside it. The housing is 96 × 152 × 19 mm. It hangs on two wall screws, and no screws show from the front.

**Nobody has printed this yet.** The files pass geometry checks and slice cleanly, but see [what is unproven](#unproven-until-printed). All pictures are computer renders. The light in the flowers is calculated, not photographed.

**Keep the device and its whole cable at least 1 m from the crib. It is not a medical or safety monitor.**

## Print

Print the fit test first. It takes little plastic and tells you whether the real parts will fit.

| File | Parts | Material | On the plate |
| --- | --- | --- | --- |
| [Fit-test.3mf](Fit-test.3mf) | 4 test pieces | the same as the real parts | as placed |
| [Base.3mf](Base.3mf) | wall base, Boot key, 3 washers | PETG, white | back down |
| [Arch.3mf](Arch.3mf) | arch, with stems and leaves in a second colour | PLA or PETG, light colour | front down |
| [Planter.3mf](Planter.3mf) | planter | PLA or PETG, any colour | front down |
| [Flower-lights.3mf](Flower-lights.3mf) | 2 liner rings, 2 petal masks | PLA or PETG, **white** | flat |

One roll of white PETG prints everything. Each colour in the pictures is one more roll. The stems and leaves take less than 1 g.

- 0.4 mm nozzle, 3 walls, 15 % infill, 0.2 mm layers, **the first one too**. The windows over the lights are three layers thick.
- **Supports off.** Keep the parts turned the way they are in the files.
- The plate gives the front its finish, so use a smooth or finely textured one. On smooth PEI, rub glue stick first: PETG can stick so hard that it tears the plate.
- The base and its small parts must be PETG. PLA can soften next to the electronics.
- The arch needs a light, plain filament. Dark, marble or glitter filament hides the flowers or makes them blotchy.
- `Arch.3mf` holds the arch and its leaves ("Arch inlay"). If your slicer asks whether they are one object, say yes. Give the leaves the second filament. With one filament, print `stl/arch-plain.stl`.

The [stl](stl/) folder has every part on its own, in one colour, with all six petal shapes.

CuraEngine, with its Ender 3 profile and these settings, estimates:

| Part | Time | Filament |
| --- | --- | --- |
| Base | 5 h 12 min | 37 g |
| Boot key and 3 washers | 13 min | 1 g |
| Arch | 4 h 21 min | 34 g |
| Planter | 2 h 51 min | 18 g |
| 2 liners and 2 masks | 33 min | 3 g |
| **Housing** | **about 13 h 10 min** | **about 93 g** |
| Fit test | 1 h 50 min | 11 g |

At the speeds of a newer printer, such as a Bambu Lab A1, the same program says about 4 hours. Colour changes add time and waste.

### Read the fit test

![The two corner pieces, apart and slid together, computer render](images/fit-test.jpg)

- **Two corners,** one of the base and one of the arch. Turn the arch's corner over, press it down a little low and slide it up, as in the picture. It should go in by hand. Held all the way up, it should not rattle. If it's too tight, sand the slope of the tongue inside it.
- **Screw holes.** They are marked 15, 17 and 19, for 1.5 to 1.9 mm, standing up and lying down. Drive one of your screws into each. The design uses 17: it should bite well and not split the post.
- **Windows.** They are marked 4, 6, 8 and 10, for 0.4 to 1.0 mm. Hold them over a lit Jewel or your phone's light. The design uses 6: it should glow evenly, and hide what is behind it when the light is off.

If another one is better, set `FIT`, `M2_HOLE` or `WINDOW` at the top of [enclosure.py](enclosure.py) and [run it again](#make-it-yours). For the holes, Bambu Studio has a shortcut: `X-Y hole compensation` at 0.1 makes each one 0.2 mm wider.

## Put it together

![The parts, pulled apart, computer render](images/exploded.jpg)

Build and test the electronics first, with the [wiring guide](../../docs/v2/wiring.md). You need:

- 18 M2 × 6 mm self-tapping screws, with heads no wider than 4 mm
- 2 #8 wall screws with pan heads, about 32 mm (1¼ in) long, and anchors if there is no stud
- 1 cable tie, up to 2.5 mm wide
- black foam or tape

**Mark the wall while the base is still empty.** Its two holes are 87.5 mm apart, one straight above the other. Take the base away before you drill.

The small screws cut their own thread, straight into the plastic. Turn them slowly and stop when they are snug. To put one back, turn it backwards until it drops into its old thread, then tighten.

**Base**

![The base with everything in it, and the numbers of the steps, computer render](images/inside.jpg)

The board, sensors and lights go in as one piece, with their wires attached. Lay them on the base and lead the wires as in the picture before you tighten anything. The numbers are the steps. The clock and the air quality sensor are extras.

1. **Clock.** Put the coin cell in its holder, + side showing. Turn the board so the cell faces the wall and the holes point down. Drive in its two screws.
2. **CO₂ sensor,** at the lower left, with its white plug up. **Air quality sensor,** at the lower right, with its wires up. Put a printed washer under each of the three screw heads.
3. **Light sensor,** on the left above the CO₂ sensor. The sensor looks to the left, out of the arch. The two screws go in the holes on its right. The cable goes in the upper socket.
4. **Perfboard,** with the XIAO's jack pointing down. Four screws, one in each corner. The posts take boards with holes 2.0 to 2.4 mm from the edges. If a screw won't pass through the board, widen that hole with a 2.5 mm drill.
5. **Jewels.** Two screws each. The left one has the wires from the board. Keep the wires between the two just above the top wall screw's hole.
6. **Antenna.** Its lead is barely long enough, so it goes straight up between the flowers, through the two slotted guides. Then stick the antenna to the raised pad with its writing upright, and the lead in a tight curve.
7. **Wires.** The CO₂ and light sensor wires cross the top edge of the board, then go down its right side. The wires are a few centimetres too long. Fold the rest flat over the right half of the board, and curl the lights' own round the left Jewel, lower than its LEDs. **No wire may touch the yellow fuse** at the board's left.
8. **Black foam.** Close the two slots where the CO₂ and air quality wires pass through the panel, so warm air stays away from the sensors. Cover the light sensor on every side but the left, and the wires where the arch's rings will cross them, so the flowers do not fool it.
9. **Boot key,** last, over the wires. It is tinted in the picture and prints white. Two screws hold its top end. Push the pad below the panel: you should feel the XIAO's button click, and the pad should spring back.
10. **Test everything on the bench now,** while it is all in reach. Then unplug it.

**Lights**

1. Drop a petal mask into each ring in the arch. The small nick points down.
2. Squeeze a liner ring and push it in behind the mask, with its slit down. It springs open and holds the mask.

**On the wall**

1. Push the cable tie, teeth towards you, into the hole beside the cable's saddle until its tip comes out on the other side. If the tip of a screw stands out at the back of the base, file it flat.
2. Screw the base to the wall. The lower screw sits behind the plug, so do this first. Hold the antenna's lead aside at the top one.
3. Plug the cable up into the XIAO, lay it in its saddle, tighten the tie and cut off its end. Pull gently: the plug must not move. Keep the cable in a cover along the wall.
4. Hook the arch over the top edge of the base, press it flat and slide it up until it clicks. Two springs in the edges of the base hold it there. **If a light press isn't enough, don't force it.** A ring is on a wire.
5. Turn the last M2 screw into the round hole in the planter's floor until it holds itself. Hold the planter 2 mm low, press it flat and slide it up. It doesn't click, so keep a hand under it.
6. Tighten that screw. **It locks the arch and the planter, and keeps the coin cell away from children.** Stop when it is snug, and check it now and then.

To open it, loosen that screw until the planter slides down. The screw should stay in the planter. The arch comes off with a firm pull, 2 mm down and then towards you. Unplug Clover before you touch what is under it.

**The Boot button**

![The planter off, showing the Boot key, computer render](images/service.jpg)

Take the planter off and press the pad above the raised word BOOT. It presses the XIAO's own Boot button, and touches nothing live. The XIAO's other button, Reset, has no key: to restart Clover, unplug it. The [wiring guide](../../docs/v2/wiring.md#the-boot-button) says what each press does.

A computer needs its own cable in the XIAO's jack. Cut the tie, swap the cables, and thread a new tie when you are done. The base stays on the wall.

**If something isn't right**

| You notice | Look for |
| --- | --- |
| The arch or the planter won't lie flat or slide up | A wire under a ring, the antenna's lead outside its guides, a board that isn't down on its posts |
| The arch doesn't click, or doesn't stay up | A spring in the base's edge that is stuck in its slot. Cut it free with a knife. |
| The Boot pad doesn't click | A wire under the key, or its two screws loose |
| It worked on the bench and is dead on the wall | A plug that isn't all the way up, or a pinched wire. Unplug before you search. |
| Wi-Fi got weaker in the housing | The antenna's small plug off the XIAO, or its lead under a ring |
| The room reads too warm, or the light reading follows the flowers | Missing black foam |
| A flower is patchy | A wire over an LED, a liner that isn't pushed home, a mask that isn't white |
| A screw turns without biting | A worn hole. Push a thin strip of plastic into it and drive the screw in again. If the one below the planter still slips, print a new base. |

## Make it yours

![The front with its flowers lit, computer render with calculated light](images/front-on.jpg)

You need [Python](https://www.python.org/downloads/) 3.11 or later and [this repository](https://docs.github.com/en/repositories/working-with-files/using-files/downloading-source-code-archives). Set it up once, in this folder. On Windows, type `py` in place of `python3`, and `.venv\Scripts\python` in place of `.venv/bin/python`.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

Then write your own files:

```sh
.venv/bin/python enclosure.py --name Wren --out my-clover
.venv/bin/python enclosure.py --name Wren --petals poppy cornflower --out my-clover
```

- **Names** may use letters, digits and simple marks. A name is a second colour in the planter, like the arch's leaves. If it is too long to print clearly, the program tells you.
- **Petals** are `geum`, `poppy`, `marigold`, `nigella`, `chicory` and `cornflower`, left then right.
- **Colours** are up to your filament. The arch, the planter and the masks can be swapped later.

For your own artwork, write a small Python file outside this folder. It returns [Shapely](https://shapely.readthedocs.io/) shapes in millimetres, seen from the front. The origin is at the bottom centre and y points up.

```python
from shapely import Point

NAME = 'Robin & Jo'
PETALS = ('poppy', 'cornflower')

def artwork(clover):
    return Point(0, 74).buffer(9) - Point(4, 76).buffer(8)     # a moon
```

```sh
.venv/bin/python enclosure.py --art path/to/my_art.py
```

Your files are written beside it. Make lines at least 0.8 mm wide. Keep artwork 14.2 mm away from the flower centres at (±22.6, 105.5). The gap between arch and planter is at y 41.6 to 43.

## Check and render

```sh
.venv/bin/python enclosure.py      # writes the plain kit in this folder
.venv/bin/python check.py          # stops with an error if anything is wrong. About 3 minutes.
.venv/bin/python preview.py --name Wren
blender --background --factory-startup --python render.py
```

`check.py` holds the housing against stand-ins for the real parts, in [parts.py](parts.py). They are drawn from data sheets, board files and shop photos. It looks for parts, screws and wires that touch or don't fit, on the way in as well as in place. It looks for screws out of reach, a Boot key that misses, an arch or planter that catches or comes loose, a gap that shows the inside, thin walls, overhangs, and files that aren't up to date with the program. If you change `WINDOW`, it reports that, because it checks for the 0.6 mm design.

The renders were made with Blender 5.2. The views `home` and `homenight` also write `images/home.json`, which says where the three phones' screens are. [The app](../../app/README.md#build-a-screen) puts its own pictures in those places.

![Night glow, computer render with calculated light](images/night.jpg)

## Unproven until printed

- **Fit and strength.** The tongues have 0.25 mm of space. Your printer may need more or less. No one has pulled on them, on the lugs, on the arch's springs or on the cable tie.
- **Screws.** How well they hold in PETG, and how often they can come out and go back.
- **Boot key.** It allows for a button 0.6 to 2.0 mm tall. The one in Seeed's board file comes 1.5 or 1.7 mm tall. Its feel, and how long its spring lasts, are unknown.
- **Your real parts.** The USB plug may be up to 12.35 × 6.65 mm and 34 mm long, on a cable up to 5 mm thick. The air quality board, the perfboard's holes and the clock's cell holder were measured in photos.
- **Antenna.** Seeed's drawing gives its lead 78 to 82 mm. The way is 76 mm. Signal on a real wall is not measured.
- **Fuse.** It has 2.6 mm to the nearest plastic. Whether that is enough when it trips is not measured.
- **Light.** The calculation assumes how much the plastic reflects. It says the darkest part of a lit flower is about 0.6 of the brightest. If petals look soft, put foil tape on the side of the mask that faces the LEDs. Whether a 0.6 mm window hides everything behind it depends on the filament.
- **Heat.** The air sensors have their own pockets, with double walls and vents. Whether that keeps them true is not measured. Nor is the temperature of the outside at full light.
- **Light sensor.** It looks through a 0.6 mm wall on the left. If it reads too low, drill the window to 5 mm.
