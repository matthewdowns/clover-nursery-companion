// The only place milestone-1 code touches pins.
#pragma once
#include <stdint.h>
#include "../status/StatusLight.h"

namespace clover::board {

void begin();
uint16_t supplyPinMillivolts();
bool buttonDown();
void showStatus(Rgb colour);

}  // namespace clover::board
