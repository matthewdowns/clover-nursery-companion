#include "Network.h"
#include <ESPmDNS.h>
#include <Preferences.h>
#include <WiFi.h>
#include <esp_netif_net_stack.h>
#include <string.h>
#include "HotspotGuard.h"

namespace clover {

namespace {

constexpr const char* store = "wifi";
constexpr const char* homeKey = "home";  // Name and password in one value, so a power cut can't mix two networks
constexpr uint8_t weLeft = 8;            // WIFI_REASON_ASSOC_LEAVE
constexpr uint32_t channelMs = 120;      // Of a scan. The hotspot and home Wi-Fi wait that long at a time.
constexpr size_t homeSize = 2 * (ssidMax + passwordMax) + 2;

const char* bandName() {
  switch (WiFi.getBand()) {
    case WIFI_BAND_2G: return "2.4 GHz";
    case WIFI_BAND_5G: return "5 GHz";
    default: return "unknown band";
  }
}

// Channels shared with radar. A board isn't trusted to start a hotspot there.
bool radarChannel(uint8_t channel) { return channel >= 52 && channel <= 144; }

void guard() { guardHotspot(static_cast<netif*>(esp_netif_get_netif_impl(WiFi.AP.netif()))); }

// A name to print
struct Shown {
  ShownName name;
  explicit Shown(const char* ssid) { showName(ssid, name); }
};

char* writeHex(char* out, const char* text) {
  for (; *text; ++text) out += snprintf(out, 3, "%02x", uint8_t(*text));
  return out;
}

// Up to `end`. Null if it isn't sound hex, or doesn't fit.
const char* readHex(const char* in, char end, char* out, size_t size) {
  for (; *in && *in != end; in += 2) {
    unsigned byte;
    if (!in[1] || in[1] == end || size < 2 || sscanf(in, "%2x", &byte) != 1 || !byte) return nullptr;
    *out++ = char(byte);
    --size;
  }
  *out = '\0';
  return *in == end ? in : nullptr;
}

}  // namespace

HomeNetwork homeNetwork() {
  const IPAddress ip = WiFi.localIP(), mask = WiFi.subnetMask();
  return {{ip[0], ip[1], ip[2], ip[3]}, {mask[0], mask[1], mask[2], mask[3]}};
}

void Network::begin(Print& log, const Fittings::Values& own) {
  log_ = &log;
  own_ = &own;
  Preferences saved;
  if (saved.begin(store, true)) {
    char home[homeSize] = "";
    if (saved.isKey(homeKey)) saved.getString(homeKey, home, sizeof home);
    const char* rest = readHex(home, ' ', ssid_, sizeof ssid_);
    saved_ = rest && *ssid_ && readHex(rest + 1, '\0', password_, sizeof password_);
    memset(home, 0, sizeof home);
    if (!saved_) {  // From before the two were kept in one
      saved_ = saved.getString("ssid", ssid_, sizeof ssid_) > 1;
      saved.getString("pass", password_, sizeof password_);
    }
    saved.end();
  }
  // The firmware keeps the network itself and does its own reconnecting, with back-off.
  WiFi.persistent(false);
  WiFi.setHostname(own.hostname);
  WiFi.mode(WIFI_STA);
  snprintf(id_, sizeof id_, "%s", WiFi.macAddress().c_str());
  WiFi.setAutoReconnect(false);
  WiFi.onEvent(
      [this](arduino_event_id_t, arduino_event_info_t info) {
        const uint8_t reason = info.wifi_sta_disconnected.reason;
        if (reason != weLeft) ended_ = reason;
      },
      ARDUINO_EVENT_WIFI_STA_DISCONNECTED);
  setBand(band_);
}

void Network::setBand(Band band) {
  band_ = band;
  WiFi.setBandMode(band == Band::Only24  ? WIFI_BAND_MODE_2G_ONLY
                   : band == Band::Only5 ? WIFI_BAND_MODE_5G_ONLY
                                         : WIFI_BAND_MODE_AUTO);  // The C5 chooses 2.4 or 5 GHz itself.
}

void Network::address(char (&out)[16]) const {
  out[0] = '\0';
  if (!linkUp_) return;
  const IPAddress ip = WiFi.localIP();
  snprintf(out, sizeof out, "%u.%u.%u.%u", ip[0], ip[1], ip[2], ip[3]);
}

void Network::tick(uint32_t now) {
  Ssid ssid;
  WifiPassword password;
  const char* why;
  if (box_.takeJoin(ssid, password)) join(ssid, password, why);  // The API has checked them.
  memset(password, 0, sizeof password);

  const wl_status_t status = WiFi.status();
  const bool up = status == WL_CONNECTED;
  if (up && (!linkUp_ || now - lastRssi_ >= rssiEveryMs)) {
    rssi_ = WiFi.RSSI();
    lastRssi_ = now;
    keepClear(now);
  }
  if (up && !linkUp_) {
    memcpy(joinedSsid_, connection_.state() == NetState::Trying ? trialSsid_ : ssid_, sizeof joinedSsid_);
    log_->printf("Wi-Fi: joined %s, %d dBm, %s channel %u.\n", Shown(joinedSsid_).name, rssi_, bandName(),
                 unsigned(WiFi.channel()));
    joined_ = true;
    leaving_ = false;
    startName();
  } else if (!up && linkUp_) {
    log_->printf(leaving_ ? "Wi-Fi: left %s.\n" : "Wi-Fi: lost %s. Trying again.\n", Shown(joinedSsid_).name);
    leaving_ = false;
  }
  linkUp_ = up;

  // WL_IDLE_STATUS is the core's word for a link with no address yet.
  const bool linked = up || status == WL_IDLE_STATUS;
  const Trial before = connection_.trial();
  const NetAction action = connection_.tick({saved_, up, rssi_, linked, ended_.exchange(0)}, now);
  if (connection_.trial() != before) trialDone(connection_.trial());
  act(action);
  scanTurn(now);
  if (connection_.hotspot()) guard();
  names_.tick(connection_.hotspot(), now);
  publish(now);
}

void Network::act(NetAction action) {
  switch (action) {
    case NetAction::None: return;
    case NetAction::Join:
      log_->printf("Wi-Fi: joining %s.\n", Shown(ssid_).name);
      WiFi.begin(ssid_, password_);
      return;
    case NetAction::Try:
      log_->printf("Wi-Fi: trying %s.\n", Shown(trialSsid_).name);
      ended_ = 0;
      WiFi.begin(trialSsid_, trialPassword_);
      return;
    case NetAction::Leave:
      leaving_ = linkUp_;
      WiFi.disconnect(false, false, 0);  // Without waiting for the link to end
      return;
    case NetAction::StartHotspot:
      // Beside home Wi-Fi, on its channel. On a radar channel it runs alone.
      if (linkUp_ && radarChannel(WiFi.channel())) {
        leaving_ = true;
        WiFi.disconnect(false, false, 0);
      }
      if (openHotspot()) {
        log_->printf("Setup hotspot on: %s. %s\n", own_->hotspotName,
                     saved_ ? "It closes in 15 minutes." : "It stays on until a home network is saved.");
      } else {
        log_->println("The setup hotspot didn't start.");
      }
      startName();
      return;
    case NetAction::StopHotspot:
      WiFi.mode(WIFI_STA);  // softAPdisconnect() would leave it on, open, for a moment.
      log_->println("Setup hotspot off.");
      return;
  }
}

bool Network::openHotspot() {
  const uint8_t (&own)[4] = hotspotAddress();
  const IPAddress address(own[0], own[1], own[2], own[3]);
  WiFi.mode(WIFI_AP_STA);
  // Without a password it would be open to the whole street.
  if (own_->hotspotPassword[0] && WiFi.softAP(own_->hotspotName, own_->hotspotPassword) &&
      WiFi.softAPConfig(address, address, IPAddress(255, 255, 255, 0))) {
    guard();
    return true;
  }
  WiFi.mode(WIFI_STA);  // Rather than at an address nothing here expects
  return false;
}

// Moves the hotspot when home Wi-Fi turns out to use its addresses. Starting it again makes the phones
// on it ask for new ones. It stays there until a restart, or until home uses that range too.
void Network::keepClear(uint32_t now) {
  const uint8_t range = rangeFor(hotspotRange(), homeNetwork());
  if (range == hotspotRange()) return;
  useHotspotRange(range);
  char own[16];
  hotspotAddressText(own);
  log_->printf("Setup hotspot: moved to %s, since home Wi-Fi uses the same addresses.\n", own);
  if (!connection_.hotspot()) return;
  names_.tick(false, now);
  WiFi.mode(WIFI_STA);
  if (!openHotspot()) log_->println("The setup hotspot didn't start.");
}

void Network::trialDone(Trial trial) {
  const char* why = nullptr;
  switch (trial) {
    case Trial::None:
    case Trial::Running: return;
    case Trial::Joined:
      if (!keep(trialSsid_, trialPassword_)) {
        connection_.notSaved();
        return;
      }
      memcpy(ssid_, trialSsid_, sizeof ssid_);
      memcpy(password_, trialPassword_, sizeof password_);
      saved_ = true;
      log_->printf("Wi-Fi: saved %s.\n", Shown(ssid_).name);
      break;
    case Trial::WrongPassword: why = "wrong password"; break;
    case Trial::NotFound: why = "it wasn't found"; break;
    case Trial::NoAddress: why = "the router gave no address"; break;
    case Trial::Refused: why = "it refused"; break;
    case Trial::NotSaved: why = "it couldn't be saved to flash"; break;
  }
  if (why) {
    log_->printf("Wi-Fi: couldn't join %s: %s.%s\n", Shown(trialSsid_).name, why, saved_ ? " Keeping the old network." : "");
  }
  memset(trialPassword_, 0, sizeof trialPassword_);
}

void Network::startName() {
  if (nameStarted_) return;
  nameStarted_ = MDNS.begin(own_->hostname);
  if (!nameStarted_) return;
  log_->printf("Local name: %s.local\n", own_->hostname);
  // How Home Assistant finds Clover. The radio's own address never changes, and says nothing about the family.
  MDNS.addService("clover", "tcp", 80);
  MDNS.addServiceTxt("clover", "tcp", "id", id());
}

// Flash changes one value whole or not at all, so a power cut leaves the old network or the new one.
bool Network::keep(const char* ssid, const char* password) {
  char home[homeSize];
  char* end = writeHex(home, ssid);
  *end++ = ' ';
  *end = '\0';
  end = writeHex(end, password);
  Preferences saved;
  const bool kept = saved.begin(store, false) && saved.putString(homeKey, home) == size_t(end - home);
  if (kept && saved.isKey("ssid")) {
    saved.remove("ssid");
    saved.remove("pass");
  }
  saved.end();
  memset(home, 0, sizeof home);
  return kept;
}

bool Network::join(const char* ssid, const char* password, const char*& why) {
  why = wifiProblem(ssid, password);
  if (why) return false;
  snprintf(trialSsid_, sizeof trialSsid_, "%s", ssid);
  snprintf(trialPassword_, sizeof trialPassword_, "%s", password);
  connection_.tryNew();
  return true;
}

void Network::forget() {
  Preferences saved;
  if (saved.begin(store, false)) {
    saved.clear();
    saved.end();
  }
  ssid_[0] = '\0';
  memset(password_, 0, sizeof password_);
  saved_ = false;
  connection_.restart();
}

bool Network::scan(Print& out) {
  if (scanOut_) return false;
  scanOut_ = &out;
  scanWanted_ = true;
  return true;
}

// The radio visits each channel for up to 120 ms and returns to its own in between, so phones wait a
// moment at a time and lose nothing. It can't scan while it joins.
void Network::scanTurn(uint32_t now) {
  scanWanted_ |= box_.takeScan();
  if (scanning_) {
    const int16_t found = WiFi.scanComplete();
    if (found == WIFI_SCAN_RUNNING) return;
    scanning_ = false;
    readScan(found, now);
    return;
  }
  const NetState state = connection_.state();
  if (!scanWanted_ || state == NetState::Joining || state == NetState::Trying || state == NetState::Leaving) return;
  if (scanFailed_ && now - scanTriedAt_ < scanAgainMs) return;
  scanTriedAt_ = now;
  if (WiFi.scanNetworks(true, false, false, channelMs) == WIFI_SCAN_RUNNING) {
    scanning_ = true;
  } else if (++scanFailed_ >= scanTries) {
    readScan(WIFI_SCAN_FAILED, now);
  }
  if (scanning_) scanFailed_ = 0;
}

void Network::readScan(int16_t found, uint32_t now) {
  Print* out = scanOut_;
  scanOut_ = nullptr;
  scanWanted_ = false;
  scanFailed_ = 0;
  if (found < 0) {
    if (out) out->println("The scan failed.");
    return;
  }
  if (out) out->printf("%d network%s:\n", found, found == 1 ? "" : "s");
  NearbyList list;
  list.scanned = true;
  list.at = now;
  for (int16_t i = 0; i < found; ++i) {
    const String ssid = WiFi.SSID(i);
    const int32_t rssi = WiFi.RSSI(i);
    list.add(ssid.c_str(), int8_t(rssi), WiFi.encryptionType(i) == WIFI_AUTH_OPEN);
    if (out) out->printf("  %4ld dBm  ch %3ld  %s\n", (long)rssi, (long)WiFi.channel(i), Shown(ssid.c_str()).name);
  }
  WiFi.scanDelete();
  box_.set(list);
}

void Network::publish(uint32_t now) {
  WifiReport report;
  report.saved = saved_;
  memcpy(report.ssid, ssid_, sizeof report.ssid);
  report.connected = linkUp_;
  report.signal = signal();
  address(report.address);
  report.trial = connection_.trial();
  memcpy(report.tried, trialSsid_, sizeof report.tried);
  report.scanning = scanning_ || scanWanted_;
  report.hotspot = connection_.hotspot();
  report.hold = connection_.hold();
  report.hotspotLeftMs = connection_.hotspotLeftMs(now);
  box_.set(report);
}

void Network::printStatus(Print& out, uint32_t now) const {
  out.printf("Wi-Fi: %s", netStateName(connection_.state()));
  if (linkUp_) {
    const IPAddress ip = WiFi.localIP();
    out.printf(" to %s, %d dBm, %s channel %u, %u.%u.%u.%u", Shown(joinedSsid_).name, rssi_, bandName(),
               unsigned(WiFi.channel()), ip[0], ip[1], ip[2], ip[3]);
  } else if (saved_) {
    out.printf(", network %s, %lu failed tries, ", Shown(ssid_).name, (unsigned long)connection_.failures());
    if (hotspot()) out.print("next when the hotspot closes");
    else out.printf("next wait %lu s", (unsigned long)(connection_.retryMs() / 1000));
  } else {
    out.print(", no home network saved");
  }
  out.println();
  if (hotspot()) {
    char own[16];
    hotspotAddressText(own);
    out.printf("Hotspot: %s, %s, %u connected", own_->hotspotName, own, unsigned(WiFi.softAPgetStationNum()));
    if (saved_) out.printf(", closes in %lu s", (unsigned long)(connection_.hotspotLeftMs(now) / 1000));
    out.println();
  }
  out.printf("Local name: %s.local%s\n", own_->hostname, nameStarted_ ? "" : " (not started yet)");
  if (problem(now)) out.println("The status is amber: Wi-Fi is weak or has been down for 3 minutes.");
}

}  // namespace clover
