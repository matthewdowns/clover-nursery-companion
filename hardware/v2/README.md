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

The [stl](stl/) folder has every part on its own, in one colour, with all six petal shapes.

- 0.4 mm nozzle, 0.2 mm layers, 3 walls, 15 % infill.
- **Supports off.** Every part is shaped to print without them.
- Keep the parts turned the way they are in the files.
- Use a smooth or finely textured plate for the skins. The plate gives the front its finish.
- The base and its small parts must be PETG. PLA can soften next to the electronics.
- The arch needs a light, plain filament. Dark, marble or glitter filament hides the flowers or makes them blotchy.
- The stems and leaves are 0.6 mm deep, so the second colour is only in the first three layers. A printer with one filament can use `stl/arch-plain.stl`.

CuraEngine, with its Ender 3 profile and these settings, estimates:

| Part | Time | Filament |
| --- | --- | --- |
| Base | 5 h 21 min | 40 g |
| Boot key and 3 washers | 12 min | 1 g |
| Arch | 4 h 23 min | 35 g |
| Planter | 2 h 52 min | 19 g |
| 2 liners and 2 masks | 29 min | 3 g |
| **Housing** | **about 13 h 15 min** | **about 99 g** |
| Fit test | 1 h 49 min | 11 g |

These are one-colour estimates. Colour changes add time and waste. A newer, faster printer needs less time.

### Read the fit test

- **Windows.** The strip is marked 4, 6, 8 and 10, for 0.4 to 1.0 mm. Hold it over a lit flower. Pick the thickness that hides the light parts when off and glows evenly when on. The design uses 0.6.
- **Tongue and lug.** Slide the tongue under the lug. It should go in by hand and pull snug, with no rattle.
- **Screw holes.** They are marked 15, 17 and 19, for 1.5 to 1.9 mm, standing up and lying down. Drive one of your screws into each. Pick the one that bites well and doesn't split the post. The design uses 1.7.

To change one, edit `WINDOW`, `FIT` or `M2_HOLE` at the top of [enclosure.py](enclosure.py) and run it again. If you change `WINDOW`, `check.py` reports it, because it checks for the 0.6 mm design.

## Put it together

![The parts, pulled apart, computer render](images/exploded.jpg)

Build and test the electronics first, with the [wiring guide](../../docs/v2/wiring.md). You need:

- 18 M2 × 6 mm self-tapping screws, with heads no wider than 4 mm
- 2 #8 wall screws, with anchors if there is no stud
- 1 cable tie, up to 2.5 mm wide
- black foam or tape

The screws cut their own thread, straight into the plastic. Turn them slowly and stop when they are snug. To put one back, turn it backwards until it drops into its old thread, then tighten.

**Base**

![The base with everything in it, computer render](images/inside.jpg)

The board, sensors and lights go in as one piece, with their wires attached. Lay them on the base and lead the wires as in the picture before you tighten anything.

1. **Clock.** Put the coin cell in its holder, + side showing. Turn the board so the cell faces the wall and the holes point down. Drive in its two screws.
2. **CO₂ sensor,** at the lower left, with its white plug up. **Air quality sensor,** at the lower right, with its wires up. Put a printed washer under each of the three screw heads.
3. **Light sensor,** on the left above the CO₂ sensor. Use its lower two holes. The cable goes in the upper socket.
4. **Perfboard,** with the XIAO's jack pointing down. Four screws, one in each corner.
5. **Jewels.** Two screws each. The left one has the wires from the board. Keep the wires between the two just above the top wall screw's hole.
6. **Antenna.** Lead it up the right of the top screw hole and stick it to the raised pad.
7. **Wires.** The CO₂ and light sensor wires cross the top edge of the board, then go down its right side. **No wire may touch the yellow fuse** at the board's left.
8. **Foam.** Close the two slots where the CO₂ and air quality wires pass through the panel, so warm air stays away from the sensors.
9. **Boot key,** last, over the wires. Two screws hold its top end. Push the pad below the panel: you should feel the XIAO's button click, and the pad should spring back.
10. **Test everything on the bench now,** while it is all in reach.

**Lights**

1. Drop a petal mask into each ring in the arch. The small nick points down.
2. Squeeze a liner ring and push it in behind the mask, with its slit down. It springs open and holds the mask.
3. Put black foam round the light sensor and at the foot of each ring, so the flowers do not fool the sensor.

**On the wall**

