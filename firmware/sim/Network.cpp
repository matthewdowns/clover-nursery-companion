// The simulated Wi-Fi radio, router, mDNS and NVS flash. Joining takes 2 s and succeeds only with
// the right password for a network in range while the router is up. A dropped router or a
// weaker signal shows on the next poll, as on the board. Also the hotspot's side of name lookups.
#include <ESPmDNS.h>
#include <Preferences.h>
#include <WiFi.h>
#include <lwip/netif.h>
#include <lwip/sockets.h>
#include <array>
#include <cstring>
#include <deque>
#include <sstream>
#include "Sim.h"

using sim::world;

namespace {

constexpr uint32_t joinMs = 2000;
constexpr uint32_t scanMs = 1500;
constexpr uint32_t leaveMs = 5;  // A disconnect takes effect a little later.

struct Radio {
  wifi_mode_t mode = WIFI_MODE_NULL;
  bool joining = false;
  bool joined = false;
  bool leaving = false;
  uint32_t leaveAt = 0;
  bool idle = false;  // Linked, but the router gave no address
  wl_status_t failed = WL_DISCONNECTED;
  uint32_t joinAt = 0;
  std::string ssid;
  std::string password;
  bool apOn = false;
  std::array<uint8_t, 4> apAddress {192, 168, 4, 1};  // The core's own, until it's told another
  uint32_t scanDoneAt = 0;
  bool scanning = false;
  WiFiEventFuncCb ended;  // Hears why a link ended, or didn't start
} radio;

// Why the radio gave up, in the core's codes
constexpr uint8_t weLeft = 8, wrongPassword = 15, beaconLost = 200, notFound = 201, notAllowed = 211;

void end(uint8_t reason, wl_status_t status) {
  radio.joining = radio.joined = radio.idle = radio.leaving = false;
  radio.failed = status;
  arduino_event_info_t info {};
  info.wifi_sta_disconnected.reason = reason;
  if (radio.ended) radio.ended(ARDUINO_EVENT_WIFI_STA_DISCONNECTED, info);
}

int dnsSocket = -1;
std::array<uint8_t, 4> dnsAddress {};
std::deque<std::string> lookups, answers;

// The hotspot's interface, and what reached lwIP through it. lwIP sends on any packet that isn't for it.
netif apInterface;
bool reached = false;
int held = 0;  // Packets not yet freed

err_t takeIn(pbuf* packet, netif*) {
  reached = true;
  pbuf_free(packet);
  return ERR_OK;
}

const sim::AccessPoint* inRange(const std::string& ssid) {
  // The "nowifi" test image never finds a network.
  if (!world().routerUp || sim::runningKind() == "nowifi") return nullptr;
  for (const sim::AccessPoint& ap : world().networks) {
    if (ap.ssid == ssid) return &ap;
  }
  return nullptr;
}

// What a scan finds
std::vector<sim::AccessPoint> seen() {
  std::vector<sim::AccessPoint> list;
  for (const sim::AccessPoint& ap : world().networks) {
    if (world().routerUp && ap.fault != "hidden") list.push_back(ap);
  }
  return list;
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

void aboutToWrite() {
  if (world().cutAtWrite && --world().cutAtWrite == 0) sim::restart("power");
}

// What the other devices on the network hear
void announce(const std::string& what) {
  printf("[sim] announces %s\n", what.c_str());
  world().said += "announces " + what + "\n";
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
  if (radio.joined || radio.idle) {
    printf("[sim] the radio was still joined: on the board the loop would wait for it\n");
    fflush(stdout);
    std::_Exit(1);
  }
  radio.joining = true;
  radio.joinAt = world().nowMs + joinMs;
  return WL_DISCONNECTED;
}

bool WiFiClass::disconnect(bool, bool, unsigned long) {
  radio.joining = false;
  radio.failed = WL_DISCONNECTED;
  if ((radio.joined || radio.idle) && !radio.leaving) {
    radio.leaving = true;
    radio.leaveAt = world().nowMs + leaveMs;
  }
  return true;
}

wl_status_t WiFiClass::status() {
  if (radio.leaving && !before(radio.leaveAt)) end(weLeft, WL_DISCONNECTED);
  if (radio.joining && !before(radio.joinAt)) {
    radio.joining = false;
    const sim::AccessPoint* ap = inRange(radio.ssid);
    if (!ap) {
      end(notFound, WL_NO_SSID_AVAIL);
    } else if (ap->password != radio.password) {
      end(wrongPassword, WL_CONNECT_FAILED);
    } else if (ap->fault == "refuses") {
      end(notAllowed, WL_CONNECT_FAILED);
    } else if (ap->fault == "noaddress") {
      radio.idle = true;
    } else {
      radio.joined = true;
    }
  }
  if (radio.joined) {
    const sim::AccessPoint* ap = inRange(radio.ssid);
    if (!ap || ap->password != radio.password) {
      end(beaconLost, WL_CONNECTION_LOST);
    }
  }
  return radio.joined ? WL_CONNECTED : radio.idle ? WL_IDLE_STATUS : radio.failed;
}

int8_t WiFiClass::RSSI() {
  const sim::AccessPoint* ap = radio.joined ? inRange(radio.ssid) : nullptr;
  return ap ? int8_t(ap->rssi) : 0;
}

uint8_t WiFiClass::channel() {
  const sim::AccessPoint* ap = inRange(radio.ssid);
  return ap ? uint8_t(ap->channel) : 0;
}

String WiFiClass::macAddress() { return "02:00:00:C1:0E:05"; }

IPAddress WiFiClass::localIP() {
  const auto own = sim::boardAddress(false);
  return radio.joined ? IPAddress(own[0], own[1], own[2], own[3]) : IPAddress();
}

IPAddress WiFiClass::subnetMask() { return radio.joined ? IPAddress(255, 255, 255, 0) : IPAddress(); }

bool WiFiClass::softAP(const char* ssid, const char* passphrase, int, int, int, bool) {
  const size_t length = passphrase ? strlen(passphrase) : 0;
  if (!ssid || !*ssid || strlen(ssid) > 32 || (length && (length < 8 || length > 63))) return false;
  if (radio.mode == WIFI_MODE_STA) radio.mode = WIFI_MODE_APSTA;
  if (radio.mode == WIFI_MODE_NULL) radio.mode = WIFI_MODE_AP;
  if (!radio.apOn) apInterface.input = takeIn;  // Each start sets it afresh, as the core does.
  radio.apOn = true;
  return true;
}

bool WiFiClass::softAPConfig(IPAddress ip, IPAddress, IPAddress mask) {
  if (!radio.apOn || mask[2] != 255) return false;
  radio.apAddress = {ip[0], ip[1], ip[2], ip[3]};
  return true;
}

esp_netif_t* APClass::netif() { return reinterpret_cast<esp_netif_t*>(&apInterface); }
void* esp_netif_get_netif_impl(esp_netif_t* interface) { return interface; }
uint8_t pbuf_free(pbuf*) { return uint8_t(held--); }

uint8_t WiFiClass::softAPgetStationNum() { return 0; }

int16_t WiFiClass::scanNetworks(bool, bool, bool, uint32_t, uint8_t, const char*, const uint8_t*) {
  if (radio.mode == WIFI_MODE_AP || radio.mode == WIFI_MODE_NULL || radio.joining) return WIFI_SCAN_FAILED;
  radio.scanning = true;
  radio.scanDoneAt = world().nowMs + scanMs;
  return WIFI_SCAN_RUNNING;
}

int16_t WiFiClass::scanComplete() {
  if (!radio.scanning) return WIFI_SCAN_FAILED;
  if (before(radio.scanDoneAt)) return WIFI_SCAN_RUNNING;
  return int16_t(seen().size());
}

void WiFiClass::scanDelete() { radio.scanning = false; }
String WiFiClass::SSID(uint8_t i) { return i < seen().size() ? String(seen()[i].ssid) : String(); }
int32_t WiFiClass::RSSI(uint8_t i) { return i < seen().size() ? seen()[i].rssi : 0; }
int32_t WiFiClass::channel(uint8_t i) { return i < seen().size() ? seen()[i].channel : 0; }
wifi_auth_mode_t WiFiClass::encryptionType(uint8_t i) {
  return i < seen().size() && seen()[i].password.empty() ? WIFI_AUTH_OPEN : WIFI_AUTH_WPA2_PSK;
}

size_t WiFiClass::onEvent(WiFiEventFuncCb run, arduino_event_id_t) {
  radio.ended = std::move(run);
  return 1;
}

int lwipHere(int fd, void* out, unsigned* size);  // In Http.cpp, which can't see lwIP's types
int lwipThere(int fd, void* out, unsigned* size);
int lwip_getsockname(int fd, sockaddr* out, socklen_t* size) { return lwipHere(fd, out, size); }
int lwip_getpeername(int fd, sockaddr* out, socklen_t* size) { return lwipThere(fd, out, size); }

// lwIP's UDP calls, for name lookups on the hotspot
int lwip_socket(int, int, int) { return dnsSocket = 900; }

int lwip_bind(int, const sockaddr* at, socklen_t) {
  const sockaddr_in& to = *reinterpret_cast<const sockaddr_in*>(at);
  memcpy(dnsAddress.data(), &to.sin_addr, 4);
  return radio.apOn && ntohs(to.sin_port) == 53 && dnsAddress == radio.apAddress ? 0 : -1;
}

int lwip_close(int) {
  dnsSocket = -1;
  return 0;
}

ssize_t lwip_recvfrom(int, void* out, size_t size, int, sockaddr*, socklen_t*) {
  if (lookups.empty()) return -1;
  const std::string packet = lookups.front();
  lookups.pop_front();
  size = std::min(size, packet.size());
  memcpy(out, packet.data(), size);
  return ssize_t(size);
}

ssize_t lwip_sendto(int, const void* data, size_t size, int, const sockaddr*, socklen_t) {
  answers.emplace_back(static_cast<const char*>(data), size);
  return ssize_t(size);
}

bool MDNSResponder::begin(const char* name) { return name && *name; }
void MDNSResponder::end() {}
bool MDNSResponder::addService(const char* service, const char* proto, uint16_t port) {
  announce(std::string("_") + service + "._" + proto + " on port " + std::to_string(port));
  return true;
}
void MDNSResponder::addServiceTxt(const char* service, const char* proto, const char* key, const char* value) {
  announce(std::string("_") + service + "._" + proto + " with " + key + "=" + value);
}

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
  aboutToWrite();
  for (auto it = world().nvs.begin(); it != world().nvs.end();) {
    it = it->first.rfind(space_ + "/", 0) == 0 ? world().nvs.erase(it) : std::next(it);
  }
  sim::nvsChanged();
  return true;
}

bool Preferences::remove(const char* key) {
  aboutToWrite();
  if (!open_ || readOnly_ || !world().nvs.erase(space_ + "/" + key)) return false;
  sim::nvsChanged();
  return true;
}

bool Preferences::isKey(const char* key) { return open_ && world().nvs.count(space_ + "/" + key) > 0; }

size_t Preferences::putString(const char* key, const char* value) {
  if (!open_ || readOnly_ || strlen(key) > 15) return 0;
  aboutToWrite();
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

std::array<uint8_t, 4> boardAddress(bool hotspot) {
  if (hotspot) return radio.apAddress;
  const AccessPoint* ap = inRange(radio.ssid);
  // The worst of routers: it gives Clover the hotspot's own usual address.
  if (ap && ap->fault == "overlaps") return {192, 168, 71, 1};
  return {192, 168, 1, 50};
}

std::string hotspotHost() {
  std::string text;
  for (uint8_t part : radio.apAddress) text += (text.empty() ? "" : ".") + std::to_string(part);
  return text;
}

bool sendOverHotspot(const std::array<uint8_t, 4>& to) {
  if (!radio.apOn) return false;
  uint8_t frame[14 + 20] = {};
  frame[12] = 0x08;  // IPv4
  frame[14] = 0x45;
  memcpy(frame + 30, to.data(), 4);
  pbuf packet {nullptr, frame, sizeof frame, sizeof frame};
  reached = false;
  held = 1;
  if (apInterface.input(&packet, &apInterface) != ERR_OK) pbuf_free(&packet);  // As the Wi-Fi driver does
  if (held != 0) {
    printf("[sim] a packet was freed %d times\n", 1 - held);
    fflush(stdout);
    std::_Exit(1);
  }
  return reached;
}

bool askName(const std::string& packet) {
  if (dnsSocket < 0 || dnsAddress != radio.apAddress) return false;
  lookups.push_back(packet);
  return true;
}

std::string nameAnswer() {
  if (answers.empty()) return "";
  const std::string packet = answers.front();
  answers.pop_front();
  return packet;
}

std::string saveNetworks() {
  std::string text;
  for (const AccessPoint& ap : world().networks) {
    text += hex(ap.ssid) + "\t" + hex(ap.password) + "\t" + std::to_string(ap.rssi) + "\t" + (ap.fiveGHz ? "5" : "2") + "\t" +
            std::to_string(ap.channel) + "\t" + ap.fault + "\n";
  }
  return hex(text);
}

void loadNetworks(const std::string& saved) {
  world().networks.clear();
  for (const std::string& line : split(unhex(saved), '\n')) {
    const std::vector<std::string> f = split(line, '\t');
    if (f.size() < 5) continue;
    world().networks.push_back({unhex(f[0]), unhex(f[1]), atoi(f[2].c_str()), f[3] == "5", atoi(f[4].c_str()), f.size() > 5 ? f[5] : ""});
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
