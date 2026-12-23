// The time in UTC, from the best source so far. Pure logic, so host tests can check it.
#pragma once
#include <stdint.h>

namespace clover {

// Worst to best. A better source always replaces a worse one; a worse one never replaces a better.
enum class TimeQuality : uint8_t { Unknown, Phone, Clock, Synced };

inline const char* timeQualityName(TimeQuality quality) {
  switch (quality) {
    case TimeQuality::Unknown: return "unknown";
    case TimeQuality::Phone: return "from a phone";
    case TimeQuality::Clock: return "from the clock (DS3231)";
    case TimeQuality::Synced: return "internet time";
  }
  return "unknown";
}

class TimeKeeper {
 public:
  static constexpr uint32_t reanchorMs = 24UL * 60 * 60 * 1000;

  // Time from a source: `utc` was the time at millis() `at`. Taken if the source is at least as good
  // as the one in use, and returns whether it was.
  bool offer(TimeQuality quality, uint32_t utc, uint32_t at) {
    if (quality < quality_) return false;
    quality_ = quality;
    utc_ = utc;
    at_ = at;
    return true;
  }

  TimeQuality quality() const { return quality_; }
  bool known() const { return quality_ != TimeQuality::Unknown; }
  // `now` may be a little before the anchor here too: a task may have read millis() just before a new time came.
  uint32_t utc(uint32_t now) const { return uint32_t(utcAt(now)); }
  // The time at a moment that may be before the anchor, such as when a reading was taken.
  int64_t utcAt(uint32_t at) const {
    const int32_t ms = int32_t(at - at_);
    return int64_t(utc_) + (ms >= 0 ? ms / 1000 : -((999 - ms) / 1000));  // Rounded down, before the anchor too.
  }
  // Milliseconds into the current second.
  uint32_t millisInSecond(uint32_t now) const {
    const int32_t ms = int32_t(now - at_) % 1000;
    return uint32_t(ms < 0 ? ms + 1000 : ms);
  }

  // Moves the anchor forward each day, so millis() rolling over at 49.7 days never matters.
  void tick(uint32_t now) {
    if (int32_t(now - at_) < int32_t(reanchorMs)) return;
    const uint32_t seconds = (now - at_) / 1000;
    utc_ += seconds;
    at_ += seconds * 1000;
  }

 private:
  TimeQuality quality_ = TimeQuality::Unknown;
  uint32_t utc_ = 0;
  uint32_t at_ = 0;
};

// Quiet hours in local time. The night limit applies between start and end; they may span midnight.
struct QuietHours {
  uint16_t startMinute;  // Minutes after local midnight
  uint16_t endMinute;
  bool contains(uint16_t minute) const {
    if (startMinute == endMinute) return false;
    if (startMinute < endMinute) return minute >= startMinute && minute < endMinute;
    return minute >= startMinute || minute < endMinute;
  }
};

}  // namespace clover
