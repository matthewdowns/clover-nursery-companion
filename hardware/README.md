# Clover enclosure files

[Printing and assembly guide](../docs/enclosure.md) · [Wiring diagram](../docs/wiring.md) · [Project home](../README.md)

![Wall tray and blank lid in print orientation](Clover-parts.png)

Download [Clover.3mf](Clover.3mf) for the tray and lid, or [Fit-test.3mf](Fit-test.3mf) for the two test pieces. Separate meshes are available as [Wall-tray.stl](Wall-tray.stl), [Blank-lid.stl](Blank-lid.stl) and [Blank-lid.3mf](Blank-lid.3mf). The optional [QR label](Label-29mm.svg) is printed on paper.

## Design a lid

Raised artwork lives in a small Python file, usually kept in a [family repository](../docs/personalization.md). It defines `artwork(clover)`, which receives the [enclosure module](enclosure.py) and returns [Shapely](https://shapely.readthedocs.io/) geometry. The generator raises that geometry 0.6 mm above the lid as a second filament and checks that it joins the lid as one piece.

```python
NAME = "Rowan"                          # kit and 3MF names
KIT = "Rowan-P1S"                       # file name of the two-color plate (default: NAME)
MATERIAL = ("Sage PLA", "#8FB996")      # second filament name and slicer color
RENDER = {"art": (.35, .55, .40)}       # optional render colors: tray, lid, art, backdrop, world

def artwork(clover):
    c = clover
    corners = [c.flower(x, y, 4.65, 3.15) for x, y in c.SCREWS]   # petals around the screw heads
    frame = c.rr(32.6, 32.6, 2.6, 0, c.QR) - c.rr(30.6, 30.6, 1.6, 0, c.QR)   # a frame for the QR label
    return c.union_all(corners + [frame])
```

Use the lid center as the origin, with positive y toward the sensor. Keep the sensor window, LED holes and screw heads clear.

| Feature | Center (x, y) in mm | Keep clear | Constant |
| --- | --- | --- | --- |
| Sensor | 0, 27 | 16 × 21 mm window | `SY` |
| LEDs | ±16, 26 | Ø2 mm each | `LEDS` |
| Screws | ±20, ±54 | Ø5.8 mm heads | `SCREWS` |
| QR label | 0, −4 | 30.2 mm square | `QR` |

The helpers are `rr` for rounded rectangles, `disk`, `oval`, `stroke` for lines with rounded ends, `bez` for points along cubic curves, and `flower`. Shapely's `union_all` and `affinity` are available on the module too. Hand-lettered names can be drawn the same way, as strokes along curves, with no fonts or CAD program.

The family kit is written beside the art file: a two-color plate, `Tray-only.3mf`, `Face-height-change.3mf` for a single filament change at 2.6 mm, the fit-test pieces, the label and three renders. To edit the lid in another program instead, import [Blank-lid.stl](Blank-lid.stl) and add artwork on its outside surface at z = 2.6 mm.

## Regenerate

The [Clover tool](../tools/clover.py) installs the packages in [requirements.txt](requirements.txt) into `build/cad`, generates the kit and renders it with Blender 5.2. Add `--no-render` to skip Blender.

```sh
python3 tools/clover.py case                        # this blank kit, from a Clover clone
python3 clover/tools/clover.py case path/to/art.py  # a family kit, from a family repository
```

To run the steps yourself, use a Python environment with the requirements installed.

```sh
python enclosure.py [--art path/to/art.py]
blender --background --python render.py [-- path/to/kit-folder]
```

[enclosure.py](enclosure.py) checks manifold meshes, placement and modeled clearances, then reads the exported 3MF files back with lib3mf. Regenerated files change only when their geometry does. Shapely can round artwork slightly differently on each operating system, so a lid can gain or lose a few triangles when another computer rebuilds it. [render.py](render.py) renders the loose parts, a closed case beside an open tray, and a USB close-up. The sensor, LEDs, screws, inserts and label are illustrative only. Running these commands regenerates tracked assets.
