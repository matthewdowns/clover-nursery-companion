// Host tests for what the board keeps besides the family's log: its settings, the room over time and what
// the VOC index learned, with the small rules beside them. tools/v2.py lists the files it needs.
#include <assert.h>
#include <math.h>
#include <stdio.h>
#include <string.h>
#include "board.h"
#include "core/Stuffy.h"
#include "sensors/Parts.h"
#include "store/RoomHistory.h"
#include "store/Settings.h"
#include "store/StoreTask.h"
#include "store/VocSave.h"
#include "web/Idle.h"
#include "web/Patience.h"

using namespace clover;

namespace {

constexpr uint32_t start = 1798000200;  // On a quarter of an hour
constexpr uint32_t minuteMs = 60000;

Readings room(float co2, uint32_t now, Quality quality = Quality::Good) {
  Readings r;
  r.co2 = {co2, quality, now};
  r.temperature = {21.4f, quality, now};
  return r;
}

TimeKeeper clockAt(uint32_t utc, uint32_t now, TimeQuality quality = TimeQuality::Clock) {
  TimeKeeper time;
  time.offer(quality, utc, now);
  return time;
}

float co2At(const RoomPoint& point) {
  float value;
  return point.get(0, value) ? value : -1;
}

void settingsTests() {
  board::blank();
  Settings settings;
  settings.begin();
  Settings::Values v = settings.values();
  assert(!Settings::wrong(v) && v[Setting::QuietStartMinute] == Settings::defaults()[Setting::QuietStartMinute]);
  const uint32_t version = settings.version();
  v[Setting::QuietStartMinute] = 20 * 60;
  v[Setting::AltitudeM] = -12;
  v[Setting::TemperatureOffsetC] = -15;
  strcpy(v.zoneName, "Europe/London");
  strcpy(v.zoneRule, "GMT0BST,M3.5.0/1,M10.5.0");
  assert(settings.save(v) && settings.version() != version);
  assert(board::nvs.size() == 5);  // Only what was changed

  Settings again;
  again.begin();
  assert(again.values()[Setting::QuietStartMinute] == 20 * 60 && again.values()[Setting::AltitudeM] == -12);
  assert(again.values()[Setting::TemperatureOffsetC] == -15);
  assert(strcmp(again.values().zoneName, "Europe/London") == 0);
  // Back to a default, and nothing is stored for it.
  v[Setting::AltitudeM] = Settings::defaults()[Setting::AltitudeM];
  assert(again.save(v) && board::nvs.size() == 4);

  // Flash that won't take it: nothing changes.
  board::nvsWritesLeft = 0;
  const uint32_t before = again.version();
  v[Setting::AltitudeM] = 300;
  assert(!again.save(v) && again.version() == before && again.values()[Setting::AltitudeM] != 300);
  board::nvsWritesLeft = -1;

  // Flash that gives up part of the way, at any write: none of it turns up after a restart.
  const auto stored = board::nvs;
  Settings::Values other = again.values();
  other[Setting::QuietStartMinute] = 21 * 60;
  other[Setting::AltitudeM] = 300;
  other[Setting::NightLimitPercent] = 2;
  for (int writes = 0; writes < 3; ++writes) {
    board::nvsWritesLeft = writes;
    assert(!again.save(other));
    board::nvsWritesLeft = -1;
    assert(again.save(again.values()) && board::nvs == stored);  // The next save puts it right,
  }
  board::nvsFailsOnce = 2;  // and a single failure is put right at once.
  assert(!again.save(other) && board::nvs == stored);

  // One stored value out of range costs only itself.
  board::nvs["settings:device/quietStart"] = "9999";
  board::nvs["settings:device/tempOffset"] = "nonsense";
  Settings damaged;
  damaged.begin();
  assert(!Settings::wrong(damaged.values()));
  assert(damaged.values()[Setting::QuietStartMinute] == Settings::defaults()[Setting::QuietStartMinute]);
  assert(damaged.values()[Setting::TemperatureOffsetC] == 0);
  assert(strcmp(damaged.values().zoneName, "Europe/London") == 0);
  board::nvsBroken = true;
  Settings broken;
  broken.begin();
  assert(!Settings::wrong(broken.values()));

  const struct {
    Setting which;
    int64_t least, most;
  } limits[] = {{Setting::QuietStartMinute, 0, 1439}, {Setting::QuietEndMinute, 0, 1439},
                {Setting::AltitudeM, -400, 5000},     {Setting::TemperatureOffsetC, -100, 100},
                {Setting::NightLimitPercent, 1, 7},   {Setting::WifiBand, 0, 2}};
  for (const auto& limit : limits) {
    for (int64_t value : {limit.least - 1, limit.least, limit.most, limit.most + 1}) {
      Settings::Values one = Settings::defaults();
      one[limit.which] = value;
      assert(!Settings::wrong(one) == (value >= limit.least && value <= limit.most));
    }
  }
  // The night light needs a gap between dark and light.
  Settings::Values lux = Settings::defaults();
  lux[Setting::DarkLux] = lux[Setting::LightLux];
  assert(Settings::wrong(lux));
}

void roomPointTests() {
  RoomPoint point;
  float value;
  for (uint8_t c = 0; c < roomColumns; ++c) assert(!point.get(c, value));
  assert(point.empty());
  const float cases[][roomColumns] = {{417, 21.4f, 45.5f, 100, 1, 0},    {5000, -39.9f, 0, 500, 500, 0.4f},
                                      {0, 0, 100, 0, 0, 120000.0f},      {8000, 60, 33, 1, 499, 12.5f}};
  for (const auto& one : cases) {
    RoomPoint p;
    for (uint8_t c = 0; c < roomColumns; ++c) p.set(c, one[c]);
    for (uint8_t c = 0; c < roomColumns; ++c) {
      assert(p.get(c, value) && fabsf(value - one[c]) <= (c == 5 ? one[c] * 0.003f + 0.01f : 0.06f));
    }
  }
  // Past the end of the range is the end, never a gap.
  for (float extreme : {-1e9f, 1e9f, NAN}) {
    RoomPoint p;
    for (uint8_t c = 0; c < roomColumns; ++c) p.set(c, extreme);
    for (uint8_t c = 0; c < roomColumns; ++c) assert(p.get(c, value));
  }
}

// Samples every 5 seconds from `from` for `minutes`, with CO₂ at 600 plus the minute.
void live(RoomHistory& history, const TimeKeeper& time, uint32_t from, uint32_t minutes) {
  for (uint32_t now = from; now < from + minutes * minuteMs; now += RoomHistory::sampleEveryMs) {
    history.sample(room(600 + float((now - from) / minuteMs), now), time, now);
  }
}

void historyTests() {
  board::blank();
  RoomPoint out[RoomHistory::readMax];
  {
    Flash files;
    files.begin();
    RoomHistory history(files);
    assert(history.begin(0));
    const TimeKeeper time = clockAt(start, 0);
    live(history, time, 0, 20);
    // Readings that failed, stopped or never came are gaps. None of them is a zero.
    for (uint32_t now = 20 * minuteMs; now < 22 * minuteMs; now += 5000) {
      history.sample(room(700, now, Quality::Missing), time, now);
    }
    for (uint32_t now = 22 * minuteMs; now < 24 * minuteMs; now += 5000) {
      history.sample(room(700, now - RoomHistory::freshMs), time, now);
    }
    live(history, time, 24 * minuteMs, 10);

    history.read(start, 60, 40, time, out);  // Not yet on flash
    assert(co2At(out[0]) == 600 && co2At(out[19]) == 619 && co2At(out[24]) == 600 && co2At(out[32]) == 608);
    for (int gap : {20, 21, 22, 23, 34, 39}) assert(out[gap].empty());
    float value;
    assert(out[0].get(1, value) && fabsf(value - 21.4f) < 0.06f && !out[0].get(2, value));

    assert(history.flush(time, 34 * minuteMs, false));  // The two whole quarters
    assert(history.pending() == 3);
    assert(history.flush(time, 34 * minuteMs, true) && history.pending() == 0);  // Before a restart
  }
  {
    Flash files;
    files.begin();
    RoomHistory history(files);
    assert(history.begin(0));
    const TimeKeeper time = clockAt(start + 40 * 60, 0);
    history.read(start, 60, 40, time, out);
    assert(co2At(out[0]) == 600 && co2At(out[19]) == 619 && co2At(out[33]) == 609);
    for (int gap : {20, 21, 22, 23, 34, 39}) assert(out[gap].empty());
    history.read(start - 900, 900, 5, time, out);
    assert(out[0].empty() && co2At(out[1]) == 607 && !out[2].empty() && !out[3].empty() && out[4].empty());
    // The third quarter began before the restart and ends after it. Its average is of every minute.
    live(history, time, 0, 5);
    assert(history.flush(time, 5 * minuteMs, true));
    history.read(start + 1800, 900, 1, time, out);
    assert(co2At(out[0]) == roundf((606 + 607 + 608 + 609 + 600 + 601 + 602 + 603 + 604) / 9.0f));
  }
}

// Before the time is known, points wait. Then they take their right places.
void lateTimeTests() {
  board::blank();
  Flash files;
  files.begin();
  RoomHistory history(files);
  assert(history.begin(0));
  TimeKeeper unknown;
  live(history, unknown, 0, 10);
  assert(history.flush(unknown, 10 * minuteMs, false) && history.pending() == 9);
  RoomPoint out[20];
  history.read(start, 60, 20, unknown, out);
  assert(out[0].empty());
  const TimeKeeper time = clockAt(start + 600, 10 * minuteMs, TimeQuality::Phone);
  history.sample(room(900, 10 * minuteMs), time, 10 * minuteMs);
  history.read(start, 60, 20, time, out);
  assert(co2At(out[0]) == 600 && co2At(out[9]) == 609);
  // Two days without the time: the newest are kept.
  live(history, unknown, 11 * minuteMs, 3000);
  assert(history.pending() == RoomHistory::pendingMax);
}

int filesNamed(Flash& files, const char* folder, const char* part) {
  int count = 0;
  lfs_dir_t dir;
  assert(lfs_dir_open(files.fs(), &dir, folder) == 0);
  lfs_info info;
  while (lfs_dir_read(files.fs(), &dir, &info) > 0) count += info.type == LFS_TYPE_REG && strstr(info.name, part);
  lfs_dir_close(files.fs(), &dir);
  return count;
}

void trimTests() {
  board::blank();
  Flash files;
  files.begin();
  RoomHistory history(files);
  assert(history.begin(0));
  for (uint32_t month = 0; month < 16; ++month) {
    const TimeKeeper time = clockAt(start + month * 31 * 86400, 0);
    live(history, time, 0, 16);
    assert(history.flush(time, 16 * minuteMs, true));
    while (history.trim()) {
    }
  }
  assert(filesNamed(files, "room", "m") == RoomHistory::daysKept);
  assert(filesNamed(files, "room", "q") == RoomHistory::monthsKept);
  history.keepMonths(RoomHistory::monthsWhenFull);
  while (history.trim()) {
  }
  assert(filesNamed(files, "room", "q") == RoomHistory::monthsWhenFull);

  // Flash that fails: the points stay in memory and are saved later, once.
  const TimeKeeper time = clockAt(start, 0);
  live(history, time, 0, 16);
  board::chip.failFrom = board::chip.operations;
  board::chip.failCount = 1000;
  assert(!history.flush(time, 16 * minuteMs, true) && history.pending() == 16);
  board::power();
  assert(files.remount() && history.flush(time, 16 * minuteMs, true) && history.pending() == 0);
}

void vocTests() {
  board::blank();
  VocSave save;
  assert(!save.load());
  save.utc = start;
  save.state = {true, 123.456f, 7.5f};
  assert(save.save());
  VocSave back;
  assert(back.load() && back.utc == start && back.state.mean == 123.456f && back.state.deviation == 7.5f);

  const struct {
    int64_t gap;
    TimeQuality quality;
    bool used;
  } cases[] = {{0, TimeQuality::Clock, true},     {600, TimeQuality::Clock, true}, {601, TimeQuality::Clock, false},
               {-1, TimeQuality::Clock, false},   {60, TimeQuality::Phone, false}, {60, TimeQuality::Unknown, false},
               {86400, TimeQuality::Clock, false}};
  for (const auto& one : cases) {
    TimeKeeper time;
    if (one.quality != TimeQuality::Unknown) time.offer(one.quality, uint32_t(start + one.gap), 5000);
    assert(back.fresh(time, 5000) == one.used);
  }
  VocSave made;
  for (const char* bad : {"", "6b2b1a00", "zzzzzzzz 42f6e979 40f00000", "6b2b1a00 7fc00000 40f00000",
                          "6b2b1a00 42f6e979 7f800000", "6b2b1a00 42f6e979 00000000", "6b2b1a00 42f6e979 40f000001"}) {
    assert(!VocSave::read(bad, made));
  }
}

// The store task's turns: loading, the VOC state every five minutes, and everything before a restart.
void taskTests() {
  board::blank();
  Flash files;
  files.begin();
  CareLog care(files);
  RoomHistory history(files);
  StateStore state;
  StoreTask task(care, history, files, state);
  care.begin(board::random);
  assert(history.begin(0));
  BoardReport report;
  report.time = clockAt(start, 0);
  report.voc = {true, 100, 5};
  state.setBoard(report);
  uint32_t now = 0;
  const auto run = [&](uint32_t until) {
    for (; now < until; now += 1000) {
      state.update([&](Readings& r) { r = room(650, now); });
      task.turn(now);
    }
  };
  run(10000);
  assert(care.state() == CareLog::State::Ready && task.usedBytes() > 0);
  VocSave save;
  assert(!save.load());
  run(VocSave::everyMs + 20000);
  assert(save.load() && save.utc >= start + 300 && save.utc < start + 310);
  run(12 * minuteMs);
  assert(history.pending() > 8);
  task.saveAll();
  assert(!task.saved());
  task.turn(now);
  assert(task.saved() && history.pending() == 0);
  assert(save.load() && save.utc == start + now / 1000);
}

// A store task with a log of notes and the room's history
struct Keeper {
  Flash files;
  CareLog care {files};
  RoomHistory history {files};
  StateStore state;
  StoreTask task {care, history, files, state};
  uint32_t now = 0;

