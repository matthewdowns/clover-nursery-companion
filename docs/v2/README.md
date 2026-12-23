[Clover](../../README.md) / v2 design

# Clover v2

Clover v2 is a new device, not an upgrade. It reuses no v1 hardware, firmware or data formats, and nothing migrates from v1. v1 stays on `main` and still gets fixes. v2 is designed on the `v2` branch, and these pages replace the v1 guides when v2 ships.

v1 was the prototype: a NodeMCU on jumper wires inside a roomy case. v2 is the same idea built small:

- a XIAO ESP32-C5 board on a small piece of perfboard;
- parts anyone can buy, with no custom circuit board;
- one USB-C cable from an ordinary phone charger;
- a screw or clip for every part, with very little hot glue.

## Design stages

1. **[Wiring](wiring.md):** parts and prices, soldering the board step by step, and the bench checks.
2. **[Housing](../../hardware/v2/README.md):** the printed case, the parts inside it and how it goes together.
3. **[Core firmware](firmware.md):** sensors, lights, clock, Wi-Fi, updates and the service button. *Built and simulated; bench checks wait for hardware.*
4. **Web app:** the interface on the phones. *Current stage.* The board's side of it comes first:
   - done: the family's records, settings, room history and the [API](api.md), with parents' phones, helpers, keys for other things, the flowers' lights, restoring a backup, starting over, and setup over the hotspot;
   - next: [the app itself](app.md). A stub page stands in for it.
5. **[Your other things](connect.md):** Siri, NFC stickers, scripts and [Home Assistant](home-assistant.md), each with a key that does only what you ticked. *Every recipe runs against the simulator; real phones and real homes still have to try them.*

[The plan](plan.md) has what is left, in order, and the known gaps.

## Ground rules

- **The web app is the only interface.** The device has no screen, no speaker and no controls for everyday use. The one button, the Boot button already on the XIAO, is for setup and checks. The flowers show the answer for a few seconds, and only when asked.
- **No part is required.** Every sensor, the clock battery, the antenna and the lights are optional. A dead or missing part is reported in the app and never stops the device.
- **No batteries except the clock's coin cell.** The device runs from an ordinary USB-C phone charger.
- **Family builds choose their lights:** LED type, count, colours and brightness cap, set the same way as the family profile.
- **Updates go over Wi-Fi.** The first install goes through the same USB-C port that powers Clover, from [a web page](firmware.md#the-install-page).

Clover is a companion, not a safety device. It isn't a medical monitor, and it doesn't detect smoke, gas or carbon monoxide.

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

- **Matter over Wi-Fi:** today, Clover reaches Apple Home, Google Home and Alexa [through Home Assistant](home-assistant.md#apple-home-google-home-and-alexa), which can also switch a smart-plug humidifier to keep the room at 30–50 % humidity. With Matter, that would work without a computer that runs Home Assistant. Wi-Fi rather than Thread, so nobody needs to own a Thread border router.
- **HTTPS:** phones use plain HTTP on the home network for now. There are no accounts: each phone has its own key.
