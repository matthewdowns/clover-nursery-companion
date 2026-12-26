#include "TimeService.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "../Device.h"

namespace clover {

void TimeService::begin(Print& log) {
  log_ = &log;
  if (!setZone(device::posixTimezone)) log.println("The timezone in the device settings isn't a POSIX timezone. Using UTC.");
  quiet_ = {device::quietStartMinute, device::quietEndMinute};
  ntp_.begin();
}

bool TimeService::setZone(const char* rule) {
  TimeZone zone;
  if (strlen(rule) > zoneRuleMax || !zone.parse(rule)) return false;
  zone_ = zone;
  strcpy(rule_, rule);
  return true;
}

void TimeService::tick(uint32_t now) {
  uint32_t utc, at;
  if (ntp_.take(utc, at)) {
    const bool first = keeper_.quality() != TimeQuality::Synced;
    keeper_.offer(TimeQuality::Synced, utc, at);
    if (first) {
      const CivilTime t = civilFromUtc(utc);
      log_->printf("Internet time: %04u-%02u-%02u %02u:%02u:%02u UTC\n", t.year, t.month, t.day, t.hour, t.minute,
                   t.second);
    }
    // Read the DS3231 again, and compare once the new reading is in.
    if (sensors_.clockOk()) {
      sensors_.rereadClock();
      compareAfterSync_ = true;
    }
  }

  if (sensors_.clockReads() != seenReads_) {
    seenReads_ = sensors_.clockReads();
    const ClockReading clock = store_.snapshot().clock;
    if (clock.valid) keeper_.offer(TimeQuality::Clock, clock.utc, clock.at);
    if (compareAfterSync_ && keeper_.quality() == TimeQuality::Synced) {
      compareAfterSync_ = false;
      const int64_t off = int64_t(clock.utc) - keeper_.utcAt(clock.at);
      if (!clock.valid) {
        setClockSoon("internet time", "it had lost its time");
      } else if (llabs(off) > clockToleranceS) {
        char why[40];
        snprintf(why, sizeof why, "it was %lld s %s", (long long)llabs(off), off > 0 ? "fast" : "slow");
        setClockSoon("internet time", why);
      }
    }
  }

  // Written at the start of a second, so the DS3231 starts its second in step.
  if (writeWanted_ && keeper_.known() && keeper_.millisInSecond(now) < 5) {
    writeWanted_ = false;
    sensors_.writeClock(keeper_.utc(now), now - keeper_.millisInSecond(now));
    log_->printf("Clock set from %s: %s.\n", writeSource_, writeWhy_);
  }
  keeper_.tick(now);
}

bool TimeService::fromPhone(uint32_t utc, uint32_t now) {
  if (!keeper_.offer(TimeQuality::Phone, utc, now)) return false;
  if (sensors_.clockLost()) setClockSoon("a phone's time", "it had lost its time");
  return true;
}

bool TimeService::quiet(uint32_t now) const {
  if (!keeper_.known()) return false;
  const CivilTime local = zone_.local(keeper_.utc(now));
  return quiet_.contains(uint16_t(local.hour * 60 + local.minute));
}

void TimeService::setClockSoon(const char* source, const char* why) {
  writeWanted_ = true;
  writeSource_ = source;
  snprintf(writeWhy_, sizeof writeWhy_, "%s", why);
}

}  // namespace clover
