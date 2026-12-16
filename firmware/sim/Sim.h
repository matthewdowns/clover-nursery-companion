// The simulated board: pin levels, the supply, the button, the service light and the clock.
#pragma once
#include <atomic>
#include <stdint.h>
#include <string>
#include "esp_system.h"

namespace sim {

struct World {
  uint32_t nowMs = 0;  // Simulated time: one millisecond per pass of the loop.
  double supplyVolts = 5.0;
  bool buttonDown = false;
  uint8_t mode[64] = {};
  uint8_t level[64] = {};
  bool attached[64] = {};
  uint32_t duty[64] = {};
  esp_reset_reason_t reason = ESP_RST_POWERON;
  std::atomic<bool> watchdog {false};
  std::string said;   // Console output since the last check.
  std::string input;  // Typed text waiting for the firmware console.
};

World& world();

// Ends this simulated boot. The launcher (tools/v2.py sim) starts the next one with the reason.
[[noreturn]] void restart(const char* reason);

}  // namespace sim
