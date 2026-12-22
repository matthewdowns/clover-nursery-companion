#include "Network.h"
#include <ESPmDNS.h>
#include <Preferences.h>
#include <WiFi.h>
#include <string.h>
#include "../Device.h"

namespace clover {

namespace {

constexpr const char* store = "wifi";

const char* bandName() {
  switch (WiFi.getBand()) {
    case WIFI_BAND_2G: return "2.4 GHz";
    case WIFI_BAND_5G: return "5 GHz";
    default: return "unknown band";
  }
}

}  // namespace

void Network::begin(Print& log) {
  log_ = &log;
  Preferences saved;
  if (saved.begin(store, true)) {
    saved_ = saved.getString("ssid", ssid_, sizeof ssid_) > 1;
    saved.getString("pass", password_, sizeof password_);
    saved.end();
  }
  // The firmware keeps the network itself and does its own reconnecting, with back-off.
  WiFi.persistent(false);
  WiFi.setHostname(device::hostname);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(false);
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
  const bool up = WiFi.status() == WL_CONNECTED;
  if (up && (!linkUp_ || now - lastRssi_ >= rssiEveryMs)) {
    rssi_ = WiFi.RSSI();
    lastRssi_ = now;
  }
  if (up && !linkUp_) {
    memcpy(joinedSsid_, ssid_, sizeof joinedSsid_);
    log_->printf("Wi-Fi: joined %s, %d dBm, %s channel %u.\n", ssid_, rssi_, bandName(), unsigned(WiFi.channel()));
    joined_ = true;
    startName();
  } else if (!up && linkUp_) {
    log_->printf(leaving_ ? "Wi-Fi: left %s.\n" : "Wi-Fi: lost %s. Trying again.\n", joinedSsid_);
  }
  leaving_ = false;
  linkUp_ = up;
  act(connection_.tick({saved_, up, rssi_}, now));

  if (scanOut_) {
    const int16_t found = WiFi.scanComplete();
    if (found == WIFI_SCAN_RUNNING) return;
    Print& out = *scanOut_;
    scanOut_ = nullptr;
    if (found < 0) {
      out.println("The scan failed.");
      return;
    }
    out.printf("%d network%s:\n", found, found == 1 ? "" : "s");
    for (int16_t i = 0; i < found; ++i) {
      out.printf("  %4ld dBm  ch %3ld  %s\n", (long)WiFi.RSSI(i), (long)WiFi.channel(i), WiFi.SSID(i).c_str());
    }
    WiFi.scanDelete();
  }
}

void Network::act(NetAction action) {
  switch (action) {
    case NetAction::None: return;
    case NetAction::Join:
      log_->printf("Wi-Fi: joining %s.\n", ssid_);
      WiFi.begin(ssid_, password_);
      return;
    case NetAction::Leave:
      leaving_ = linkUp_;
      WiFi.disconnect(false);
      return;
    case NetAction::StartHotspot:
      leaving_ = linkUp_;
      WiFi.disconnect(false);
      WiFi.mode(WIFI_AP_STA);  // Both, so it can still scan for home networks.
      if (WiFi.softAP(device::hotspotName, device::hotspotPassword)) {
        log_->printf("Setup hotspot on: %s. %s\n", device::hotspotName,
                     saved_ ? "It closes in 15 minutes." : "It stays on until a home network is saved.");
      } else {
        log_->println("The setup hotspot didn't start.");
      }
      startName();
      return;
    case NetAction::StopHotspot:
      WiFi.softAPdisconnect(false);
      WiFi.mode(WIFI_STA);
      log_->println("Setup hotspot off.");
      return;
  }
}

void Network::startName() {
  if (nameStarted_) return;
  nameStarted_ = MDNS.begin(device::hostname);
  if (nameStarted_) log_->printf("Local name: %s.local\n", device::hostname);
}

bool Network::save(const char* ssid, const char* password, const char*& why) {
  const size_t ssidLength = strlen(ssid);
  const size_t passwordLength = strlen(password);
  if (ssidLength == 0 || ssidLength > ssidMax) {
    why = "a network name is 1 to 32 characters";
    return false;
  }
  if (passwordLength != 0 && (passwordLength < 8 || passwordLength > passwordMax)) {
    why = "a Wi-Fi password is 8 to 63 characters, or none for an open network";
    return false;
  }
  Preferences saved;
  if (!saved.begin(store, false) || !saved.putString("ssid", ssid) || saved.putString("pass", password) != passwordLength) {
    saved.end();
    why = "it couldn't be saved to flash";
    return false;
  }
  saved.end();
  memcpy(ssid_, ssid, ssidLength + 1);
  memcpy(password_, password, passwordLength + 1);
  saved_ = true;
  connection_.restart();
  return true;
}

void Network::forget() {
  Preferences saved;
  if (saved.begin(store, false)) {
    saved.clear();
    saved.end();
  }
  ssid_[0] = password_[0] = '\0';
  saved_ = false;
  connection_.restart();
}

bool Network::scan(Print& out) {
  if (scanOut_) return false;
  if (WiFi.scanNetworks(true) != WIFI_SCAN_RUNNING) return false;
  scanOut_ = &out;
  return true;
}

void Network::printStatus(Print& out, uint32_t now) const {
  out.printf("Wi-Fi: %s", netStateName(connection_.state()));
  if (linkUp_) {
    const IPAddress ip = WiFi.localIP();
    out.printf(" to %s, %d dBm, %s channel %u, %u.%u.%u.%u", ssid_, rssi_, bandName(), unsigned(WiFi.channel()), ip[0],
               ip[1], ip[2], ip[3]);
  } else if (saved_ && !hotspot()) {
    out.printf(", network %s, %lu failed tries, next wait %lu s", ssid_, (unsigned long)connection_.failures(),
               (unsigned long)(connection_.retryMs() / 1000));
  } else if (!saved_) {
    out.print(", no home network saved");
  }
  out.println();
  if (hotspot()) {
    out.printf("Hotspot: %s, %u connected", device::hotspotName, unsigned(WiFi.softAPgetStationNum()));
    if (saved_) out.printf(", closes in %lu s", (unsigned long)(connection_.hotspotLeftMs(now) / 1000));
    out.println();
  }
  out.printf("Local name: %s.local%s\n", device::hostname, nameStarted_ ? "" : " (not started yet)");
  if (problem(now)) out.println("The status light shows amber: Wi-Fi is weak or has been down for 3 minutes.");
}

}  // namespace clover
