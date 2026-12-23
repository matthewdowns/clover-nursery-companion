// Host tests for the bench test program's rules: dark at the start, a confirming word, time limits, and
// any key stops a run.
// c++ -std=c++17 -Ifirmware/Clover/src tests/v2/bench.cpp firmware/BenchTest/src/Bench.cpp
//     firmware/Clover/src/power/SupplyMonitor.cpp firmware/Clover/src/lights/Pipeline.cpp -o v2-bench-test
#include <assert.h>
#include <stdio.h>
#include <string>
#include "../../firmware/BenchTest/src/Bench.h"

using namespace clover;

namespace {

constexpr uint32_t minute = 60000;
constexpr uint8_t leds = 14;
const lights::Fitted jewels {4, {1, 6, 1, 6}, "GRBW", 18, 150};

struct FakeBoard : BenchBoard {
  std::string text;
  lights::Frame frame;  // LEDs may hold any colour from before a restart.
  int frames = 0;
  bool works = true;
  Link joined = Link::None;
  Link only = Link::None;
  uint32_t sent = 0;

  FakeBoard() {
    frame.count = leds;
    for (auto& led : frame.led) led.r = 255;
  }
  void say(const char* words) override { text += words; }
  bool show(const lights::Frame& next) override {
    ++frames;
    if (works) frame = next;
    return works;
  }
  Link link() override { return joined; }
  void band(Link band) override { only = band; }
  uint32_t sentKilobytes() override { return sent; }

  bool dark() const {
    for (const auto& led : frame.led) {
      if (!led.dark()) return false;
    }
    return true;
  }
  bool said(const char* words) {
    const bool found = text.find(words) != std::string::npos;
    text.clear();
    return found;
  }
};

struct Rig {
  FakeBoard board;
  Bench bench {board, jewels};
  uint32_t now;
  uint16_t supplyMv = 5000;

