[Clover](../README.md) / [Guides](README.md) / Wiring

# Wire the sensor and lights

Try the [USB-only setup](getting-started.md) first. The DHT and both lights are optional. **Unplug USB before moving wires.** The NodeMCU supplies the sensor from its 3V3 pin. No separate breadboard supply is needed.

[![Schematic showing DHT22 on D5 and independent resistor and LED branches on D7 and D6 returning to GND](images/wiring.svg)](images/wiring.svg)

[Open the scalable schematic](images/wiring.svg) · [Print one landscape page](images/wiring.pdf)

The drawing groups connections by function. Match the **printed pin labels** on your board and module. The positions in the schematic do not represent the physical order of the pins.

## Parts for the full build

| Quantity | Part | Notes |
| ---: | --- | --- |
| 1 | NodeMCU 1.0, ESP-12E | Micro-USB board and data cable |
| 1 | DHT22 or AM2302 module | Use a module that supports 3.3 V |
| 2 | Ordinary two-lead LEDs | The lid accommodates 5 mm LEDs behind 2 mm openings. Diffused amber or warm white works well. |
| 2 | 2.2 kΩ resistors | One in series with each LED |
| 1 if needed | 10 kΩ resistor | DATA pull-up if the sensor lacks one |
| As needed | Jumpers, insulated wire, M2 screws and inserts for the board | Leave slack between lid and tray. |

## Pin map

| NodeMCU label | GPIO | Connect to |
| --- | --- | --- |
| 3V3 | — | Sensor VCC or + |
| D5 | 14 | Sensor DATA, OUT or S |
| D7 | 13 | 2.2 kΩ resistor → **left** LED long lead (+) |
| D6 | 12 | Separate 2.2 kΩ resistor → **right** LED long lead (+) |
| GND or G | — | Sensor GND or − and both LED short leads (−) |

Left and right are viewed from the **front** of the mounted case. When working from the back of the lid, the sides reverse. Mark the wires before attaching them.

### Sensor

For a **three-pin breakout**, follow its markings. Pin order varies. If the board includes a pull-up between DATA and VCC, omit the extra resistor.

For a **bare four-pin DHT22**, face the grille toward you with the pins pointing down. From left to right connect pin 1 to 3V3, pin 2 to D5, leave pin 3 open, and connect pin 4 to GND. Add the 10 kΩ resistor between pins 1 and 2. Keep the data pull-up on 3V3.

The sketch defaults to DHT22. For a DHT11, change `sensorType` in the [sketch](../NurseryCompanionWeb/NurseryCompanionWeb.ino) before compiling. Check the physical window separately.

### Lights

Connect each resistor in series with its LED. Both short leads may share a ground connection with the sensor. If using a breadboard, connect one NodeMCU GND pin to a spare strip of connected holes and plug the three returns into that strip. Insulate exposed joints before installation.

## Bench check

1. Reconnect USB and open the dashboard so the phone can set the clock. Open **Room** and wait for a reading.
2. Under **Settings → Lights**, choose **Gentle · 8%**, then **Test L → R**. Each side should light for three seconds. Check quiet hours if the test stays dark. The NodeMCU's onboard LEDs are separate.
3. If one side stays dark, unplug USB and check its polarity, resistor, and ground. If the sequence is reversed, swap the two GPIO leads. If readings are missing, check DATA, the pull-up and the configured sensor type.
4. Once both tests pass, [fit the case](enclosure.md). Keep the grille and vents open.

## References

[NodeMCU pin definitions in ESP8266 core 3.1.2](https://github.com/esp8266/Arduino/blob/3.1.2/variants/nodemcu/pins_arduino.h) · [Adafruit DHT pinout and pull-up guide](https://learn.adafruit.com/dht/connecting-to-a-dhtxx-sensor) · [Clover firmware](../NurseryCompanionWeb/NurseryCompanionWeb.ino)
