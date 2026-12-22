// Keeps the time: internet time, then the DS3231, then a phone. Keeps the DS3231 right, works out
// local time and quiet hours. Records use UTC; quiet hours use local time.
#pragma once
#include <Arduino.h>
#include "../core/StateStore.h"
#include "../sensors/Sensors.h"
#include "Ntp.h"
#include "TimeKeeper.h"
#include "TimeZone.h"

namespace clover {

class TimeService {
 public:
  static constexpr size_t zoneRuleMax = 63;
  static constexpr int32_t clockToleranceS = 2;  // Internet time rewrites the DS3231 if it's further off.

  TimeService(Sensors& sensors, StateStore& store) : sensors_(sensors), store_(store) {}

  void begin(Print& log);
  void tick(uint32_t now);
  // A phone's time, in UTC. False if a better source is in use. If the DS3231 has lost its time,
  // the phone's time sets it.
  bool fromPhone(uint32_t utc, uint32_t now);

  // The zone and quiet hours from the settings. A rule that can't be read keeps the old zone.
  bool setZone(const char* rule);
  void setQuietHours(const QuietHours& quiet) { quiet_ = quiet; }

  const TimeKeeper& keeper() const { return keeper_; }
  const TimeZone& zone() const { return zone_; }
  const char* zoneRule() const { return rule_; }
  const QuietHours& quietHours() const { return quiet_; }
  // In quiet hours by local time. Never while the time is unknown.
  bool quiet(uint32_t now) const;
  Ntp& ntp() { return ntp_; }

 private:
  void setClockSoon(const char* source, const char* why);

  Sensors& sensors_;
  StateStore& store_;
  Print* log_ = nullptr;
  Ntp ntp_;
  TimeKeeper keeper_;
  TimeZone zone_;
  char rule_[zoneRuleMax + 1] = "UTC0";
  QuietHours quiet_ {0, 0};
  uint32_t seenReads_ = 0;
  bool compareAfterSync_ = false;
  bool writeWanted_ = false;
  const char* writeSource_ = "";
  char writeWhy_[40] = "";
};

}  // namespace clover
