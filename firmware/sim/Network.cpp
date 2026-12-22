// The simulated Wi-Fi radio, router, mDNS and NVS flash. Joining takes 2 s and succeeds only with
// the right password for a network in range while the router is up. A dropped router or a
// weaker signal shows on the next poll, as on the board.
#include <ESPmDNS.h>
#include <Preferences.h>
#include <WiFi.h>
#include <cstring>
#include <sstream>
#include "Sim.h"

using sim::world;

namespace {

constexpr uint32_t joinMs = 2000;
constexpr uint32_t scanMs = 1500;

struct Radio {
  wifi_mode_t mode = WIFI_MODE_NULL;
  bool joining = false;
  bool joined = false;
  wl_status_t failed = WL_DISCONNECTED;
  uint32_t joinAt = 0;
  std::string ssid;
  std::string password;
  bool apOn = false;
  uint32_t scanDoneAt = 0;
  bool scanning = false;
} radio;

const sim::AccessPoint* inRange(const std::string& ssid) {
  // The "nowifi" test image never finds a network.
  if (!world().routerUp || sim::runningKind() == "nowifi") return nullptr;
  for (const sim::AccessPoint& ap : world().networks) {
    if (ap.ssid == ssid) return &ap;
  }
  return nullptr;
}

bool before(uint32_t at) { return int32_t(world().nowMs - at) < 0; }

std::string hex(const std::string& text) {
  static const char digits[] = "0123456789abcdef";
  std::string out;
  for (unsigned char c : text) {
    out += digits[c >> 4];
    out += digits[c & 15];
  }
  return out;
}

std::string unhex(const std::string& text) {
  std::string out;
  for (size_t i = 0; i + 1 < text.size(); i += 2) out += char(strtoul(text.substr(i, 2).c_str(), nullptr, 16));
  return out;
}

std::vector<std::string> split(const std::string& text, char by) {
  std::vector<std::string> parts;
  std::string part;
  std::istringstream in(text);
  while (std::getline(in, part, by)) parts.push_back(part);
  return parts;
}

}  // namespace

WiFiClass WiFi;
MDNSResponder MDNS;

void WiFiClass::persistent(bool) {}
bool WiFiClass::setHostname(const char*) { return true; }
bool WiFiClass::mode(wifi_mode_t mode) {
  radio.mode = mode;
  if (mode == WIFI_MODE_AP || mode == WIFI_MODE_NULL) radio.joining = radio.joined = false;
  if (mode == WIFI_MODE_STA || mode == WIFI_MODE_NULL) radio.apOn = false;
  return true;
}
wifi_mode_t WiFiClass::getMode() { return radio.mode; }
bool WiFiClass::setAutoReconnect(bool) { return true; }
bool WiFiClass::setBandMode(wifi_band_mode_t) { return radio.mode != WIFI_MODE_NULL; }

wifi_band_t WiFiClass::getBand() {
  const sim::AccessPoint* ap = inRange(radio.ssid);
  return ap && !ap->fiveGHz ? WIFI_BAND_2G : WIFI_BAND_5G;
}

wl_status_t WiFiClass::begin(const char* ssid, const char* passphrase, int32_t, const uint8_t*, bool) {
  if (radio.mode == WIFI_MODE_AP) radio.mode = WIFI_MODE_APSTA;
  if (radio.mode == WIFI_MODE_NULL) radio.mode = WIFI_MODE_STA;
  radio.ssid = ssid ? ssid : "";
  radio.password = passphrase ? passphrase : "";
  radio.joining = true;
  radio.joined = false;
  radio.joinAt = world().nowMs + joinMs;
  return WL_DISCONNECTED;
}

bool WiFiClass::disconnect(bool, bool, unsigned long) {
  radio.joining = radio.joined = false;
  radio.failed = WL_DISCONNECTED;
  return true;
}

wl_status_t WiFiClass::status() {
  if (radio.joining && !before(radio.joinAt)) {
    radio.joining = false;
    const sim::AccessPoint* ap = inRange(radio.ssid);
    if (!ap) {
      radio.failed = WL_NO_SSID_AVAIL;
    } else if (ap->password != radio.password) {
      radio.failed = WL_CONNECT_FAILED;
    } else {
      radio.joined = true;
    }
  }
  if (radio.joined) {
    const sim::AccessPoint* ap = inRange(radio.ssid);
    if (!ap || ap->password != radio.password) {
      radio.joined = false;
      radio.failed = WL_CONNECTION_LOST;
    }
  }
  return radio.joined ? WL_CONNECTED : radio.failed;
}

int8_t WiFiClass::RSSI() {
  const sim::AccessPoint* ap = radio.joined ? inRange(radio.ssid) : nullptr;
  return ap ? int8_t(ap->rssi) : 0;
}

uint8_t WiFiClass::channel() {
  const sim::AccessPoint* ap = inRange(radio.ssid);
  return ap ? uint8_t(ap->channel) : 0;
}

IPAddress WiFiClass::localIP() { return radio.joined ? IPAddress(192, 168, 1, 50) : IPAddress(); }

