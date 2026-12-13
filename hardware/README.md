# Clover · blank wall enclosure

![Wall tray and undecorated lid](Clover-parts.png)

Print [Clover.3mf](Clover.3mf) for both parts. For individual meshes, use [Wall-tray.stl](Wall-tray.stl) and [Blank-lid.stl](Blank-lid.stl). [Blank-lid.3mf](Blank-lid.3mf) is a standalone lid for remixing. One color is enough. Dimensions are in mm. The 3MF files contain oriented meshes, not slicer settings or G-code.

## Print

Designed for a Bambu Lab P1S, 0.4 mm nozzle, textured PEI and plain PLA. Use 0.20 mm layers, four walls, five top and bottom layers, 20% gyroid infill, no supports or brim. Print the tray wall-side down, with posts up. The lid prints flat with its outside facing up. Keep the front-left 18 × 28 mm of the bed clear. Check the short USB bridge in your slicer. Print the [fit samples](Fit-test.3mf) first.

## Customize

The lid is 52 × 120 × 2.6. The assembled shell is 37 deep before protruding parts. Use the center of the lid as XY origin. Positive Y points toward the sensor. The outside surface is Z = 2.6. Add your own raised design there or import the STL into a mesh editor. Keep the following openings clear.

| Feature | Center (x, y) | Opening |
|---|---|---|
| Sensor | 0, 27 | 16 × 21 |
| LEDs | ±16, 26 | Ø2 each |
| Screws | ±20, ±54 | Ø3.5 each, leave head clearance |

The [optional paper QR label](Label-29mm.svg) links to the local dashboard. Leave room for a 29 mm square centered at (0, −4) if using it. Read [assembly notes](ASSEMBLY.txt) for board, cable and sensor measurements.

## Regenerate

From this directory run `python -m pip install -r requirements.txt` and `python enclosure.py`. The script checks manifold meshes, placement and modeled clearances, then reads the exported 3MF files back with lib3mf. Optionally run `blender --background --python render.py` to render the parts. A physical fit test is still needed.

## Hardware

- Four Kadrick M3 x 5 mm (H) brass heat-set inserts, pitch 0.5, major OD
  4.5 and pilot end 3.9. Use the tray posts, never the thin front panel.
  Each 9.6 post has a 4.1 diameter x 7 deep bore and a 0.3 entry chamfer.
- Four M3 x 8 mm machine screws, pitch 0.5, pan heads up to 5.8 diameter.
  The lid has 3.5 clearance holes. The screw reaches 5.4 below the lid.
- One #8 pan-head wall screw, head 8–9 across, through the hidden 4.4 hole.
  Select length and anchor for the actual wall. The back is 3.2 thick.
- Thin nonconductive mounting tape or electronics-compatible adhesive.

## Fit test

Use the same PLA, orientation and settings as the tray. Neither sample goes
in the final case. The 4.1 bore is a starting fit based on the kit label.
Test one spare insert in the round post, small end first. Heat-set straight
and flush, let it cool, then check an M3 screw turns without spinning or
lifting the insert. Test under a 2.6 spacer for full-length screw fit.
Also check the 3.5 lid clearance and 16 x 21 sensor window.

On the other sample, lay the USB end of the board on the raised pad with
the planned tape thickness. Support the free end at the same height.
Verify the real plug passes through, fully seats and unplugs freely.
Adjust the CAD dimensions before the full print if either test fails.
No physical test or Bambu Studio slice performed.
