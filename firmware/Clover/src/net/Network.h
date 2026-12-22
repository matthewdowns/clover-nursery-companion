// Home Wi-Fi, the setup hotspot and the local name. Polled from the main loop: nothing here waits.
// The home network is saved in its own small namespace in the default NVS, apart from the other
// settings, so erasing those never cuts the board off. Its password is never printed.
#pragma once
#include <Arduino.h>
#include "Connection.h"

namespace clover {

enum class Band : uint8_t { Auto, Only24, Only5 };

class Network {
 public:
  static constexpr size_t ssidMax = 32;
  static constexpr size_t passwordMax = 63;
  static constexpr uint32_t rssiEveryMs = 1000;

  void begin(Print& log);
  void tick(uint32_t now);

  // Saves a home network and joins it. False, with the reason in `why`, if it can't be a network.
  bool save(const char* ssid, const char* password, const char*& why);
  void forget();
  void startHotspot() { connection_.requestHotspot(); }
  // Lists nearby networks when the scan finishes. False if it can't scan now.
  bool scan(Print& out);

  bool saved() const { return saved_; }
  bool connected() const { return linkUp_; }
  bool hotspot() const { return connection_.hotspot(); }
  // Its address on home Wi-Fi, or empty.
  void address(char (&out)[16]) const;
  int8_t signal() const { return linkUp_ ? rssi_ : 0; }  // dBm
  void setBand(Band band);
  bool problem(uint32_t now) const { return connection_.problem(now); }
  // True once after each join, such as to start internet time.
  bool joined() {
    const bool was = joined_;
    joined_ = false;
    return was;
  }
  void printStatus(Print& out, uint32_t now) const;

 private:
  void act(NetAction action);
  void startName();

  Print* log_ = nullptr;
  Connection connection_;
  char ssid_[ssidMax + 1] = "";
  char password_[passwordMax + 1] = "";
  char joinedSsid_[ssidMax + 1] = "";
  bool leaving_ = false;  // We dropped the link ourselves, so it isn't news.
  bool saved_ = false;
  bool linkUp_ = false;
  bool joined_ = false;
  bool nameStarted_ = false;
  int8_t rssi_ = 0;
  uint32_t lastRssi_ = 0;
  Print* scanOut_ = nullptr;
  Band band_ = Band::Auto;
};

}  // namespace clover
