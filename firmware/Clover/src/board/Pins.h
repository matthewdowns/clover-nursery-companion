// XIAO ESP32-C5 pin map. See docs/v2/wiring.md#pin-map before changing anything here.
// D2 (GPIO25) and D3 (GPIO7) are boot strapping pins, and D6 (GPIO11) carries the boot log,
// so none of them drive anything. D1, D8, D9 and D10 are free.
#pragma once
#include <Arduino.h>

namespace clover::pins {

constexpr uint8_t supplySense = D0;  // GPIO1, ADC: the XIAO's 5V pin through 100 kΩ / 47 kΩ
constexpr uint8_t sda = D4;          // GPIO23
constexpr uint8_t scl = D5;          // GPIO24
constexpr uint8_t ledData = D7;      // GPIO12, through 330 Ω to the first light plate
constexpr uint8_t button = 28;       // The XIAO's own Boot button, to GND. Held at power-on, it starts USB download mode.

}  // namespace clover::pins
