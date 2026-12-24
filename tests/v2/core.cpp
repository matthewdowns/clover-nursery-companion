// Host tests for the v2 core logic that has no hardware in it.
// c++ -std=c++17 -Ifirmware/Clover/src tests/v2/core.cpp firmware/Clover/src/power/SupplyMonitor.cpp
//     firmware/Clover/src/status/Button.cpp firmware/Clover/src/status/StatusLight.cpp -o v2-core-test
#include <assert.h>
#include <stdio.h>
#include "console/Cable.h"
#include "core/Events.h"
#include "power/SupplyMonitor.h"
#include "status/Button.h"
#include "status/StatusLight.h"

using namespace clover;

// Pin millivolts that read as a given supply voltage through the 100k/47k divider.
static uint16_t pin(uint16_t supplyMv) { return uint16_t(uint32_t(supplyMv) * 47 / 147); }

static void feed(SupplyMonitor& s, uint16_t supplyMv, uint32_t& now, uint32_t forMs, bool lit = false) {
  for (uint32_t end = now + forMs; now < end; now += 100) s.sample(pin(supplyMv), now, lit);
}

static void supplyTests() {
  assert(SupplyMonitor::supplyFromPin(1600) == 5004);

  SupplyMonitor good;
  uint32_t now = 0;
  assert(good.state() == Supply::Unknown);
  feed(good, 5050, now, 2000);
  assert(good.state() == Supply::Good && good.capPercent() == 100);
  assert(good.millivolts() > 5000 && good.millivolts() < 5100);

  // A weak charger halves the cap, and an hour of good readings restores it.
  SupplyMonitor weak;
  now = 0;
  feed(weak, 4500, now, 2000);
  assert(weak.state() == Supply::Weak && weak.capPercent() == 50);
  feed(weak, 5000, now, 30UL * 60 * 1000);
  assert(weak.state() == Supply::Weak);
  feed(weak, 5000, now, 31UL * 60 * 1000);
  assert(weak.state() == Supply::Good && weak.capPercent() == 100);

  // A sag with the LEDs lit steps the cap down once a second, never below the floor.
  SupplyMonitor sag;
  now = 0;
  feed(sag, 5000, now, 1000, true);
  feed(sag, 4200, now, 3000, true);
  assert(sag.capPercent() < 50 && sag.capPercent() >= 10);
  feed(sag, 4200, now, 60000, true);
  assert(sag.capPercent() == 10);
  // The same reading with the LEDs off is only weak: no further steps.
  SupplyMonitor dark;
  now = 0;
  feed(dark, 4200, now, 5000, false);
  assert(dark.capPercent() == 50);

  // With the divider unconnected, the charger can't be judged: the cap is halved, but nothing is called weak.
  SupplyMonitor bare;
  now = 0;
  feed(bare, 0, now, 2000);
  assert(bare.state() == Supply::Unmeasured && !bare.weak() && bare.capPercent() == 50);
  // Connecting it passes through low averages while the window fills. That must not count as weak.
  feed(bare, 5000, now, 2000);
  assert(bare.state() == Supply::Good && bare.capPercent() == 100);

  // After a brownout reset, start at half cap.
  SupplyMonitor brownout;
  brownout.begin(true, 0);
  assert(brownout.weak() && brownout.capPercent() == 50);
}

static void buttonTests() {
  Button b;
  // Bounces shorter than the debounce time are ignored.
  assert(b.update(true, 0) == ButtonEvent::None);
  assert(b.update(false, 10) == ButtonEvent::None);
  assert(b.update(false, 100) == ButtonEvent::None && !b.down());

  // A short press reports on release.
  b.update(true, 1000);
  b.update(true, 1040);
  assert(b.down());
  assert(b.update(false, 1500) == ButtonEvent::None);
  assert(b.update(false, 1540) == ButtonEvent::Press);

  // A full hold warns at 5 s and fires once at 10 s. Releasing afterwards reports nothing.
  Button h;
  h.update(true, 0);
  h.update(true, 40);
  bool warned = false, held = false;
  for (uint32_t t = 50; t <= 12000; t += 10) {
    ButtonEvent e = h.update(true, t);
    if (e == ButtonEvent::HoldStarted) {
      assert(!warned && t >= 5040);
      warned = true;
    }
    if (e == ButtonEvent::Held) {
      assert(warned && !held && t >= 10040);
      held = true;
    }
  }
  assert(warned && held);
  h.update(false, 12010);
  assert(h.update(false, 12050) == ButtonEvent::None);

  // Letting go between 5 and 10 s cancels.
  Button c;
  c.update(true, 0);
  for (uint32_t t = 40; t <= 6000; t += 10) c.update(true, t);
  c.update(false, 6010);
  assert(c.update(false, 6050) == ButtonEvent::HoldCancelled);
}

