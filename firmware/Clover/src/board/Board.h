// The only place milestone-1 code touches pins.
#pragma once
#include <stdint.h>

namespace clover::board {

void begin();
uint16_t supplyPinMillivolts();
bool buttonDown();

}  // namespace clover::board
