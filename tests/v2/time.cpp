// Host tests for time: POSIX timezones, choosing a time source, and quiet hours.
// Transition instants come from Python's zoneinfo for 2026.
// c++ -std=c++17 -Ifirmware/Clover/src tests/v2/time.cpp firmware/Clover/src/time/TimeZone.cpp
//     firmware/Clover/src/core/Calendar.cpp -o v2-time-test
#include <assert.h>
#include <stdio.h>
#include <initializer_list>
#include <string>
#include "time/TimeKeeper.h"
#include "time/TimeZone.h"

using namespace clover;

// The offset just before and at a transition.
static void changesAt(const TimeZone& zone, uint32_t at, int32_t before, int32_t after) {
  bool dst = false;
  assert(zone.offsetAt(at - 1) == before);
  assert(zone.offsetAt(at, &dst) == after);
}

static void zoneTests() {
  TimeZone utc;
  assert(utc.parse("UTC0") && utc.offsetAt(1797532046) == 0 && !utc.hasDst());

  TimeZone chicago;
  assert(chicago.parse("CST6CDT,M3.2.0,M11.1.0") && chicago.hasDst());
  changesAt(chicago, 1772956800, -21600, -18000);  // 2026-03-08 08:00 UTC
  changesAt(chicago, 1793516400, -18000, -21600);  // 2026-11-01 07:00 UTC
  bool dst = true;
  const CivilTime evening = chicago.local(1797532046, &dst);  // 2026-12-17 18:27:26 UTC
  assert(!dst && evening.day == 17 && evening.hour == 12 && evening.minute == 27);
  assert(std::string(chicago.name(false)) == "CST" && std::string(chicago.name(true)) == "CDT");

  // No rules given: the US rules.
  TimeZone bare;
  assert(bare.parse("CST6CDT"));
  changesAt(bare, 1772956800, -21600, -18000);

  TimeZone london;
  assert(london.parse("GMT0BST,M3.5.0/1,M10.5.0"));
  changesAt(london, 1774746000, 0, 3600);     // 2026-03-29 01:00 UTC
  changesAt(london, 1792890000, 3600, 0);     // 2026-10-25 01:00 UTC

  // Southern hemisphere: summer time spans the new year.
  TimeZone sydney;
  assert(sydney.parse("AEST-10AEDT,M10.1.0,M4.1.0/3"));
  changesAt(sydney, 1775318400, 39600, 36000);  // 2026-04-04 16:00 UTC
  changesAt(sydney, 1791043200, 36000, 39600);  // 2026-10-03 16:00 UTC
  assert(sydney.offsetAt(1767268800) == 39600);  // January: summer

  TimeZone auckland;
  assert(auckland.parse("NZST-12NZDT,M9.5.0,M4.1.0/3"));
  changesAt(auckland, 1775311200, 46800, 43200);
  changesAt(auckland, 1790431200, 43200, 46800);

  TimeZone kolkata;
  assert(kolkata.parse("<+0530>-5:30") && kolkata.offsetAt(1797532046) == 19800);
  assert(std::string(kolkata.name(false)) == "+0530");

  // Julian-day rules: J60 is always 1 March, and day 59 is 1 March only in a leap year.
  TimeZone julian;
  assert(julian.parse("AAA0BBB,J60/0,J300/0"));
  changesAt(julian, utcFromCivil({2028, 3, 1, 0, 0, 0}), 0, 3600);
  TimeZone zeroBased;
  assert(zeroBased.parse("AAA0BBB,59/0,300/0"));
  changesAt(zeroBased, utcFromCivil({2028, 2, 29, 0, 0, 0}), 0, 3600);

  // Anything else leaves the zone as it was.
  TimeZone kept;
  assert(kept.parse("CST6CDT,M3.2.0,M11.1.0"));
  for (const char* bad : {"", "X5", "CST", "CST6CDT,M3.2.0", "CST6CDT,M13.2.0,M11.1.0", "CST6CDT,M3.6.0,M11.1.0",
                          "CST99", "<+05>-5:30!", "CST6CDT,M3.2.0,M11.1.0,"}) {
    assert(!kept.parse(bad));
  }
  assert(kept.hasDst() && kept.offsetAt(1772956800) == -18000);
}

static void keeperTests() {
  TimeKeeper k;
  assert(!k.known() && k.quality() == TimeQuality::Unknown);

  // A phone sets it; the clock is better; internet time is best; worse sources are refused.
  assert(k.offer(TimeQuality::Phone, 1000, 0) && k.utc(2500) == 1002);
  assert(k.offer(TimeQuality::Clock, 2000, 3000) && k.utc(4000) == 2001);
  assert(k.offer(TimeQuality::Synced, 5000, 5000));
  assert(!k.offer(TimeQuality::Clock, 1, 6000) && !k.offer(TimeQuality::Phone, 1, 6000));
  assert(k.offer(TimeQuality::Synced, 5010, 15000) && k.utc(15999) == 5010 && k.millisInSecond(15999) == 999);
  assert(k.utcAt(14000) == 5009 && k.utcAt(14700) == 5009 && k.utcAt(14999) == 5009);

  // A task may have read millis() just before a new time came. That's a moment earlier, not 49 days later.
  assert(k.utc(14999) == 5009 && k.utc(14000) == 5009 && k.utc(13999) == 5008);
  assert(k.millisInSecond(14999) == 999 && k.millisInSecond(14000) == 0);
  k.tick(14999);
  assert(k.utc(15999) == 5010);

  // Days without a new source: the anchor moves, so the millis() rollover changes nothing.
  TimeKeeper long_;
  long_.offer(TimeQuality::Clock, 1767268800, UINT32_MAX - 5000);
  uint32_t now = UINT32_MAX - 5000;
  for (int day = 0; day < 120; ++day) {
    now += TimeKeeper::reanchorMs;
    long_.tick(now);
  }
  assert(long_.utc(now) == 1767268800u + 120u * 86400u);
}

static void quietTests() {
  const QuietHours night {19 * 60, 7 * 60};
  assert(night.contains(19 * 60) && night.contains(23 * 60 + 59) && night.contains(0) && night.contains(6 * 60 + 59));
  assert(!night.contains(7 * 60) && !night.contains(12 * 60) && !night.contains(18 * 60 + 59));
  const QuietHours nap {13 * 60, 15 * 60};
  assert(nap.contains(14 * 60) && !nap.contains(15 * 60) && !nap.contains(12 * 60));
  const QuietHours none {420, 420};
  assert(!none.contains(420) && !none.contains(0));
}

int main() {
  zoneTests();
  keeperTests();
  quietTests();
  puts("v2 time tests passed");
}
