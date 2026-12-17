// Internet time over SNTP. The callback runs on the network task, so it only leaves the time in
// a mailbox for the main loop to collect.
#pragma once
#include <stdint.h>

namespace clover {

class Ntp {
 public:
  static constexpr const char* server = "pool.ntp.org";
  static constexpr uint32_t everyMs = 60UL * 60 * 1000;  // SNTP checks again every hour.

  // Registers for sync news. Safe before Wi-Fi exists.
  void begin();
  // Starts asking, once Wi-Fi is up (milestone 5).
  void start();
  // A sync waiting for the main loop: `utc` was the time at millis() `at`.
  bool take(uint32_t& utc, uint32_t& at);
};

}  // namespace clover
