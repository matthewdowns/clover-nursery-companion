#include "Board.h"
#include <Arduino.h>
#include "Pins.h"

namespace clover::board {

namespace {
constexpr uint32_t pwmHz = 5000;
constexpr uint8_t pwmBits = 8;
// The service light sits in a dark well, so half of full drive is plenty.
constexpr uint16_t level = 128;
Rgb shown {1, 1, 1};  // Forces the first write.
}  // namespace

void begin() {
  // Hold the LED data line low so the flowers stay dark until the lights module takes over.
  pinMode(pins::ledData, OUTPUT);
  digitalWrite(pins::ledData, LOW);

  pinMode(pins::button, INPUT_PULLUP);
  analogReadResolution(12);

  ledcAttach(pins::statusRed, pwmHz, pwmBits);
  ledcAttach(pins::statusGreen, pwmHz, pwmBits);
  ledcAttach(pins::statusBlue, pwmHz, pwmBits);
  showStatus(colours::off);
}

uint16_t supplyPinMillivolts() { return analogReadMilliVolts(pins::supplySense); }

bool buttonDown() { return digitalRead(pins::button) == LOW; }

void showStatus(Rgb colour) {
  if (colour == shown) return;
  shown = colour;
  ledcWrite(pins::statusRed, colour.r * level / 255);
  ledcWrite(pins::statusGreen, colour.g * level / 255);
  ledcWrite(pins::statusBlue, colour.b * level / 255);
}

}  // namespace clover::board
