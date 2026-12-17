// Local time from a POSIX timezone string, such as "CST6CDT,M3.2.0,M11.1.0" or "<+0530>-5:30".
// Our own parser, so the board and the simulator agree on every platform. Pure logic.
#pragma once
#include <stdint.h>
#include "../core/Calendar.h"

namespace clover {

class TimeZone {
 public:
  // False if the string isn't a POSIX timezone. The zone then stays UTC.
  bool parse(const char* posix);

  // Seconds to add to UTC for local time at `utc`, and whether daylight saving applies.
  int32_t offsetAt(uint32_t utc, bool* dst = nullptr) const;
  CivilTime local(uint32_t utc, bool* dst = nullptr) const;
  const char* name(bool dst) const { return dst ? dstName_ : stdName_; }
  bool hasDst() const { return hasDst_; }

 private:
  struct Rule {
    char kind = 'M';    // 'J': day 1–365 without Feb 29; 'D': day 0–365; 'M': month, week, weekday
    uint16_t day = 0;   // J and D
    uint8_t month = 0;  // M
    uint8_t week = 0;   // M: 1–4, or 5 for the last
    uint8_t weekday = 0;
    int32_t time = 7200;  // Local seconds after midnight; 02:00 unless the rule says otherwise
  };
  static int64_t transition(const Rule& rule, uint16_t year);

  char stdName_[12] = "UTC";
  char dstName_[12] = "";
  int32_t stdOffset_ = 0;  // East of UTC, in seconds
  int32_t dstOffset_ = 0;
  bool hasDst_ = false;
  Rule start_;
  Rule end_;
};

}  // namespace clover
