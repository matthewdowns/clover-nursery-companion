[Clover](../../README.md) / v2 design

# Clover v2

Clover v2 is a new device, not an upgrade. It reuses no v1 hardware, firmware or data formats, and nothing migrates from v1. v1 stays on `main` and still gets fixes. v2 is designed on the `v2` branch, and these pages replace the v1 guides when v2 ships.

v1 was the prototype: a NodeMCU on jumper wires inside a roomy case. v2 is the same idea built small:

- a headerless XIAO ESP32-C5 board;
- short soldered silicone wires;
- a screw or clip for every part, with very little hot glue.

## Design stages

1. **[Wiring](wiring.md):** parts, power path, pin map and the board layout plan.
2. **[Housing](housing.md):** the backplate and shell, sensor pod, USB well and antenna port. This stage starts with sketches, before any CAD.
3. **[Core firmware](firmware.md):** sensors, lights, clock, Wi-Fi, updates and the service light. *Built and simulated; bench checks wait for hardware.*
4. **Web app:** the interface on the phones. *Current stage.* The board's side of it comes first:
   - done: the family's records, settings, room history and the [API](api.md), with the first phone joining by a setup code;
   - next: more phones and helpers, restore, setup over the hotspot, lights from the app;
   - then: the app itself. A stub page stands in for it.

## Ground rules

- **The web app is the only interface.** The device has no screen, no speaker and no controls for everyday use. Only one person ever touches the device: the technician, using the service button and power switch hidden in the bottom well.
- **No part is required.** Every sensor, the clock battery, the antenna and the lights are optional. A dead or missing part is reported in the app and never stops the device.
- **No batteries except the clock's coin cell.** The device runs from a USB-C wall charger.
- **Family builds choose their lights:** LED type, count, colours and brightness cap, set the same way as the family profile.
- **Updates go over Wi-Fi.** The board's own USB port stays inside the shell and is only for recovery.

## Ruled out

| Idea | Why not |
| --- | --- |
| Screen or buttons for everyday use | The web app does this better, and a wall unit can't be reached from a nursing chair. |
| Speaker or buzzer | A fault or compromise could play loud sound beside a sleeping baby. |
| microSD, SSD or a Linux board for photos | Photos and video stay on the phones. Extra storage adds cost, heat and failure points. |
| LiPo battery | Fire risk, and charging warms the temperature sensor. |
| Motion sensor or path light | Not needed. |
| Barrel-jack or wide-input power | Every common charger is USB. USB-C with fixed 5 V is simpler and can't be over-volted. |

## Later

- **Matter over Thread:** the ESP32-C5 has an 802.15.4 radio. The device could share temperature, humidity and CO₂ with Apple Home or Google Home, and switch a smart-plug humidifier to keep the room at 40–60 % humidity.
- **HTTPS:** phones use plain HTTP on the home network for now. There are no accounts: each phone has its own key.
