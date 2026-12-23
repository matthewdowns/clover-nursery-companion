#include "RoomHistory.h"
#include <esp_heap_caps.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "../core/Calendar.h"
#include "Record.h"

namespace clover {

namespace {

constexpr uint8_t marker = 0xC7;
constexpr uint32_t frameHeader = 6;
constexpr uint32_t quarter = 15;
constexpr uint32_t dayMinutes = 1440;

void dayFile(uint32_t minute, char (&out)[24]) {
  snprintf(out, sizeof out, "room/m%u", unsigned(minute / dayMinutes));
}

void monthFile(uint32_t minute, char (&out)[24]) {
  const CivilTime t = civilFromUtc(minute * 60);
  snprintf(out, sizeof out, "room/q%04u%02u", t.year, t.month);
}

uint16_t check(const uint8_t* data, uint32_t size) { return uint16_t(crc32(data, size)); }

const Reading& readingOf(const Readings& r, uint8_t column) {
  switch (column) {
    case 0: return r.co2;
    case 1: return r.temperature;
    case 2: return r.humidity;
    case 3: return r.vocIndex;
    case 4: return r.noxIndex;
  }
  return r.lux;
}

}  // namespace

RoomHistory::~RoomHistory() {
  heap_caps_free(ring_);
  heap_caps_free(bytes_);
}

bool RoomHistory::begin(uint32_t now) {
  flushedAt_ = sampledAt_ = now;
  ring_ = static_cast<Waiting*>(heap_caps_malloc(sizeof(Waiting) * pendingMax, MALLOC_CAP_SPIRAM));
  bytes_ = static_cast<uint8_t*>(heap_caps_malloc(windowBytes, MALLOC_CAP_SPIRAM));
  if (!ring_ || !bytes_) return false;
  if (!flash_.ready()) return true;  // Two days still fit in memory.
  std::lock_guard<std::mutex> hold(flash_.lock());
  std::lock_guard<std::mutex> burst(flashGate());
  const int made = lfs_mkdir(flash_.fs(), "room");
  return made == 0 || made == LFS_ERR_EXIST;
}

void RoomHistory::sample(const Readings& readings, const TimeKeeper& time, uint32_t now) {
  std::lock_guard<std::mutex> hold(lock_);
  if (!ring_) return;
  const bool timed = time.known();
  const uint32_t minute = timed ? time.utc(now) / 60 : now / 60000;
  if (any_ && (timed != timed_ || minute != minute_)) close();
  if (!any_) {
    any_ = true;
    timed_ = timed;
    minute_ = minute;
    minuteStart_ = now;
  }
  sampledAt_ = now;
  for (uint8_t c = 0; c < roomColumns; ++c) {
    const Reading& reading = readingOf(readings, c);
    if (reading.quality != Quality::Good && reading.quality != Quality::Reduced) continue;
    if (now - reading.at < freshMs) average_.add(c, reading.value);
  }
}

void RoomHistory::close() {
  any_ = false;
  if (count_ == pendingMax) {  // The oldest goes.
    first_ = uint16_t((first_ + 1) % pendingMax);
    --count_;
  }
  ring_[(first_ + count_) % pendingMax] = {minuteStart_ + (sampledAt_ - minuteStart_) / 2, average_.take()};
  ++count_;
}

bool RoomHistory::flush(const TimeKeeper& time, uint32_t now, bool all) {
  std::lock_guard<std::mutex> hold(lock_);
  if (!ring_) return false;
  flushedAt_ = now;
  if (!time.known()) return true;
  if (!flash_.ready()) return false;
  if (all && any_) close();
  const uint32_t limit = all ? UINT32_MAX : time.utc(now) / 60 / quarter * quarter;
  while (count_) {
    // One hour at a time, so the minutes share a day and the quarters a month.
    RoomPoint minutes[hourMinutes];
    const int64_t first = time.utcAt(waiting(0).at) / 60;
    if (first >= limit) break;
    const uint32_t hour = uint32_t(first / hourMinutes * hourMinutes);
    uint16_t taken = 0;
    for (; taken < count_; ++taken) {
      const int64_t minute = time.utcAt(waiting(taken).at) / 60;
      if (minute < hour || minute >= hour + hourMinutes || minute >= limit) break;
      if (!waiting(taken).point.empty()) minutes[minute - hour] = waiting(taken).point;
    }
    if (!saveHour(hour, minutes)) return false;
    first_ = uint16_t((first_ + taken) % pendingMax);
    count_ = uint16_t(count_ - taken);
  }
  return true;
}

bool RoomHistory::saveHour(uint32_t hour, RoomPoint (&minutes)[hourMinutes]) {
  char name[24];
  std::lock_guard<std::mutex> hold(flash_.lock());
  dayFile(hour, name);
  if (!append(name, hour, 1, minutes, hourMinutes)) return false;
  // Each quarter is averaged from all of its minutes on flash, some of which may have been saved
  // before a restart. The later average replaces the earlier one.
  RoomPoint whole[hourMinutes];
  readFile(name, hour, 1, hourMinutes, whole);
  RoomPoint quarters[hourMinutes / quarter];
  for (uint32_t q = 0; q < hourMinutes / quarter; ++q) {
    bool fresh = false;
    RoomAverage average;
    for (uint32_t m = q * quarter; m < (q + 1) * quarter; ++m) {
      fresh |= !minutes[m].empty();
      average.add(whole[m]);
    }
    if (fresh) quarters[q] = average.take();
  }
  monthFile(hour, name);
  return append(name, hour, quarter, quarters, hourMinutes / quarter);
}

// Needs the storage lock.
bool RoomHistory::append(const char* name, uint32_t firstMinute, uint8_t step, const RoomPoint* points, uint8_t count) {
  while (count && points[count - 1].empty()) --count;
  while (count && points[0].empty()) {
    ++points;
    --count;
    firstMinute += step;
  }
  if (!count) return true;
  uint8_t frame[frameMax];
  frame[0] = marker;
  frame[1] = count;
  memcpy(frame + 2, &firstMinute, 4);
  for (uint8_t i = 0; i < count; ++i) memcpy(frame + frameHeader + i * 8, &points[i].bits, 8);
  const uint32_t size = frameHeader + count * 8u;
  const uint16_t sum = check(frame, size);
  memcpy(frame + size, &sum, 2);

  std::lock_guard<std::mutex> burst(flashGate());
  bool saved;
  {
    FlashFile file(flash_);
    saved = file.open(name, LFS_O_WRONLY | LFS_O_CREAT | LFS_O_APPEND) && file.append(frame, size + 2);
    saved = file.close() && saved;
  }
  if (!saved) flash_.remount();
  return saved;
}

// Needs the storage lock. Later frames win.
void RoomHistory::readFile(const char* name, uint32_t firstMinute, uint8_t step, uint16_t count, RoomPoint* out) {
  FlashFile file(flash_);
  if (!file.open(name, LFS_O_RDONLY)) return;
  uint32_t have = 0;
  while (true) {
    const long got = file.read(bytes_ + have, windowBytes - have);
    if (got <= 0) return;
    have += uint32_t(got);
    uint32_t at = 0;
    while (have - at >= frameHeader) {
      const uint8_t* frame = bytes_ + at;
      const uint32_t size = frameHeader + frame[1] * 8u;
      if (frame[0] != marker || frame[1] == 0 || frame[1] > hourMinutes) {
        ++at;
        continue;
      }
      if (have - at < size + 2) break;
      uint16_t sum;
      memcpy(&sum, frame + size, 2);
      if (sum != check(frame, size)) {
        ++at;
        continue;
      }
      uint32_t minute;
      memcpy(&minute, frame + 2, 4);
      for (uint8_t i = 0; i < frame[1]; ++i, minute += step) {
        if (minute < firstMinute || (minute - firstMinute) / step >= count) continue;
        RoomPoint point;
        memcpy(&point.bits, frame + frameHeader + i * 8, 8);
        if (!point.empty()) out[(minute - firstMinute) / step] = point;
      }
      at += size + 2;
    }
    memmove(bytes_, bytes_ + at, have - at);
    have -= at;
  }
}

void RoomHistory::read(uint32_t from, uint32_t step, uint16_t count, const TimeKeeper& time, RoomPoint* out) {
  for (uint16_t i = 0; i < count; ++i) out[i] = RoomPoint();
  std::lock_guard<std::mutex> hold(lock_);
  if (!ring_ || !count) return;
  const uint8_t minutes = uint8_t(step / 60);
  const uint32_t first = from / 60;
  const uint32_t last = first + (count - 1u) * minutes;
  if (flash_.ready()) {
    std::lock_guard<std::mutex> storage(flash_.lock());
    char name[24], seen[24] = "";
    for (uint32_t day = first / dayMinutes; day <= last / dayMinutes; ++day) {
      if (minutes == 1) dayFile(day * dayMinutes, name);
      else monthFile(day * dayMinutes, name);
      if (strcmp(name, seen) == 0) continue;
      strcpy(seen, name);
      readFile(name, first, minutes, count, out);
    }
  }
  if (!time.known()) return;
  // Then what's still waiting to be saved.
  RoomAverage average;
  int64_t slot = -1;
  auto put = [&] {
    const RoomPoint point = average.take();
    if (slot >= 0 && slot < count && !point.empty()) out[slot] = point;
  };
  for (uint16_t i = 0; i < count_; ++i) {
    const int64_t minute = time.utcAt(waiting(i).at) / 60;
    const int64_t place = minute < first ? -1 : (minute - first) / minutes;
    if (place != slot) put();
    slot = place;
    average.add(waiting(i).point);
  }
  put();
}

void RoomHistory::forget() {
  std::lock_guard<std::mutex> hold(lock_);
  first_ = count_ = 0;
  average_ = RoomAverage();
  any_ = false;
  months_ = monthsKept;
}

bool RoomHistory::trim() {
  if (!flash_.ready()) return false;
  std::lock_guard<std::mutex> hold(flash_.lock());
  uint32_t oldest[2] = {UINT32_MAX, UINT32_MAX};
  uint32_t files[2] = {};
  lfs_dir_t dir;
  if (lfs_dir_open(flash_.fs(), &dir, "room") != 0) return false;
  lfs_info info;
  while (lfs_dir_read(flash_.fs(), &dir, &info) > 0) {
    if (info.type != LFS_TYPE_REG || (info.name[0] != 'm' && info.name[0] != 'q')) continue;
    const int which = info.name[0] == 'q';
    const uint32_t number = uint32_t(strtoul(info.name + 1, nullptr, 10));
    ++files[which];
    if (number < oldest[which]) oldest[which] = number;
  }
  lfs_dir_close(flash_.fs(), &dir);
  for (int which = 0; which < 2; ++which) {
    if (files[which] <= (which ? months_ : daysKept)) continue;
    char name[24];
    snprintf(name, sizeof name, "room/%c%u", which ? 'q' : 'm', unsigned(oldest[which]));
    std::lock_guard<std::mutex> burst(flashGate());
    if (lfs_remove(flash_.fs(), name) == 0) return true;
    flash_.remount();
    return false;
  }
  return false;
}

}  // namespace clover
