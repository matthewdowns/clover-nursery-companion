// Decides when the room is stuffy, slowly, so one breath near the sensor changes nothing. Pure logic.
#pragma once
#include <stdint.h>

namespace clover {

class Stuffy {
 public:
  static constexpr float abovePpm = 1200;  // For holdMs
  static constexpr float untilPpm = 1000;
  static constexpr uint32_t holdMs = 10UL * 60 * 1000;

  // Called about once a second. known: the CO2 reading can be trusted.
  bool tick(bool known, float ppm, uint32_t now) {
    if (!known || ppm <= abovePpm) counting_ = false;
    if (!known || ppm < untilPpm) stuffy_ = false;
    if (!known || ppm <= abovePpm) return stuffy_;
    if (!counting_) {
      counting_ = true;
      since_ = now;
    }
    if (now - since_ >= holdMs) stuffy_ = true;
    return stuffy_;
  }

 private:
  bool counting_ = false;
  bool stuffy_ = false;
  uint32_t since_ = 0;
};

}  // namespace clover
