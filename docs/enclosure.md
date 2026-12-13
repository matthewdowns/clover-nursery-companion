[Clover](../README.md) / [Guides](README.md) / Enclosure

# Print and assemble the wall case

![Assembled case on the left and an empty tray showing the posts and mounting pads on the right](images/enclosure.jpg)

The public enclosure has a blank lid you can decorate. The two views above show one design. Print **one tray and one lid**. These are Blender renders of the CAD meshes with illustrative screws, inserts and sensor. A physical print and slicer fit check have not been verified.

## Choose a file

| File | Use |
| --- | --- |
| [Fit-test.3mf](../hardware/Fit-test.3mf) | Check the sensor, insert, screw and cable before the full print |
| [Clover.3mf](../hardware/Clover.3mf) | Both parts arranged in print orientation, in millimeters |
| [Blank-lid.3mf](../hardware/Blank-lid.3mf) | Edit or reprint just the lid |
| [Wall-tray.stl](../hardware/Wall-tray.stl) · [Blank-lid.stl](../hardware/Blank-lid.stl) | Separate meshes for other slicers and editors |

## Slicer settings

| Setting | Starting point |
| --- | --- |
| Printer | Bambu Lab P1S, 0.4 mm nozzle, textured PEI |
| Material | Plain PLA. One color works. The render uses a lavender tray and white lid. |
| Layer height | 0.20 mm |
| Walls and skins | Four walls, five top and five bottom layers |
| Infill | 20% gyroid |
| Supports and brim | Off |
| Scale | 100%. Keep the front-left 18 × 28 mm clear. |

![Bare printable parts with tray posts pointing up and flat lid beside it](../hardware/Clover-parts.png)

Print the tray wall-side down, posts up. The lid’s outer face points up. The plate textures the back of each part. Inspect the short USB bridge in the slicer. The 3MF files supply geometry and orientation, so select your own printer and filament profiles.

## Hardware and test pieces

- Four **M3 × 5 mm** brass heat-set inserts, pitch 0.5 mm, knurled outside diameter 4.5 mm, leading end 3.9 mm.
- Four **M3 × 8 mm** pan-head machine screws with heads up to 5.8 mm across.
- One #8 pan-head wall screw with an 8–9 mm head and a suitable anchor for the wall.
- Thin insulating mounting tape or electronics-compatible adhesive. See the [electronics list](wiring.md#parts-for-the-full-build).

Print both test pieces with the final settings. They do not go into the case.

1. **Insert and sensor sample.** Test one spare insert, narrow end first, in the 4.1 mm bore. Set it straight and flush. Let it cool, then check that an M3 screw turns without spinning or lifting the insert. Check the screw through a 2.6 mm spacer, the 3.5 mm clearance hole and the 16 × 21 mm window.
2. **USB sample.** Rest the board on the pad with the intended tape thickness and support its free end at the same height. Verify that the plug goes fully in and comes out easily. Adjust the [model](../hardware/enclosure.py) if needed.

![Bottom edge showing the micro-USB opening between the two vents](images/usb.jpg)

The **10.4 × 5.6 mm** opening is centered 9.8 mm above the wall-facing surface. The design assumes a rounded 9.8 × 5 mm plug tip, 0.6 mm tape and a port center 3 mm above the PCB underside. The reference board measures 25.5 × 48.25 × 12 mm with a 0.25 mm port lip. Check your actual cable and board before printing.

## Assemble

1. [Bench-test the electronics](wiring.md#bench-check), then unplug USB. Fit the inserts into the **tray posts** while the tray is empty. Leave the four lid holes and the central wall hole unthreaded.
2. Locate the upper wall screw hole and mount the tray. Center the NodeMCU on the two raised pads, micro-USB facing down. Dry-fit the cable before securing the board. Check that the pins clear the floor and the wires can bend sideways. The pads are 3 mm tall with 28.2 mm from pad surface to lid before tape.
3. Pass the white sensor through the window from behind the lid. The reference body is 15.33 × 20.29 × 7 mm and projects 4.4 mm. The breakout PCB is only 13.05 mm wide, so secure its solid end tabs to the lid. Point wires downward and leave the grille and vents clear.
4. Center each 5 mm LED behind a 2 mm opening. Leave slack to lift the lid. Check left and right from the front. Secure the bodies without covering the openings.
5. Verify that no wire is pinched. Start all four screws by hand, then tighten gently in a diagonal pattern until snug. Route the USB cable and reconnect power.
6. Optionally print the [QR label](../hardware/Label-29mm.svg) at actual size, keeping its white border. Check the 29 × 29 mm dimensions and test the link on your phone before attaching it. The included code uses `nursery-companion.local`.

[Detailed assembly measurements](../hardware/ASSEMBLY.txt) · [Remix the lid](../hardware/README.md#customize) · [Generate models and renders](../hardware/README.md#regenerate)