static void statusTests() {
  StatusInputs in;
  assert(classify(in) == Status::Good);
  in.clockProblem = true;
  assert(classify(in) == Status::Clock);
  in.wifiProblem = true;
  assert(classify(in) == Status::Wifi);
  in.sensorFault = true;
  assert(classify(in) == Status::SensorFault);
  in.powerWeak = true;
  assert(classify(in) == Status::PowerWeak);
  in.hotspot = true;
  assert(classify(in) == Status::Hotspot);

  const Glow dark, green {colours::green, false}, red {colours::red, false}, oneRed {colours::red, true};
  const Glow blue {colours::blue, false}, oneBlue {colours::blue, true};

  // Dark until asked, then 5 s of the status, all of it steady.
  StatusLight light;
  StatusInputs good, faulty, weak;
  faulty.sensorFault = true;
  weak.powerWeak = true;
  assert(light.glow(good, 0) == dark);
  light.show(1000);
  for (uint32_t t = 1000; t < 6000; t += 10) {
    assert(light.glow(good, t) == green && light.glow(faulty, t) == oneRed && light.glow(weak, t) == red);
  }
  assert(light.glow(good, 6000) == dark && light.glow(faulty, 6000) == dark);

  // One blue flower for as long as the button is held, then both for 5 s.
  light.holding(0);
  assert(light.glow(good, 0) == oneBlue && light.glow(weak, 20000) == oneBlue);
  light.confirmed(0);
  assert(light.glow(good, 4999) == blue && light.glow(good, 5000) == dark);
  light.holding(0);
  light.off();
  assert(light.glow(good, 100) == dark);

  // Timers keep working across the millis() rollover at 49.7 days.
  light.show(UINT32_MAX - 100);
  assert(light.glow(good, 200) == green);
}

static void eventTests() {
  EventQueue<2> q;
  assert(q.pop() == Event::None);
  assert(q.push(Event::ShowStatus) && q.push(Event::HotspotRequested));
  assert(!q.push(Event::ShowStatus) && q.dropped() == 1);
  assert(q.pop() == Event::ShowStatus && q.pop() == Event::HotspotRequested && q.pop() == Event::None);
  assert(q.push(Event::ShowStatus) && q.size() == 1);
}

// The core's port with a computer that may stop reading: 256 bytes fit, and a line that doesn't is tried 20 times.
struct Port {
  size_t held = 0;
  bool reads = true;
  uint32_t timeout = 100, waitedMs = 0;

  void setRxBufferSize(size_t) {}
  void setTxTimeoutMs(uint32_t ms) { timeout = ms; }
  void begin(unsigned long) {}
  int available() { return 0; }
  int read() { return -1; }
  int peek() { return -1; }
  void flush() {}
  int availableForWrite() { return int(256 - held); }
  size_t write(const uint8_t*, size_t size) {
    if (reads) held = 0;
    if (held + size > 256) {
      waitedMs += 20 * timeout;
      return 0;
    }
    held += size;
    return size;
  }
};

static void cableTests() {
  Port port;
  Cable<Port> usb(port);
  usb.begin();
  for (int i = 0; i < 1000; ++i) assert(usb.println("The room is 21.6 degrees."));
  assert(port.waitedMs == 0);

  // Somebody presses Ctrl-S, and Clover goes on talking. All of it together may not take as long as the watchdog waits.
  port.reads = false;
  for (int i = 0; i < 1000; ++i) usb.println("The room is 21.6 degrees.");
  assert(port.waitedMs <= 500);

  port.reads = true;
  port.held = 0;
  assert(usb.println("The room is 21.6 degrees."));
  assert(usb.println("The room is 21.6 degrees."));
}

int main() {
  supplyTests();
  buttonTests();
  statusTests();
  eventTests();
  cableTests();
  puts("v2 core tests passed");
}
