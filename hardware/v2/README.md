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
| [Base.3mf](Base.3mf) | wall base | PETG, white | back down |
| [Arch.3mf](Arch.3mf) | arch, with stems and leaves in a second colour | PLA or PETG, light colour | front down |
| [Planter.3mf](Planter.3mf) | planter | PLA or PETG, any colour | front down |
| [Flower-lights.3mf](Flower-lights.3mf) | 2 liner rings, 2 petal masks | PLA or PETG, **white** | flat |

The [stl](stl/) folder has every part on its own, in one colour, with all six petal shapes.

- 0.4 mm nozzle, 0.2 mm layers, 3 walls, 15 % infill.
- **Supports off.** Every part is shaped to print without them.
- Keep the parts turned the way they are in the files.
- Use a smooth or finely textured plate for the skins. The plate gives the front its finish.
- The base must be PETG. PLA can soften next to the electronics.
- The arch needs a light, plain filament. Dark, marble or glitter filament hides the flowers or makes them blotchy.
- The stems and leaves are 0.6 mm deep, so the second colour is only in the first three layers. A printer with one filament can use `stl/arch-plain.stl`.

CuraEngine, with its Ender 3 profile and these settings, estimates:

| Part | Time | Filament |
| --- | --- | --- |
| Base | 5 h 15 min | 41 g |
| Arch | 4 h 23 min | 35 g |
| Planter | 3 h 06 min | 20 g |
| 2 liners and 2 masks | 29 min | 3 g |
| **Housing** | **about 13 h** | **about 99 g** |
| Fit test | 1 h 49 min | 11 g |

These are one-colour estimates. Colour changes add time and waste. A newer, faster printer needs less time.

### Read the fit test

- **Windows.** The strip is marked 4, 6, 8 and 10, for 0.4 to 1.0 mm. Hold it over a lit flower. Pick the thickness that hides the light parts when off and glows evenly when on. The design uses 0.6.
- **Tongue and lug.** Slide the tongue under the lug. It should go in by hand and pull snug, with no rattle.
- **Insert holes.** They are marked 28, 30 and 32, for 2.8 to 3.2 mm, standing up and lying down. Pick the one your inserts melt into without splitting the post. The design uses 2.8.

To change one, edit `WINDOW`, `FIT` or `M2_HOLE` at the top of [enclosure.py](enclosure.py) and run it again. If you change `WINDOW`, `check.py` reports it, because it checks for the 0.6 mm design.

## Put it together

![The parts, pulled apart, computer render](images/exploded.jpg)

You need:

- 15 M2 heat-set inserts, 3 mm long
- 15 M2 × 5 mm screws. The four for the Jewels need heads no wider than 3.5 mm. Nylon is safest there.
- 2 #8 wall screws, with anchors if there is no stud
- 1 small cable tie, up to 2.5 mm wide
- black foam or tape

**Base**

1. Melt an insert into each of the 14 posts, and one into the block at the bottom edge, from below. Let them cool.
2. Screw on the perfboard, the two Jewels and the three sensors.
3. Stick the antenna to the raised pad at the top.
4. Lead the two air sensors' cables through the openings in the shelf. Close the gaps with foam, so warm air stays away from the sensors.
5. Stick a small label, about 7 × 24 mm, in the recess beside the XIAO's own USB socket. Write **Unplug wall power first** on it.
6. Test everything on the bench now, while it is all in reach.

**Lights**

1. Drop a petal mask into each ring in the arch. The small nick points down.
2. Squeeze a liner ring and push it in behind the mask, with its slit down. It springs open and holds the mask.
3. Put black foam round the light sensor and at the foot of each ring, so the flowers do not fool the sensor.

**On the wall**

1. Thread the cable tie through the two slots at the bottom of the base. It cannot go in once the base is on the wall.
2. Screw the base to the wall. The lower screw sits behind the plug, so do this first.
3. Plug in the cable, lay it in its saddle and tighten the tie. Keep the cable in a cover along the wall.
4. Hold the arch 2 mm low, press it flat and slide it up.
5. Do the same with the planter.
6. Tighten the last M2 screw from below, left of the cable. It locks both skins. Stop when it is snug.

To open it, loosen that screw until the planter slides down. The screw should stay in the planter. For the service button, reach up the cable opening with a pen, or take the planter off.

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
- parts that touch each other, the perfboard, the sensors, the lights, the screws or the plug
- skins that cannot slide on, or can move once locked
- a shadow gap that is uneven, or shows the base or the electronics from the front, the sides or above
- vents that are smaller than the design
- walls under 0.8 mm, apart from the 0.6 mm windows
- places that need supports
- outside dimensions that differ from the design

The electronics in [parts.py](parts.py) are simple stand-ins drawn from data sheets. The renders were made with Blender 5.2.

![Night glow, computer render with calculated light](images/night.jpg)

## Unproven until printed

- **Fit.** The tongues have 0.25 mm of space. Your printer may need more or less.
- **Strength.** No one has pulled on the tongues, the lugs or the cable tie.
- **Lock screw.** Its insert is held by 3 mm of thread. The screw should stay in the planter when loose.
- **Your real parts.** Plugs, cables and screw heads vary. The USB plug may be up to 12.35 × 6.5 mm.
- **Light.** The calculation assumes how much the plastic reflects. It says the darkest part of a lit flower is about 0.6 of the brightest. If petals look soft, put foil tape on the side of the mask that faces the LEDs.
- **Hidden windows.** Whether a 0.6 mm front hides everything behind it depends on the filament.
- **Heat.** The air sensors have their own pockets, with double walls and vents. Their top vents open behind the shadow line, where air has less room to leave. Whether that keeps them true is not measured. Nor is the temperature of the skins at full light.
- **Light sensor.** It looks through a 0.6 mm wall on the left. If it reads too low, drill the window to 5 mm.
- **Wi-Fi.** Signal on a real wall is not measured.