1. Thread the cable tie through the two slots at the bottom of the base. It cannot go in once the base is on the wall.
2. Screw the base to the wall. The lower screw sits behind the plug, so do this first.
3. Plug the cable up into the XIAO, lay it in its saddle and tighten the tie. Pull gently: the plug must not move. Keep the cable in a cover along the wall.
4. Hold the arch 2 mm low, press it flat and slide it up.
5. Do the same with the planter.
6. Tighten the last M2 screw from below, left of the cable. It locks both skins. Stop when it is snug.

To open it, loosen that screw until the planter slides down. The screw should stay in the planter.

**The Boot button**

![The planter off, showing the Boot key, computer render](images/service.jpg)

Take the planter off and press the pad beside the raised word BOOT. It presses the XIAO's own Boot button, and touches nothing live. The XIAO's other button, Reset, has no key: to restart Clover, unplug it. The [wiring guide](../../docs/v2/wiring.md#the-boot-button) says what each press does.

## Make it yours

![The front with its flowers lit, computer render with calculated light](images/front-on.jpg)

Use a Python environment with [requirements.txt](requirements.txt) installed.

```sh
python enclosure.py --name Wren --out my-clover
python enclosure.py --name Wren --petals poppy cornflower --out my-clover
```

- **Names** may use letters, digits and simple marks. Long names shrink to fit. If one is too long to print clearly, the program tells you.
- **Petals** are `geum`, `poppy`, `marigold`, `nigella`, `chicory` and `cornflower`, left then right.
- **Colours** are up to your filament. Skins and masks can be swapped later.

For your own artwork, write a small Python file outside this folder. It returns [Shapely](https://shapely.readthedocs.io/) shapes in millimetres, seen from the front. The origin is at the bottom centre and y points up.

```python
from shapely import Point

NAME = 'Robin & Jo'
PETALS = ('poppy', 'cornflower')

def artwork(clover):
    return Point(0, 74).buffer(9) - Point(4, 76).buffer(8)     # a moon
```

```sh
python enclosure.py --art path/to/my_art.py
```

Your files are written beside it. Make lines at least 0.8 mm wide. Keep artwork 14.2 mm away from the flower centres at (±22.6, 105.5). The gap between arch and planter is at y 41.6 to 43.

## Check and render

```sh
python enclosure.py      # writes the plain kit in this folder
python check.py          # stops with an error if anything is wrong
python preview.py --name Wren
blender --background --factory-startup --python render.py
```

`check.py` looks for:

- open or broken meshes, and files that change between two runs
- a perfboard that differs from the wiring guide's
- parts that touch each other, the perfboard, the sensors, the lights, the wires, the screws or the plug
- a fuse that is too near plastic or a wire
- wires with no room on their way
- screws a screwdriver can't reach, or that go too deep or not deep enough
- a Boot key that misses the button, pushes it too far or reaches Reset
- skins that cannot slide on, or can move once locked
- a shadow gap that is uneven, or shows the base or the electronics from the front, the sides or above
- vents that are smaller than the design
- walls under 0.8 mm, apart from the 0.6 mm windows
- places that need supports
- outside dimensions that differ from the design

The electronics in [parts.py](parts.py) are simple stand-ins drawn from data sheets, board files and shop photos. The renders were made with Blender 5.2. The views `home` and `homenight` also write `images/home.json`, which says where the three phones' screens are. [The app](../../app/README.md#build-a-screen) puts its own pictures in those places.

![Night glow, computer render with calculated light](images/night.jpg)

## Unproven until printed

- **Fit.** The tongues have 0.25 mm of space. Your printer may need more or less.
- **Strength.** No one has pulled on the tongues, the lugs or the cable tie.
- **Screws.** How well they hold in PETG, and how often they can come out and go back.
- **Boot key.** It allows for a button 0.6 to 2.0 mm tall, because Seeed doesn't give the height. Its feel, and how long its spring lasts, are unknown.
- **Your real parts.** Plugs, cables and screw heads vary. The USB plug may be up to 12.35 × 6.5 mm. The air quality board and the clock's cell holder were sized from photos.
- **Fuse.** It has 2.6 mm to the nearest plastic. Whether that is enough when it trips is not measured.
- **Light.** The calculation assumes how much the plastic reflects. It says the darkest part of a lit flower is about 0.6 of the brightest. If petals look soft, put foil tape on the side of the mask that faces the LEDs.
- **Hidden windows.** Whether a 0.6 mm front hides everything behind it depends on the filament.
- **Heat.** The air sensors have their own pockets, with double walls and vents. Their top vents open behind the shadow line, where air has less room to leave. Whether that keeps them true is not measured. Nor is the temperature of the skins at full light.
- **Light sensor.** It looks through a 0.6 mm wall on the left. If it reads too low, drill the window to 5 mm.
- **Wi-Fi.** Signal on a real wall is not measured.