  explicit Rig(const char* reason = "power on", uint32_t from = 0) : now(from) { bench.begin(reason, now); }
  bool said(const char* words) { return board.said(words); }
  void type(const char* keys, From from = From::Usb) {
    for (; *keys; ++keys) bench.key(from, *keys, now);
  }
  void wait(uint32_t ms) {
    for (uint32_t gone = 0; gone < ms; gone += 10) {
      now += 10;
      bench.sample(uint16_t(uint32_t(supplyMv) * 47 / 147), now);
      bench.tick(now);
    }
  }
};

void darkAtStart() {
  for (const char* reason : {"power on", "brownout", "watchdog", "crash"}) {
    Rig rig(reason);
    assert(rig.board.frames == 1 && rig.board.dark());  // Sent at once, whatever the LEDs held
    assert(rig.board.text.find(reason) != std::string::npos);
    assert(rig.said("NOT THE NORMAL FIRMWARE"));
    rig.wait(5 * minute);
    assert(rig.board.dark() && !rig.bench.running());
  }
}

void confirmation() {
  Rig rig;
  rig.type("yes\n");
  assert(!rig.bench.running() && rig.said("Nothing to confirm"));

  rig.type("fuse\n");
  assert(!rig.bench.running() && rig.board.dark() && rig.said("Type yes"));
  rig.type("no\n");
  rig.type("yes\n");
  assert(!rig.bench.running() && rig.board.dark());

  // Only "yes" counts, and only the next thing typed.
  for (const char* other : {"y\n", "YES\n", "yes yes\n", "status\n", "0123456789012345678901234567890123456789\n"}) {
    rig.type("fuse\n");
    rig.type(other);
    rig.type("yes\n");
    assert(!rig.bench.running() && rig.board.dark());
  }

  // Too late.
  rig.type("fuse\n");
  rig.wait(Bench::confirmMs);
  assert(rig.said("no yes in time"));
  rig.type("yes\n");
  assert(!rig.bench.running() && rig.board.dark());

  // From the other console.
  rig.type("fuse\n", From::Usb);
  rig.type("yes\n", From::Wifi);
  assert(!rig.bench.running() && rig.board.dark());

  rig.type("  fuse \nyes\n");
  assert(rig.bench.running() && !rig.board.dark());
}

void timeLimits() {
  struct {
    const char* name;
    uint32_t limit;
  } const expected[] = {{"fuse", minute},        {"red", 10 * minute}, {"green", 10 * minute}, {"blue", 10 * minute},
                        {"white", 10 * minute}, {"cap", 75 * minute}, {"supply", 10 * minute}};
  for (const auto& run : expected) {
    Rig rig("power on", UINT32_MAX - 20000);  // Across the millis() rollover
    rig.board.joined = Link::On5;
    rig.type(run.name);
    rig.type("\nyes\n");
    assert(rig.bench.running());
    rig.wait(run.limit - 10);
    assert(rig.bench.running() && !rig.board.dark());
    rig.wait(10);
    assert(!rig.bench.running() && rig.board.dark() && rig.said("time limit"));
    rig.wait(minute);
    assert(rig.board.dark());  // It doesn't start again.
  }
}

void anyKey() {
  for (const char* key : {"\n", "\r", " ", "x", "o", "\x03"}) {
    Rig rig;
    rig.type("cap\nyes\n");
    rig.wait(3000);
    assert(rig.bench.running());
    rig.type(key);
    assert(!rig.bench.running() && rig.board.dark() && rig.said("a key was pressed"));
  }

  // Enter as two characters starts a run without stopping it, and the rest of a typed line is dropped.
  Rig rig;
  rig.type("cap\r\nyes\r\n");
  assert(rig.bench.running());
  rig.type("cap\r\nyes\r\n");
  assert(!rig.bench.running() && rig.board.dark());
  rig.wait(Bench::quietMs);
  rig.board.text.clear();
  rig.type("status\r\n");
  assert(rig.said("Supply: 5.0"));

  // The Boot button, and a Wi-Fi console that goes away. Losing Wi-Fi leaves a run from USB alone.
  rig.type("cap\nyes\n");
  rig.bench.wifiGone(rig.now);
  assert(rig.bench.running());
  rig.bench.stop("the Boot button was pressed", rig.now);
  assert(!rig.bench.running() && rig.board.dark());
  rig.type("cap\nyes\n", From::Wifi);
  assert(rig.bench.running());
  rig.bench.wifiGone(rig.now);
  assert(!rig.bench.running() && rig.board.dark());
}

void lightLevels() {
  using L = BenchRun::Lights;
  Rig rig;
  const auto milliamps = [&](L lights) { return lights::estimateMilliamps(rig.bench.frameFor(lights), 18); };
  assert(milliamps(L::All) == leds * 4 * 18);
  for (L one : {L::Red, L::Green, L::Blue, L::White}) assert(milliamps(one) == leds * 18);
  assert(milliamps(L::Cap) <= 150 && milliamps(L::Cap) >= 135);

  // A Clover that was never told of any lights has none to test.
  const lights::Fitted none;
  FakeBoard bare;
  Bench without(bare, none);
  without.begin("power on", 0);
  for (const char* c = "fuse\nyes\n"; *c; ++c) without.key(From::Usb, *c, 100);
  assert(!without.running() && bare.dark() && bare.said("This Clover has no lights."));

  // The fuse's frame is sent once, so lights a tripped fuse put out stay out. The cap's is repeated.
  Rig fuse;
  fuse.type("fuse\nyes\n");
  const int sent = fuse.board.frames;
  fuse.wait(30000);
  assert(fuse.bench.running() && fuse.board.frames == sent);
  Rig cap;
  cap.type("cap\nyes\n");
  const int first = cap.board.frames;
  cap.wait(30000);
  assert(cap.board.frames == first + 30);

  // A broken LED output is said out loud, and the run doesn't count as started.
  Rig broken;
  broken.board.works = false;
  broken.type("cap\nyes\n");
  assert(!broken.bench.running() && broken.said("UNPLUG"));
}

void voltages() {
  Rig rig;
  rig.supplyMv = 4500;
  rig.wait(1000);
  rig.supplyMv = 5000;
  rig.wait(1000);
  rig.type("cap\nyes\n");
  rig.board.text.clear();
  rig.wait(5000);
  size_t lines = 0;
  for (char c : rig.board.text) lines += c == '\n';
  assert(lines == 5);  // One a second
  rig.supplyMv = 4700;
  rig.wait(1000);
  rig.supplyMv = 5000;
  rig.wait(1000);
  rig.board.text.clear();
  rig.type("\n");
  // This run's lowest, not the one from before it.
  assert(rig.board.text.find("Lowest supply in this run: 4.70 V") != std::string::npos ||
         rig.board.text.find("Lowest supply in this run: 4.69 V") != std::string::npos);
  assert(rig.said("BELOW 4.75 V"));

  Rig bare;  // The divider isn't connected.
  bare.supplyMv = 0;
  bare.type("cap\nyes\n");
  bare.wait(2000);
  bare.type("\n");
  assert(bare.said("wasn't measured"));
}

void wifiLoad() {
  Rig rig;
  rig.type("supply\nyes\n");
  assert(!rig.bench.running() && rig.said("needs your home Wi-Fi"));
  rig.board.joined = Link::On24;
  rig.type("supply\n");
  assert(rig.said("needs band 5 first"));
  rig.type("band 5\n");
  assert(rig.board.only == Link::On5);
  rig.board.joined = Link::On5;
  rig.type("supply\nyes\n");
  assert(rig.bench.traffic());
  rig.board.sent += 500;
  rig.wait(1000);
  assert(rig.said("Wi-Fi sent 500 KB"));
  rig.board.joined = Link::None;
  rig.wait(10);
  assert(!rig.bench.running() && !rig.bench.traffic() && rig.board.dark() && rig.said("Wi-Fi was lost"));

  rig.type("cap\nyes\n");
  assert(rig.bench.running() && !rig.bench.traffic());
}

}  // namespace

int main() {
  darkAtStart();
  confirmation();
  timeLimits();
  anyKey();
  lightLevels();
  voltages();
  wifiLoad();
  puts("v2 bench tests passed");
}
