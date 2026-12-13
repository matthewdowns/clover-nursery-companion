# Clover enclosure files

[Printing and assembly guide](../docs/enclosure.md) · [Wiring diagram](../docs/wiring.md) · [Project home](../README.md)

![Wall tray and blank lid in print orientation](Clover-parts.png)

Download [Clover.3mf](Clover.3mf) for the tray and lid, or [Fit-test.3mf](Fit-test.3mf) for the two test pieces. Separate meshes are available as [Wall-tray.stl](Wall-tray.stl), [Blank-lid.stl](Blank-lid.stl) and [Blank-lid.3mf](Blank-lid.3mf). The optional [QR label](Label-29mm.svg) is printed on paper.

## Customize

The lid measures 52 × 120 × 2.6 mm. The assembled shell is 37 mm deep before protruding parts. Use the center of the lid as XY origin. Positive Y points toward the sensor. The outside surface is Z = 2.6 mm. Add raised artwork there or import the STL into a mesh editor.

| Feature | Center (x, y) in mm | Opening |
| --- | --- | --- |
| Sensor | 0, 27 | 16 × 21 mm |
| LEDs | ±16, 26 | Ø2 mm each |
| Screws | ±20, ±54 | Ø3.5 mm each, leave head clearance |

If using the QR label, reserve a 29 mm square centered at (0, −4). Check the [fit and mounting measurements](ASSEMBLY.txt) before modifying the underside.

## Regenerate

From this directory, use a Python environment with the packages in [requirements.txt](requirements.txt).

```sh
python -m pip install -r requirements.txt
python enclosure.py
blender --background --python render.py
```

[enclosure.py](enclosure.py) checks manifold meshes, placement and modeled clearances, then reads the exported 3MF files back with lib3mf. The last command is optional. [render.py](render.py) uses Blender 5.2 and the preview meshes to render the loose parts, assembled case, and USB close-up. The sensor, LEDs, screws and inserts are illustrative only. Running these commands regenerates tracked assets.
