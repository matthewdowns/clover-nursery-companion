#include "WifiBox.h"
#include <stdio.h>
#include <string.h>

namespace clover {

namespace {

// The bytes of one sound character that may be shown, or 0
size_t characterAt(const uint8_t* p) {
  if (p[0] < 0x20 || p[0] == 0x7F) return 0;
  if (p[0] < 0x80) return 1;
  const size_t size = p[0] >= 0xC2 && p[0] <= 0xDF ? 2 : (p[0] & 0xF0) == 0xE0 ? 3 : p[0] >= 0xF0 && p[0] <= 0xF4 ? 4 : 0;
  for (size_t i = 1; i < size; ++i) {
    if ((p[i] & 0xC0) != 0x80) return 0;  // The final zero ends it too.
  }
  if ((p[0] == 0xE0 && p[1] < 0xA0) || (p[0] == 0xED && p[1] > 0x9F)) return 0;
  if ((p[0] == 0xF0 && p[1] < 0x90) || (p[0] == 0xF4 && p[1] > 0x8F)) return 0;
  if (p[0] == 0xC2 && p[1] < 0xA0) return 0;  // More control characters
  // Marks that turn the direction of the text around them, or can't be seen. Emoji need U+200D.
  if (p[0] == 0xE2 && p[1] == 0x80) {
    if (p[2] == 0x8B || p[2] == 0x8E || p[2] == 0x8F || (p[2] >= 0xA8 && p[2] <= 0xAE)) return 0;
  }
  if (p[0] == 0xE2 && p[1] == 0x81 && p[2] >= 0xA0 && p[2] <= 0xAF) return 0;
  return size;
}

}  // namespace

bool showName(const char* ssid, ShownName& out) {
  const uint8_t* p = reinterpret_cast<const uint8_t*>(ssid);
  size_t n = 0;
  bool same = true;
  while (*p && n + 4 < sizeof out) {
    const size_t size = characterAt(p);
    memcpy(out + n, size ? reinterpret_cast<const char*>(p) : "\xEF\xBF\xBD", size ? size : 3);
    n += size ? size : 3;
    p += size ? size : 1;
    same &= size != 0;
  }
  out[n] = '\0';
  return same;
}

const char* wifiProblem(const char* ssid, const char* password) {
  const size_t name = strlen(ssid);
  const size_t word = strlen(password);
  if (name == 0 || name > ssidMax) return "a network name is 1 to 32 characters";
  if (word != 0 && (word < 8 || word > passwordMax)) {
    return "a Wi-Fi password is 8 to 63 characters, or none for an open network";
  }
  return nullptr;
}

void NearbyList::add(const char* ssid, int8_t rssi, bool open) {
  if (!*ssid || strlen(ssid) > ssidMax) return;  // A hidden one has no name to choose.
  uint8_t at = 0;
  while (at < count && strcmp(network[at].ssid, ssid) != 0) ++at;
  if (at < count && network[at].rssi >= rssi) return;
  if (at == count) {
    if (count < most) ++count;
    else if (network[--at].rssi >= rssi) return;
  }
  for (; at > 0 && network[at - 1].rssi < rssi; --at) network[at] = network[at - 1];
  snprintf(network[at].ssid, sizeof network[at].ssid, "%s", ssid);
  network[at].rssi = rssi;
  network[at].open = open;
}

void WifiBox::join(const char* ssid, const char* password) {
  std::lock_guard<std::mutex> hold(lock_);
  snprintf(ssid_, sizeof ssid_, "%s", ssid);
  snprintf(password_, sizeof password_, "%s", password);
  joinWanted_ = true;
  // So whoever asks before the loop's next turn doesn't get the last try's answer
  report_.trial = Trial::Running;
  memcpy(report_.tried, ssid_, sizeof ssid_);
}

void WifiBox::scan() {
  std::lock_guard<std::mutex> hold(lock_);
  scanWanted_ = true;
  report_.scanning = true;
}

WifiReport WifiBox::report() const {
  std::lock_guard<std::mutex> hold(lock_);
  return report_;
}

NearbyList WifiBox::nearby() const {
  std::lock_guard<std::mutex> hold(lock_);
  return nearby_;
}

bool WifiBox::takeJoin(Ssid& ssid, WifiPassword& password) {
  std::lock_guard<std::mutex> hold(lock_);
  if (!joinWanted_) return false;
  joinWanted_ = false;
  memcpy(ssid, ssid_, sizeof ssid_);
  memcpy(password, password_, sizeof password_);
  memset(password_, 0, sizeof password_);
  return true;
}

bool WifiBox::takeScan() {
  std::lock_guard<std::mutex> hold(lock_);
  const bool wanted = scanWanted_;
  scanWanted_ = false;
  return wanted;
}

void WifiBox::set(const WifiReport& report) {
  std::lock_guard<std::mutex> hold(lock_);
  const WifiReport asked = report_;
  report_ = report;
  if (joinWanted_) {  // Asked since the loop last looked
    report_.trial = asked.trial;
    memcpy(report_.tried, asked.tried, sizeof asked.tried);
  }
  report_.scanning |= scanWanted_;
}

void WifiBox::set(const NearbyList& nearby) {
  std::lock_guard<std::mutex> hold(lock_);
  nearby_ = nearby;
}

}  // namespace clover
