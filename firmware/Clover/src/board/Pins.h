// XIAO ESP32-C5 pin map. See docs/v2/wiring.md#pin-map before changing anything here.
// D2 (GPIO25) and D3 (GPIO7) are boot strapping pins, and D6 (GPIO11) carries the boot log,
// so none of them drive anything.
#pragma once
#include <Arduino.h>

namespace clover::pins {

constexpr uint8_t supplySense = D0;  // GPIO1, ADC: 5V_SW through 100 kΩ / 47 kΩ
constexpr uint8_t button = D1;       // GPIO0, to GND, internal pull-up
constexpr uint8_t sda = D4;          // GPIO23
constexpr uint8_t scl = D5;          // GPIO24
constexpr uint8_t ledData = D7;      // GPIO12, through 330 Ω to the first light plate
constexpr uint8_t statusRed = D8;    // GPIO8, through 470 Ω
constexpr uint8_t statusGreen = D9;  // GPIO9, through 100 Ω
constexpr uint8_t statusBlue = D10;  // GPIO10, through 100 Ω

}  // namespace clover::pins
