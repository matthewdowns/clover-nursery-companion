// Host tests for the network's decisions: joining, back-off, amber, and the setup hotspot.
// c++ -std=c++17 -Ifirmware/Clover/src tests/v2/network.cpp firmware/Clover/src/net/Connection.cpp -o v2-network-test
#include <assert.h>
#include <stdio.h>
#include "net/Connection.h"

using namespace clover;

static const NetInputs saved {true, false, 0};
static const NetInputs up {true, true, -55};

// Runs ticks every 10 ms until an action other than None, or `limit` ms pass. Returns it.
static NetAction until(Connection& c, const NetInputs& in, uint32_t& now, uint32_t limit) {
  for (uint32_t end = now + limit; now != end; now += 10) {
    const NetAction a = c.tick(in, now);
    if (a != NetAction::None) return a;
  }
  return NetAction::None;
}

// Runs ticks every 10 ms for `ms`, whatever they return.
static void run(Connection& c, const NetInputs& in, uint32_t& now, uint32_t ms) {
  for (uint32_t end = now + ms; now != end; now += 10) c.tick(in, now);
}

static void firstBootTests() {
  // Nothing saved: the hotspot starts and stays, with no time limit and no amber.
  Connection c;
  uint32_t now = 0;
  assert(c.tick({false, false, 0}, now) == NetAction::StartHotspot && c.hotspot());
  assert(until(c, {false, false, 0}, now, 3600000) == NetAction::None && c.hotspot() && !c.problem(now));
  // Saving a network closes the hotspot and joins it.
  c.restart();
  assert(c.tick(saved, now) == NetAction::StopHotspot && !c.hotspot());
  assert(c.tick(saved, now) == NetAction::Join && c.state() == NetState::Joining);
}

static void backOffTests() {
  Connection c;
  uint32_t now = 1000;
  assert(c.tick(saved, now) == NetAction::Join);
  // Each try gives up after 20 s, then waits 1, 2, 4 … s, never more than 60.
  const uint32_t waits[] = {1000, 2000, 4000, 8000, 16000, 32000, 60000, 60000};
  for (uint32_t wait : waits) {
    const uint32_t started = now;
    assert(until(c, saved, now, 30000) == NetAction::Leave && now - started == Connection::joinTimeoutMs);
    const uint32_t left = now;
    assert(until(c, saved, now, 70000) == NetAction::Join && now - left == wait);
  }
  assert(c.failures() == 8);

  // Three minutes without home Wi-Fi turns amber. Joining clears it and resets the wait.
  assert(c.problem(now));
  assert(c.tick(up, now) == NetAction::None && c.state() == NetState::Connected && !c.problem(now));
  assert(c.retryMs() == Connection::firstRetryMs);
}

static void dropTests() {
  Connection c;
  uint32_t now = 0;
  c.tick(saved, now);
  c.tick(up, now += 100);
  // A weak signal is amber while it lasts.
  assert(c.tick({true, true, -80}, now += 10) == NetAction::None && c.problem(now));
  assert(c.tick(up, now += 10) == NetAction::None && !c.problem(now));
  // The link drops: wait 1 s, try again. Not amber until 3 minutes have passed.
  assert(c.tick(saved, now += 10) == NetAction::Leave && c.state() == NetState::Waiting);
  const uint32_t dropped = now;
  assert(until(c, saved, now, 2000) == NetAction::Join && now - dropped == 1000);
  assert(!c.problem(dropped + Connection::problemAfterMs - 10));
  run(c, saved, now, Connection::problemAfterMs - (now - dropped));
  assert(c.problem(now) && c.state() != NetState::Connected);
}

static void hotspotTests() {
  Connection c;
  uint32_t now = 0;
  c.tick(saved, now);
  c.tick(up, now += 100);
  // A 10-second hold starts the hotspot. With a home network saved, it closes after 15 minutes.
  c.requestHotspot();
  assert(c.tick(up, now += 10) == NetAction::StartHotspot && c.hotspot() && !c.problem(now));
  const uint32_t started = now;
  assert(c.hotspotLeftMs(now) == Connection::hotspotMs);
  assert(until(c, saved, now, Connection::hotspotMs + 100) == NetAction::StopHotspot);
  assert(now - started == Connection::hotspotMs && !c.hotspot());
  assert(c.tick(saved, now += 10) == NetAction::Join);

  // A second request while it's on changes nothing.
  c.requestHotspot();
  assert(c.tick(saved, now += 10) == NetAction::StartHotspot);
  c.requestHotspot();
  assert(c.tick(saved, now += 10) == NetAction::None && c.hotspot());

  // Forgetting the network while the hotspot is on keeps it on, now with no time limit.
  c.restart();
  assert(c.tick({false, false, 0}, now += 10) == NetAction::None && c.hotspot());
  assert(until(c, {false, false, 0}, now, Connection::hotspotMs * 2) == NetAction::None && c.hotspot());

  // Forgetting it while connected leaves home Wi-Fi and starts the hotspot.
  Connection d;
  now = 0;
  d.tick(saved, now);
  d.tick(up, now += 100);
  d.restart();
  assert(d.tick(up, now += 10) == NetAction::Leave);
  assert(d.tick({false, false, 0}, now += 10) == NetAction::StartHotspot);
}

static void rolloverTests() {
  // The waits and the amber timer keep working across the millis() rollover.
  Connection c;
  uint32_t now = UINT32_MAX - 20495;  // The wait after the first try spans the rollover.
  c.tick(saved, now);
  assert(until(c, saved, now, 30000) == NetAction::Leave);
  assert(until(c, saved, now, 2000) == NetAction::Join);
  assert(now < 10000);
  assert(!c.problem(now));
}

int main() {
  firstBootTests();
  backOffTests();
  dropTests();
  hotspotTests();
  rolloverTests();
  puts("v2 network tests passed");
}