  Keeper() {
    files.begin();
    care.begin(board::random);
    assert(history.begin(0));
    BoardReport report;
    report.time = clockAt(start, 0);
    state.setBoard(report);
    run(1000);
    assert(care.state() == CareLog::State::Ready);
  }
  void run(uint32_t ms) {
    for (const uint32_t until = now + ms; now < until; now += task.turn(now)) {
      state.update([&](Readings& r) { r = room(650, now); });
    }
  }
  // Eight of these fill a file. The same letter over and over packs to almost nothing.
  void letters(uint32_t count) {
    static Draft draft;
    const std::string text(7900, 'x');
    for (const uint32_t until = care.entries() + count; care.entries() < until;) {
      draft.clear();
      draft.kind = 12;  // A note
      draft.id = care.entries() + 1;
      draft.at = start;
      draft.set(fieldRev, 1);
      draft.set(fieldNote, text.data(), text.size());
      assert(care.stage(draft, start) && care.commit() == CareLog::Saved::Yes);
    }
  }
};

// The daily work packs full files, but not before the firmware has passed its trial. Until then the one before may come
// back, and it has to find a log it can read.
void packingTests() {
  board::blank();
  Keeper clover;
  clover.letters(3 * 8 + 1);
  clover.run(StoreTask::tendEveryMs + 10 * minuteMs);
  assert(filesNamed(clover.files, "care", ".z") == 0 && filesNamed(clover.files, "care", ".log") == 4);
  clover.task.firmwareKept();
  clover.run(StoreTask::tendEveryMs + 10 * minuteMs);
  assert(filesNamed(clover.files, "care", ".z") == 3 && filesNamed(clover.files, "care", ".log") == 1);
}

// A log that's nearly out of flash gets most of what room history has. More flash is no use to one that's out of files.
void spaceTests() {
  for (const bool packs : {false, true}) {
    board::blank();
    Keeper clover;
    for (uint32_t month = RoomHistory::monthsKept; month--;) {
      const TimeKeeper time = clockAt(start - month * 31 * 86400, 0);
      live(clover.history, time, 0, 16);
      assert(clover.history.flush(time, 16 * minuteMs, true));
    }
    assert(filesNamed(clover.files, "room", "q") == RoomHistory::monthsKept);
    while (clover.care.usedBytes() < clover.care.roomBytes() / 100 * 95) {
      clover.letters(8);
      while (packs && clover.care.tendSome(0, true) != CareLog::Tended::Done) {
      }
    }
    clover.run(130 * minuteMs);
    assert(filesNamed(clover.files, "room", "q") == (packs ? RoomHistory::monthsKept : RoomHistory::monthsWhenFull));
  }
}

void stuffyTests() {
  Stuffy stuffy;
  constexpr uint32_t hold = Stuffy::holdMs;
  assert(!stuffy.tick(true, 1300, 0) && !stuffy.tick(true, 1300, hold - 1) && stuffy.tick(true, 1300, hold));
  assert(stuffy.tick(true, 1100, hold + 1) && stuffy.tick(true, 1000, hold + 2) && !stuffy.tick(true, 999, hold + 3));
  assert(!stuffy.tick(true, 1300, hold + 4) && !stuffy.tick(true, 1200, 2 * hold));  // One breath away: start again
  assert(!stuffy.tick(true, 1300, 2 * hold + 1) && !stuffy.tick(true, 1300, 3 * hold));
  assert(stuffy.tick(true, 1300, 3 * hold + 1) && !stuffy.tick(false, 1300, 3 * hold + 2));
}

void patienceTests() {
  constexpr uint32_t most = Patience::firstMs;
  Patience patience;
  // A byte at a time, each well within any one read's limit
  uint32_t now = UINT32_MAX - 3000;  // And across millis() rolling over
  const uint32_t began = now;
  while (patience.mayRead(5, now)) {
    patience.read(5, 1, now);
    now += 500;
    assert(now - began <= most + 500);
  }
  assert(now - began >= most);
  assert(patience.mayRead(6, now));  // Another socket has its own time.
  patience.answered(5);
  assert(patience.mayRead(5, now));  // As has the next request.

  // An update: 1.4 MB in 90 seconds is fine.
  Patience update;
  for (now = 0; now < 90000; now += 100) {
    assert(update.mayRead(7, now));
    update.read(7, 1550, now);
  }
  // Sockets come and go. There's always a place.
  for (int fd = 0; fd < 100; ++fd) {
    assert(update.mayRead(fd, now));
    update.read(fd, 10, ++now);
  }
}

void idleTests() {
  const uint32_t start = UINT32_MAX - 1000;  // Across millis() rolling over
  Idle idle;
  idle.opened(5, start);
  idle.answered(6, start);
  idle.answered(7, start + 100);
  const int all[] = {5, 6, 7};
  assert(idle.longest(all, 3, start + Idle::askedMs - 1) == -1);  // Each may still be in use.
  assert(idle.longest(all, 3, start + Idle::askedMs) == 6);
  assert(idle.longest(all, 3, start + Idle::askedMs + 200) == 6);  // Not 7, which was used since
  assert(idle.longest(all + 2, 1, start + Idle::askedMs + 200) == 7 && idle.longest(all, 0, start + 9000) == -1);
  assert(idle.longest(all, 1, start + Idle::silentMs - 1) == -1);  // A silent one gets more time for its first request.
  assert(idle.longest(all, 1, start + Idle::silentMs) == 5);
  idle.answered(6, start + 5000);
  assert(idle.longest(all, 3, start + 5001) == 5);
  // After many others, one that nothing is remembered of has been idle for longest.
  for (int fd = 20; fd < 60; ++fd) idle.answered(fd, start + 6000);
  assert(idle.longest(all, 3, start + 6001) == 5);
}

// The case is warmer than the room. Its humidity is corrected with its temperature.
void humidityTests() {
  assert(fabsf(stcc4::humidityAt(50, 25, 25) - 50) < 0.01f);
  // Saturation pressure is 3169 Pa at 25 °C and 2339 Pa at 20 °C.
  assert(fabsf(stcc4::humidityAt(50, 25, 20) - 50 * 3169 / 2339.0f) < 0.5f);
  assert(fabsf(stcc4::humidityAt(stcc4::humidityAt(40, 24, 21), 21, 24) - 40) < 0.01f);
  assert(stcc4::humidityAt(95, 25, 15) <= 100);
}

}  // namespace

int main() {
  settingsTests();
  roomPointTests();
  historyTests();
  lateTimeTests();
  trimTests();
  vocTests();
  taskTests();
  packingTests();
  spaceTests();
  stuffyTests();
  patienceTests();
  idleTests();
  humidityTests();
  puts("v2 settings and history tests passed");
}
