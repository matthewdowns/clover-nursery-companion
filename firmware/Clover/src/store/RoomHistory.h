// The room over time: a point each minute for two days or more, and one each quarter of an hour for a
// year. Points wait in memory and go to flash once an hour, so a power cut costs an hour of graph and
// never a care record.
//
//   room/m<day>     minute points, one file a day; the newest 3 are kept
//   room/q<yyyymm>  quarter-hour averages, one file a month; the newest 13 are kept
//   frame: 0xC7 | count u8 | first minute since 1970 u32 | that many points of 8 bytes | check u16
//
// The store task adds points and saves them. The web server reads them. The main loop calls nothing.
#pragma once
#include <stdint.h>
#include <mutex>
#include "../core/StateStore.h"
#include "Flash.h"
#include "RoomPoint.h"

namespace clover {

class RoomHistory {
 public:
  static constexpr uint32_t sampleEveryMs = 5000;
  static constexpr uint32_t flushEveryMs = 60UL * 60 * 1000;
  static constexpr uint32_t freshMs = 60000;      // An older reading is a gap.
  static constexpr uint16_t pendingMax = 2880;    // Two days of minutes while the time is unknown
  static constexpr uint16_t readMax = 1500;       // Points in one read
  static constexpr uint8_t daysKept = 3;
  static constexpr uint8_t monthsKept = 13;
  static constexpr uint8_t monthsWhenFull = 3;    // Once family records need the space

  explicit RoomHistory(Flash& flash) : flash_(flash) {}
  ~RoomHistory();
  bool begin(uint32_t now);
  // The room as it is now, every sampleEveryMs. Each minute of samples becomes one point.
  void sample(const Readings& readings, const TimeKeeper& time, uint32_t now);
  // Saves what's waiting, once the time is known: whole quarters every hour, or all of it before a
  // planned restart. Returns false if flash wouldn't take it; it stays in memory.
  bool flush(const TimeKeeper& time, uint32_t now, bool all);
  bool flushDue(uint32_t now) const { return now - flushedAt_ >= flushEveryMs; }
  // Removes the oldest file that's past its keep, one at a time. True if there may be another.
  bool trim();
  void keepMonths(uint8_t months) { months_ = months; }
  // What's waiting in memory, when Clover starts over. Its files go with all the others.
  void forget();

  // `count` points from `from` (a multiple of `step`), `step` being 60 or 900 seconds.
  void read(uint32_t from, uint32_t step, uint16_t count, const TimeKeeper& time, RoomPoint* out);
  uint16_t pending() const { return count_; }

 private:
  struct Waiting {
    uint32_t at;  // millis() in the middle of the minute, since the time may not be known yet
    RoomPoint point;
  };
  static constexpr uint8_t hourMinutes = 60;
  static constexpr uint32_t frameMax = 8 + hourMinutes * 8;
  static constexpr uint32_t windowBytes = 4096;

  const Waiting& waiting(uint16_t i) const { return ring_[(first_ + i) % pendingMax]; }
  void close();
  bool saveHour(uint32_t hour, RoomPoint (&minutes)[hourMinutes]);
  bool append(const char* name, uint32_t firstMinute, uint8_t step, const RoomPoint* points, uint8_t count);
  void readFile(const char* name, uint32_t firstMinute, uint8_t step, uint16_t count, RoomPoint* out);

  Flash& flash_;
  std::mutex lock_;
  Waiting* ring_ = nullptr;  // In PSRAM
  uint8_t* bytes_ = nullptr;  // For reading files
  uint16_t first_ = 0;
  uint16_t count_ = 0;
  RoomAverage average_;
  bool any_ = false;
  bool timed_ = false;       // Whether this minute is a real one or counted from start-up
  uint32_t minute_ = 0;
  uint32_t minuteStart_ = 0;
  uint32_t sampledAt_ = 0;
  uint32_t flushedAt_ = 0;
  uint8_t months_ = monthsKept;
};

}  // namespace clover
