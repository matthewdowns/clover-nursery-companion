// Host tests for the network's decisions: joining, back-off, amber, trying a new network and the setup
// hotspot. Also what the web task may ask of it, odd network names, and the hotspot's name lookups and
// addresses, and what it lets in.
// c++ -std=c++17 -Ifirmware/Clover/src -Ifirmware/sim/include tests/v2/network.cpp
//   firmware/Clover/src/net/{Connection,WifiBox,HotspotNames,HotspotRange,HotspotGuard}.cpp -o v2-network-test
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include <lwip/netif.h>
#include <lwip/sockets.h>
#include <string>
#include "net/Connection.h"
#include "net/HotspotGuard.h"
#include "net/HotspotNames.h"
#include "net/HotspotRange.h"
#include "net/WifiBox.h"

using namespace clover;

static const NetInputs saved {true, false, 0};
static const NetInputs up {true, true, -55, true};
static const NetInputs none {};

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

// One that's connected to its saved network
static Connection home(uint32_t& now) {
  Connection c;
  now = 0;
  assert(c.tick(saved, now) == NetAction::Join);
  assert(c.tick(up, now += 100) == NetAction::None && c.state() == NetState::Connected);
  return c;
}

// Asks for a new network and leaves the old one. The radio is on Try.
static void startTry(Connection& c, uint32_t& now, const NetInputs& before, const NetInputs& after) {
  c.tryNew();
  assert(c.trial() == Trial::Running);
  assert(c.tick(before, now += 10) == NetAction::Leave && c.state() == NetState::Leaving);
  assert(c.tick(after, now += 10) == NetAction::Try && c.state() == NetState::Trying);
}

static void firstBootTests() {
  // Nothing saved: the hotspot starts and stays, with no time limit and no amber.
  Connection c;
  uint32_t now = 0;
  assert(c.tick(none, now) == NetAction::StartHotspot && c.hotspot());
  assert(c.hotspotBy() == HotspotBy::NoNetwork && !c.held());
  assert(until(c, none, now, 3600000) == NetAction::None && c.hotspot() && !c.problem(now));
  assert(c.hotspotLeftMs(now) == 0);

  // A new network joins beside it. The hotspot stays for 2 minutes more, so the page can say so.
  startTry(c, now, none, none);
  assert(until(c, none, now, 5000) == NetAction::None && c.trial() == Trial::Running);
  assert(c.tick({false, true, -55, true}, now += 10) == NetAction::None);
  assert(c.trial() == Trial::Joined && c.state() == NetState::Connected && c.hotspot());
  const uint32_t joined = now;
  assert(until(c, up, now, 3600000) == NetAction::StopHotspot && now - joined == Connection::joinedMs);
  assert(until(c, up, now, 3600000) == NetAction::None && c.state() == NetState::Connected);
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
  uint32_t now;
  Connection c = home(now);
  // A weak signal is amber while it lasts.
  assert(c.tick({true, true, -80, true}, now += 10) == NetAction::None && c.problem(now));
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
  uint32_t now;
  Connection c = home(now);
  // A 10-second hold starts the hotspot beside home Wi-Fi. It closes after 15 minutes.
  c.requestHotspot(HotspotBy::Button);
  assert(c.tick(up, now += 10) == NetAction::StartHotspot && c.hotspot() && !c.problem(now));
  assert(c.held() && c.state() == NetState::Connected);
  const uint32_t started = now;
  assert(c.hotspotLeftMs(now) == Connection::hotspotMs);
  assert(until(c, up, now, Connection::hotspotMs + 100) == NetAction::StopHotspot);
  assert(now - started == Connection::hotspotMs && !c.hotspot() && !c.held() && c.state() == NetState::Connected);

  // From the console it's no proof that anyone is there. Asking again changes nothing.
  c.requestHotspot(HotspotBy::Console);
  assert(c.tick(up, now += 10) == NetAction::StartHotspot && !c.held());
  run(c, up, now, 60000);
  c.requestHotspot(HotspotBy::Console);
  assert(c.tick(up, now) == NetAction::None && c.hotspotLeftMs(now) == Connection::hotspotMs - 60000);
  // A hold while it's on counts, and gives 15 new minutes.
  c.requestHotspot(HotspotBy::Button);
  assert(c.tick(up, now += 10) == NetAction::None && c.held() && c.hotspotLeftMs(now) == Connection::hotspotMs);

  // Home Wi-Fi drops meanwhile. Trying again would move the hotspot to other channels, so it waits.
  assert(c.tick(saved, now += 10) == NetAction::Leave);
  assert(until(c, saved, now, Connection::hotspotMs + 100) == NetAction::StopHotspot);
  assert(c.tick(saved, now += 10) == NetAction::Join);

  // With no network saved, the hotspot stays, but what a hold allows still ends after 15 minutes.
  Connection d;
  now = 0;
  d.tick(none, now);
  d.requestHotspot(HotspotBy::Button);
  assert(d.tick(none, now += 10) == NetAction::None && d.held());
  run(d, none, now, Connection::hotspotMs - 10);
  assert(d.held());
  run(d, none, now, 20);
  assert(!d.held() && d.hotspot());

  // Forgetting the network while connected leaves home Wi-Fi and starts the hotspot.
  Connection e = home(now);
  e.restart();
  assert(e.tick({false, true, -55, true}, now += 10) == NetAction::Leave);
  assert(e.tick(none, now += 10) == NetAction::StartHotspot && e.hotspotBy() == HotspotBy::NoNetwork);
  // Forgetting it while the hotspot is on keeps that on, now with no time limit.
  Connection f = home(now);
  f.requestHotspot(HotspotBy::Console);
  f.tick(up, now += 10);
  f.restart();
  assert(f.tick(none, now += 10) == NetAction::Leave && f.hotspot());
  assert(until(f, none, now, Connection::hotspotMs * 2) == NetAction::None && f.hotspot());
}

