// The simulated board: pin levels, the supply, the button, the service light, the clock,
// and the room and sensor parts on the I²C bus.
#pragma once
#include <atomic>
#include <stddef.h>
#include <stdint.h>
#include <string>
#include "esp_system.h"

namespace sim {

// What the simulated sensors sense.
struct Room {
  double co2 = 600;          // ppm
  double temperature = 21.5; // °C
  double humidity = 45;      // %RH
  double voc = 30000;        // SGP41 raw VOC signal: about 30000 in clean air, lower with more VOC
  double nox = 15000;        // SGP41 raw NOx signal
  double lux = 120;
};

// Parts that can be unplugged. The pod is the CO2 board and the VOC board together.
enum PartId { Co2Part, VocPart, LightPart, ClockPart, partCount };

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
  Room room;
  bool plugged[partCount] = {true, true, true, true};
  bool coinCell = true;
  double clockUtcAtBoot = 1767225600;  // The DS3231's time when this boot started: 2026-01-01 00:00 UTC.
  bool clockStopped = false;           // The DS3231's oscillator-stop flag.
  int jam = 0;                         // SDA held low: > 0 until that many SCL clocks, < 0 for good.
  bool wireStarted = false;
  std::string said;   // Console output since the last check.
  std::string input;  // Typed text waiting for the firmware console.
};

World& world();

// The sensor parts, in Parts.cpp.
uint8_t i2cWrite(uint8_t address, const uint8_t* data, size_t length);  // Wire's codes: 0 ok, 2 NACK, 5 timeout
size_t i2cRead(uint8_t address, uint8_t* data, size_t length);          // Bytes sent; 0 is a NACK.
void sclRose();                                                          // A recovery clock on SCL
void plug(PartId part, bool in);
// Power to the parts was cut and restored: they start fresh, and the clock needs its coin cell.
void powerCycleParts();
// The hardware state that outlives a simulated restart, as one word, and back.
std::string saveHardware();
void loadHardware(const std::string& saved);

// Ends this simulated boot. The launcher (tools/v2.py sim) starts the next one with the reason.
[[noreturn]] void restart(const char* reason);

}  // namespace sim