bool WiFiClass::softAP(const char* ssid, const char* passphrase, int, int, int, bool) {
  const size_t length = passphrase ? strlen(passphrase) : 0;
  if (!ssid || !*ssid || strlen(ssid) > 32 || (length && (length < 8 || length > 63))) return false;
  if (radio.mode == WIFI_MODE_STA) radio.mode = WIFI_MODE_APSTA;
  if (radio.mode == WIFI_MODE_NULL) radio.mode = WIFI_MODE_AP;
  radio.apOn = true;
  return true;
}

bool WiFiClass::softAPdisconnect(bool) {
  radio.apOn = false;
  return true;
}

uint8_t WiFiClass::softAPgetStationNum() { return 0; }

int16_t WiFiClass::scanNetworks(bool, bool, bool, uint32_t, uint8_t, const char*, const uint8_t*) {
  if (radio.mode == WIFI_MODE_AP || radio.mode == WIFI_MODE_NULL) return WIFI_SCAN_FAILED;
  radio.scanning = true;
  radio.scanDoneAt = world().nowMs + scanMs;
  return WIFI_SCAN_RUNNING;
}

int16_t WiFiClass::scanComplete() {
  if (!radio.scanning) return WIFI_SCAN_FAILED;
  if (before(radio.scanDoneAt)) return WIFI_SCAN_RUNNING;
  return world().routerUp ? int16_t(world().networks.size()) : 0;
}

void WiFiClass::scanDelete() { radio.scanning = false; }
String WiFiClass::SSID(uint8_t i) { return i < world().networks.size() ? String(world().networks[i].ssid) : String(); }
int32_t WiFiClass::RSSI(uint8_t i) { return i < world().networks.size() ? world().networks[i].rssi : 0; }
int32_t WiFiClass::channel(uint8_t i) { return i < world().networks.size() ? world().networks[i].channel : 0; }

bool MDNSResponder::begin(const char* name) { return name && *name; }
void MDNSResponder::end() {}
bool MDNSResponder::addService(const char*, const char*, uint16_t) { return true; }

bool Preferences::begin(const char* name, bool readOnly, const char* label) {
  if (!name || !*name || strlen(name) > 15) return open_ = false;
  space_ = (label ? std::string(label) + ":" : std::string()) + name;
  readOnly_ = readOnly;
  if (readOnly) {
    // As in NVS, a namespace opened read-only must already exist.
    bool exists = false;
    for (const auto& entry : world().nvs) exists |= entry.first.rfind(space_ + "/", 0) == 0;
    if (!exists) return false;
  }
  return open_ = true;
}

void Preferences::end() { open_ = false; }

bool Preferences::clear() {
  if (!open_ || readOnly_) return false;
  for (auto it = world().nvs.begin(); it != world().nvs.end();) {
    it = it->first.rfind(space_ + "/", 0) == 0 ? world().nvs.erase(it) : std::next(it);
  }
  sim::nvsChanged();
  return true;
}

bool Preferences::remove(const char* key) {
  if (!open_ || readOnly_ || !world().nvs.erase(space_ + "/" + key)) return false;
  sim::nvsChanged();
  return true;
}

bool Preferences::isKey(const char* key) { return open_ && world().nvs.count(space_ + "/" + key) > 0; }

size_t Preferences::putString(const char* key, const char* value) {
  if (!open_ || readOnly_ || strlen(key) > 15) return 0;
  world().nvs[space_ + "/" + key] = value;
  sim::nvsChanged();
  return strlen(value);
}

size_t Preferences::getString(const char* key, char* value, size_t maxLen) {
  if (!open_) return 0;
  const auto found = world().nvs.find(space_ + "/" + key);
  if (found == world().nvs.end() || found->second.size() + 1 > maxLen) return 0;
  memcpy(value, found->second.c_str(), found->second.size() + 1);
  return found->second.size() + 1;
}

namespace sim {

bool hotspotOn() { return radio.apOn; }
bool wifiJoined() { return radio.joined; }

std::string saveNetworks() {
  std::string text;
  for (const AccessPoint& ap : world().networks) {
    text += ap.ssid + "\t" + ap.password + "\t" + std::to_string(ap.rssi) + "\t" + (ap.fiveGHz ? "5" : "2") + "\t" +
            std::to_string(ap.channel) + "\n";
  }
  return hex(text);
}

void loadNetworks(const std::string& saved) {
  world().networks.clear();
  for (const std::string& line : split(unhex(saved), '\n')) {
    const std::vector<std::string> f = split(line, '\t');
    if (f.size() == 5) world().networks.push_back({f[0], f[1], atoi(f[2].c_str()), f[3] == "5", atoi(f[4].c_str())});
  }
}

std::string saveFlash() {
  std::string text;
  for (const auto& entry : world().nvs) text += entry.first + "\t" + entry.second + "\n";
  return hex(text);
}

void loadFlash(const std::string& saved) {
  world().nvs.clear();
  for (const std::string& line : split(unhex(saved), '\n')) {
    const size_t tab = line.find('\t');
    if (tab != std::string::npos) world().nvs[line.substr(0, tab)] = line.substr(tab + 1);
  }
}

}  // namespace sim
