[Clover](../README.md) / [Guides](README.md) / Setup

# Your first visit

You can try the whole journal before buying a sensor or printing a case. Start with a NodeMCU 1.0 (ESP-12E Module) with 4 MB flash, a micro-USB **data** cable, a computer with Arduino IDE, and a phone with Wi-Fi.

## 1. Prepare Arduino IDE

Prefer a terminal? After step 1, with the [Arduino CLI](https://arduino.github.io/arduino-cli/latest/installation/) installed, `python3 tools/clover.py setup` replaces steps 2–4 and `python3 tools/clover.py upload --new-board` replaces the next section. Both work on Windows, macOS and Linux. Use `py` in place of `python3` on Windows.

1. [Download the project ZIP](https://github.com/matthewdowns/clover-nursery-companion/archive/refs/heads/main.zip) and extract it, or clone the repository. Keep the sketch folder and all its headers together.
2. Open Arduino IDE preferences and add this line under **Additional Boards Manager URLs**.

   ```text
   https://arduino.esp8266.com/stable/package_esp8266com_index.json
   ```

3. In **Boards Manager**, search for **esp8266** and install **esp8266 by ESP8266 Community**, version **3.1.2**. See the [core installation guide](https://arduino-esp8266.readthedocs.io/en/3.1.2/installing.html) if the package is missing.
4. In **Library Manager**, install **DHT sensor library** and **Adafruit Unified Sensor** by Adafruit. Both are build dependencies even if the sensor is unplugged.

## 2. Upload the sketch

Open [NurseryCompanionWeb.ino](../NurseryCompanionWeb/NurseryCompanionWeb.ino) for the sample profile, or the [generated family sketch](personalization.md) for a personalized board. The dashboard is included. There is no separate filesystem upload.

| Arduino setting | Selection |
| --- | --- |
| Board | NodeMCU 1.0 (ESP-12E Module) |
| Port | The serial port that appears when you connect the board |
| Flash size on a new 4 MB board | 4MB (FS:2MB OTA:~1019KB) |
| Erase Flash | Only Sketch |
| Upload speed | 115200 |
| lwIP Variant | v2 Higher Bandwidth |

On an existing Clover, [back up the journal](data.md) and keep the existing filesystem layout. Close Serial Monitor if another program has the port open. Click **Upload** and wait for completion.

## 3. Connect directly

Open **Serial Monitor** at **115200 baud**, send `?`, and look for a network beginning with `Nursery-` and its password. Use the password printed by your board. Keep this output private.

On your phone, join that Wi-Fi network, choose to stay connected if warned about internet access, and visit **[http://192.168.4.1](http://192.168.4.1/)**. Break the seal on the letter, then tap the invitation to enter the garden and choose who you are. You should see **Today**. Missing room readings are expected without a sensor.

## 4. Join your home network

While connected directly, open **Connect to home Wi-Fi**. Enter a password-protected **2.4 GHz** network and select **Join Wi-Fi**. After the restart, return the phone to your home Wi-Fi and open **[http://nursery-companion.local](http://nursery-companion.local/)**. Bookmark one address on each phone.

The hotspot closes when the board reconnects. If the saved network becomes unavailable, Clover opens the hotspot after about 15 seconds and continues trying to reconnect. The setup form is available on the hotspot. For normal use, a 5 V USB wall charger can power the board.

**Network privacy** · The dashboard uses HTTP without a login. Anyone who can reach it can view, edit or erase data, including unread letters. Keep the device on a trusted network. Avoid port forwarding and public Wi-Fi.

## Troubleshooting

| Symptom | Try this |
| --- | --- |
| No serial port appears | Unplug and reconnect the board. Try a known data cable and another USB port. Check the driver for the board’s USB-to-serial chip. |
| Serial output is unreadable | Set 115200 baud, wait for startup, then send `?`. |
| The local name fails | Send `?` on USB and open the full LAN address printed by the board. Confirm both devices are on the same network. |
| The phone leaves the hotspot | Accept the no-internet warning. The hotspot only serves Clover. |
| The saved network is wrong | Send `!` in Serial Monitor to forget home Wi-Fi and return to hotspot setup. This preserves journal entries. |
| An entry vanished after switching addresses | Return to the original address and browser. [Transfer pending entries](data.md#pending-entries) before clearing browser data. |
| Lights or readings are missing | Follow the [bench check](wiring.md#bench-check) before mounting the case. |

Next · [Add the sensor and LEDs](wiring.md) or [explore the dashboard](dashboard.md)
