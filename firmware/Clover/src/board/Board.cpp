#include "Board.h"
#include <Arduino.h>
#include "Pins.h"

namespace clover::board {

void begin() {
  // Hold the LED data line low so the flowers stay dark until the lights module takes over.
  pinMode(pins::ledData, OUTPUT);
  digitalWrite(pins::ledData, LOW);

  pinMode(pins::button, INPUT_PULLUP);
  analogReadResolution(12);
}

uint16_t supplyPinMillivolts() { return analogReadMilliVolts(pins::supplySense); }

bool buttonDown() { return digitalRead(pins::button) == LOW; }

}  // namespace clover::board