static NetInputs gaveUp(uint8_t reason, bool isSaved) { return {isSaved, false, 0, false, reason}; }

static void trialTests() {
  assert(trialFrom(15) == Trial::WrongPassword && trialFrom(202) == Trial::WrongPassword);
  assert(trialFrom(204) == Trial::WrongPassword && trialFrom(14) == Trial::WrongPassword);
  assert(trialFrom(201) == Trial::NotFound && trialFrom(211) == Trial::Refused && trialFrom(0) == Trial::Refused);

  // Each reason, twice before it counts, and then the old network again
  const struct {
    uint8_t reason;
    Trial trial;
  } reasons[] = {{15, Trial::WrongPassword}, {201, Trial::NotFound}, {211, Trial::Refused}};
  for (const auto& r : reasons) {
    uint32_t now;
    Connection c = home(now);
    startTry(c, now, up, saved);
    assert(c.tick(gaveUp(r.reason, true), now += 2000) == NetAction::Try && c.trial() == Trial::Running);
    assert(!c.problem(now));
    assert(c.tick(gaveUp(r.reason, true), now += 2000) == NetAction::Leave && c.trial() == r.trial);
    assert(c.tick(saved, now += 10) == NetAction::Join);
    assert(c.tick(up, now += 10) == NetAction::None && c.state() == NetState::Connected && c.trial() == r.trial);
  }

  // A link with no address ends after 20 s.
  uint32_t now;
  Connection c = home(now);
  startTry(c, now, up, saved);
  const uint32_t from = now;
  const NetInputs linked {true, false, 0, true};
  assert(until(c, linked, now, 30000) == NetAction::Leave && now - from == Connection::joinTimeoutMs);
  assert(c.trial() == Trial::NoAddress);
  // It has to let go of that one before the old one.
  assert(c.tick(linked, now += 10) == NetAction::None && c.tick(saved, now += 10) == NetAction::Join);

  // The radio said it once and then nothing
  Connection d = home(now);
  startTry(d, now, up, saved);
  d.tick(gaveUp(201, true), now += 10);
  assert(until(d, saved, now, 30000) == NetAction::Leave && d.trial() == Trial::NotFound);

  // The old network's link can't be taken for the new one's.
  Connection e = home(now);
  e.tryNew();
  assert(e.tick(up, now += 10) == NetAction::Leave);
  assert(until(e, up, now, 5000) == NetAction::Leave && e.trial() == Trial::Refused);

  // Joined but not saved: back to the old one.
  Connection f = home(now);
  startTry(f, now, up, saved);
  assert(f.tick(up, now += 10) == NetAction::None && f.trial() == Trial::Joined);
  f.notSaved();
  assert(f.tick(up, now += 10) == NetAction::Leave && f.trial() == Trial::NotSaved);
  assert(f.tick(saved, now += 10) == NetAction::Join);

  // On a new Clover, a failure leaves the hotspot on and waits for the next choice.
  Connection g;
  now = 0;
  g.tick(none, now);
  startTry(g, now, none, none);
  g.tick(gaveUp(15, false), now += 10);
  assert(g.tick(gaveUp(15, false), now += 10) == NetAction::Leave && g.trial() == Trial::WrongPassword);
  assert(until(g, none, now, 3600000) == NetAction::None && g.hotspot());
  startTry(g, now, none, none);

  // The hotspot doesn't close in the middle of a try, nor within 2 minutes of its answer.
  Connection h = home(now);
  h.requestHotspot(HotspotBy::Button);
  h.tick(up, now += 10);
  run(h, up, now, Connection::hotspotMs - 5000);
  startTry(h, now, up, saved);
  assert(until(h, linked, now, 30000) == NetAction::Leave && h.hotspot() && h.trial() == Trial::NoAddress);
  const uint32_t failed = now;
  h.tick(saved, now += 10);
  assert(until(h, up, now, 3600000) == NetAction::StopHotspot && now - failed == Connection::joinedMs);

  // Another network chosen in the middle of a try starts over, and still goes back to the old one.
  Connection i = home(now);
  startTry(i, now, up, saved);
  i.tick(gaveUp(15, true), now += 10);
  startTry(i, now, saved, saved);
  assert(i.tick(gaveUp(201, true), now += 10) == NetAction::Try);
  assert(i.tick(gaveUp(201, true), now += 10) == NetAction::Leave && i.trial() == Trial::NotFound);
  assert(i.tick(saved, now += 10) == NetAction::Join);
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

static std::string shown(const std::string& ssid, bool same) {
  ShownName out;
  assert(showName(ssid.c_str(), out) == same);
  return out;
}

static void nameTests() {
  const std::string odd = "\xEF\xBF\xBD";
  assert(shown("Oak House", true) == "Oak House");
  assert(shown("\"Oak\\House\"", true) == "\"Oak\\House\"");
  assert(shown("Caf\xC3\xA9 \xF0\x9F\x90\x87", true) == "Caf\xC3\xA9 \xF0\x9F\x90\x87");
  assert(shown("a\x1B[2Jb\n", false) == "a" + odd + "[2Jb" + odd);
  assert(shown("\xFF\xC3", false) == odd + odd);
  assert(shown("\xC0\xAF\xED\xA0\x80\xF4\x90\x80\x80", false).size() == 27);
  assert(shown("a\xE2\x80\xAE" "b", false) == "a" + odd + odd + odd + "b");  // It would turn the text around.
  assert(shown(std::string(32, '\xFF'), false).size() == 96);

  assert(!wifiProblem("O", "") && !wifiProblem(std::string(32, 'x').c_str(), std::string(63, ' ').c_str()));
  assert(!wifiProblem("Oak", "p\xC3\xA4ssword") && !wifiProblem("Oak", "8 spaces"));
  assert(wifiProblem("", "password") && wifiProblem(std::string(33, 'x').c_str(), "password"));
  assert(wifiProblem("Oak", "7 chars") && wifiProblem("Oak", std::string(64, 'x').c_str()));
}

static void boxTests() {
  NearbyList list;
  list.add("Oak", -70, false);
  list.add("Elm", -50, true);
  list.add("Oak", -40, false);  // The same network, nearer
  list.add("Elm", -90, true);
  list.add("", -10, true);
  assert(list.count == 2 && !strcmp(list.network[0].ssid, "Oak") && list.network[0].rssi == -40 && !list.network[0].open);
  assert(!strcmp(list.network[1].ssid, "Elm") && list.network[1].rssi == -50 && list.network[1].open);
  // A full list keeps the strongest.
  for (int i = 0; i < 100; ++i) list.add(("n" + std::to_string(i)).c_str(), int8_t(-100 + i % 50), false);
  assert(list.count == NearbyList::most && list.network[0].rssi == -40);
  for (uint8_t i = 1; i < list.count; ++i) assert(list.network[i - 1].rssi >= list.network[i].rssi);
  assert(list.network[list.count - 1].rssi > -80);

  WifiBox box;
  Ssid ssid;
  WifiPassword password;
  assert(!box.takeJoin(ssid, password) && !box.takeScan());
  WifiReport report;
  report.trial = Trial::WrongPassword;
  box.set(report);
  box.join("Oak", "first password");
  box.join("Elm", "second password");
  box.scan();
  // Nobody hears the last answer after asking again, even before the loop has looked.
  assert(box.report().trial == Trial::Running && !strcmp(box.report().tried, "Elm") && box.report().scanning);
  box.set(report);
  assert(box.report().trial == Trial::Running && box.report().scanning);
  assert(box.takeJoin(ssid, password) && !strcmp(ssid, "Elm") && !strcmp(password, "second password"));
  assert(!box.takeJoin(ssid, password) && box.takeScan() && !box.takeScan());
  box.set(report);
  assert(box.report().trial == Trial::WrongPassword && !box.report().scanning);
}

// A lookup of `labels`, in wire form
static size_t ask(uint8_t* packet, const std::string& labels, uint8_t type) {
  std::string text("\x12\x34\x01\x00\x00\x01\x00\x00\x00\x00\x00\x00", 12);
  text += labels + '\0' + '\0' + char(type) + '\0' + '\1';
  memcpy(packet, text.data(), text.size());
  return text.size();
}

static int sockets = 0;
static bool bindWorks = true;
static std::string arrived, sent;
int lwip_socket(int, int, int) { return ++sockets; }
int lwip_close(int) { return 0 * --sockets; }
int lwip_bind(int, const sockaddr* at, socklen_t) {
  const sockaddr_in& to = *reinterpret_cast<const sockaddr_in*>(at);
  assert(ntohs(to.sin_port) == 53 && memcmp(&to.sin_addr, hotspotAddress(), 4) == 0);  // Never on home Wi-Fi
  return bindWorks ? 0 : -1;
}
ssize_t lwip_recvfrom(int, void* out, size_t size, int flags, sockaddr*, socklen_t*) {
  assert(flags == MSG_DONTWAIT);
  if (arrived.empty()) return -1;
  assert(arrived.size() <= size);
  memcpy(out, arrived.data(), arrived.size());
  return ssize_t(arrived.size());  // For ever, as a flood would
}
ssize_t lwip_sendto(int, const void* data, size_t size, int, const sockaddr*, socklen_t) {
  sent.append(static_cast<const char*>(data), size);
  return ssize_t(size);
}

static void lookupTests() {
  uint8_t p[dnsMax + 16];
  const std::string apple("\7captive\5apple\3com");
  size_t size = ask(p, apple, 1);
  const size_t whole = answerLookup(p, size, sizeof p);
  assert(whole == size + 16 && p[0] == 0x12 && p[1] == 0x34 && p[2] == 0x85 && p[7] == 1);
  assert(memcmp(p + whole - 4, hotspotAddress(), 4) == 0);
  // No IPv6 address, but no error either: the phone uses the other one.
  size = ask(p, apple, 28);
  assert(answerLookup(p, size, sizeof p) == size && p[7] == 0 && (p[3] & 15) == 0);
  // Extras after the question aren't sent back.
  size = ask(p, apple, 1);
  p[11] = 1;
  memset(p + size, 0, 11);
  assert(answerLookup(p, size + 11, sizeof p) == size + 16 && p[11] == 0);

  // No answer to a reply, another kind of request, or anything unsound
  size = ask(p, apple, 1);
  p[2] = 0x81;
  assert(!answerLookup(p, size, sizeof p));
  size = ask(p, apple, 1);
  p[5] = 2;
  assert(!answerLookup(p, size, sizeof p));
  for (size_t cut = 0; cut < size; ++cut) {
    ask(p, apple, 1);
    assert(!answerLookup(p, cut, sizeof p));
  }
  size = ask(p, "\xC0\x0C", 1);  // A name that points at itself
  assert(!answerLookup(p, size, sizeof p));
  std::string longest;
  for (int i = 0; i < 5; ++i) longest += "\77" + std::string(63, 'a');
  size = ask(p, longest, 1);
  assert(!answerLookup(p, size, sizeof p));
  ask(p, apple, 1);
  assert(!answerLookup(p, sizeof p, sizeof p));

  // Only while the hotspot is on, a few in each turn, and again later if the socket couldn't open
  HotspotNames names;
  names.tick(false, 0);
  assert(sockets == 0);
  bindWorks = false;
  names.tick(true, 0);
  names.tick(true, 500);
  assert(sockets == 0);
  bindWorks = true;
  size = ask(p, apple, 1);
  arrived.assign(reinterpret_cast<char*>(p), size);
  names.tick(true, 1000);
  assert(sockets == 1 && sent.size() == HotspotNames::mostAtOnce * (size + 16));
  names.tick(false, 1001);
  assert(sockets == 0);
}

static void sideTests() {
  const uint8_t here[4] = {192, 168, 71, 1}, home[4] = {192, 168, 1, 50}, phone[4] = {192, 168, 71, 2}, far[4] = {192, 168, 1, 9};
  const HomeNetwork none {}, usual {{192, 168, 1, 50}, {255, 255, 255, 0}};
  for (const HomeNetwork& now : {none, usual}) {
    assert(onHotspot(here, phone, now));
    assert(!onHotspot(home, far, now) && !onHotspot(home, phone, now));
    assert(!onHotspot(here, far, now));  // A phone on home Wi-Fi that sends to the hotspot's address
  }
  // Home has the hotspot's addresses too, and its router even gave Clover the hotspot's own. Until the
  // hotspot has moved, nobody counts as on it.
  assert(!onHotspot(here, phone, {{192, 168, 71, 1}, {255, 255, 255, 0}}));
  assert(!onHotspot(here, phone, {{192, 168, 71, 50}, {255, 255, 255, 0}}));
  assert(!onHotspot(here, phone, {{192, 168, 3, 7}, {255, 255, 0, 0}}));
}

static void rangeTests() {
  const auto range = [](uint8_t inUse, HomeNetwork home) { return int(rangeFor(inUse, home)); };
  const uint8_t usual[4] = {255, 255, 255, 0}, wide[4] = {255, 255, 0, 0}, widest[4] = {255, 0, 0, 0}, narrow[4] = {255, 255, 255, 192};
  const auto home = [](uint8_t a, uint8_t b, uint8_t c, uint8_t d, const uint8_t (&mask)[4]) {
    return HomeNetwork {{a, b, c, d}, {mask[0], mask[1], mask[2], mask[3]}};
  };
  // It stays where it is with no home network, or one with addresses of its own, such as eero's.
  for (uint8_t inUse : {0, 1}) {
    assert(range(inUse, {}) == inUse);
    assert(range(inUse, home(192, 168, 4, 30, usual)) == inUse);
    assert(range(inUse, home(192, 168, 7, 30, home(0, 0, 0, 0, {255, 255, 252, 0}).mask)) == inUse);
    assert(range(inUse, home(172, 16, 71, 1, wide)) == inUse);
  }
  // Home overlaps the first range: the same network, a wider one around it, or a part of it
  for (const HomeNetwork& taken : {home(192, 168, 71, 1, usual), home(192, 168, 71, 50, usual), home(192, 168, 2, 9, wide),
                                   home(192, 168, 71, 200, narrow)}) {
    assert(range(0, taken) == 1 && range(1, taken) == 1);
  }
  for (const HomeNetwork& taken : {home(10, 71, 71, 9, usual), home(10, 0, 0, 9, widest)}) {
    assert(range(1, taken) == 0 && range(0, taken) == 0);
  }
  // A router that claims every address leaves nowhere to go. onHotspot() then says no.
  assert(range(0, home(9, 9, 9, 9, {0, 0, 0, 0})) == 0 && range(1, home(9, 9, 9, 9, {0, 0, 0, 0})) == 1);

  char text[16];
  hotspotAddressText(text);
  assert(!strcmp(text, "192.168.71.1") && hotspotRange() == 0);
  useHotspotRange(1);
  hotspotAddressText(text);
  assert(!strcmp(text, "10.71.71.1"));
  const uint8_t here[4] = {10, 71, 71, 1}, phone[4] = {10, 71, 71, 2}, old[4] = {192, 168, 71, 1}, before[4] = {192, 168, 71, 2};
  const HomeNetwork same = home(192, 168, 71, 1, usual);
  assert(onHotspot(here, phone, same) && !onHotspot(old, before, same));
  uint8_t p[dnsMax + 16];
  const size_t whole = answerLookup(p, ask(p, "\6clover", 1), sizeof p);
  assert(memcmp(p + whole - 4, here, 4) == 0);
  useHotspotRange(0);
}

// An IPv4 packet to this address, as it comes from the Wi-Fi driver
static std::string packetTo(uint8_t a, uint8_t b, uint8_t c, uint8_t d) {
  std::string frame(60, '\0');
  frame[12] = 8;
  const uint8_t to[4] = {a, b, c, d};
  frame.replace(30, 4, reinterpret_cast<const char*>(to), 4);
  return frame;
}

static int tookIn = 0, freed = 0;
uint8_t pbuf_free(pbuf*) { return uint8_t(++freed); }
static err_t takeIn(pbuf*, netif*) { return err_t(++tookIn); }

static void guardTests() {
  const auto stays = [](const std::string& frame, size_t size = 60) {
    return staysHere(reinterpret_cast<const uint8_t*>(frame.data()), size, hotspotAddress());
  };
  // Clover itself, everyone on the hotspot, and mDNS
  assert(stays(packetTo(192, 168, 71, 1)) && stays(packetTo(255, 255, 255, 255)) && stays(packetTo(192, 168, 71, 255)));
  assert(stays(packetTo(224, 0, 0, 251)) && stays(packetTo(239, 255, 255, 250)));
  // Home Wi-Fi, Clover's address there, the internet, another phone, and what is no address at all
  assert(!stays(packetTo(192, 168, 1, 1)) && !stays(packetTo(192, 168, 1, 50)) && !stays(packetTo(192, 168, 1, 255)));
  assert(!stays(packetTo(8, 8, 8, 8)) && !stays(packetTo(192, 168, 71, 2)) && !stays(packetTo(223, 0, 0, 1)));
  assert(!stays(packetTo(240, 0, 0, 1)) && !stays(packetTo(0, 0, 0, 0)));
  // ARP and IPv6 come in, a hidden or cut-off packet doesn't.
  std::string frame = packetTo(192, 168, 1, 1);
  frame[13] = 6;
  assert(stays(frame) && stays(frame, 14) && !stays(frame, 13));
  frame[12] = char(0x86), frame[13] = char(0xDD);
  assert(stays(frame));
  frame[12] = char(0x81), frame[13] = 0;
  assert(!stays(frame));
  assert(stays(packetTo(192, 168, 71, 1), 34) && !stays(packetTo(192, 168, 71, 1), 33) && !stays("", 0));

  // On the interface, put on again after each start and never twice. What's dropped is freed once.
  netif hotspot {takeIn};
  for (int start = 1; start <= 2; ++start) {
    hotspot.input = takeIn;
    guardHotspot(&hotspot);
    guardHotspot(&hotspot);
    std::string in = packetTo(192, 168, 71, 1), out = packetTo(192, 168, 1, 1);
    pbuf good {nullptr, &in[0], 60, 60}, bad {nullptr, &out[0], 60, 60};
    assert(hotspot.input(&good, &hotspot) == start && tookIn == start);  // lwIP's own answer, and it frees it
    assert(hotspot.input(&bad, &hotspot) == ERR_OK && tookIn == start && freed == start);
  }
  guardHotspot(nullptr);
}

int main() {
  firstBootTests();
  backOffTests();
  dropTests();
  hotspotTests();
  trialTests();
  rolloverTests();
  nameTests();
  boxTests();
  lookupTests();
  sideTests();
  rangeTests();
  guardTests();
  puts("v2 network tests passed");
}
