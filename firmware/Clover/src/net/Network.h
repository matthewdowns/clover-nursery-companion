// Home Wi-Fi, the setup hotspot and the local name. Polled from the main loop: nothing here waits.
// The home network is saved in its own small namespace in the default NVS, apart from the other
// settings, so erasing those never cuts the board off. A new network is saved only once it has joined,
// so a wrong one never replaces one that works. Passwords are never printed or sent.
#pragma once
#include <Arduino.h>
#include <atomic>
#include "../store/Fittings.h"
#include "Connection.h"
#include "HotspotNames.h"
#include "HotspotRange.h"
#include "WifiBox.h"

namespace clover {

enum class Band : uint8_t { Auto, Only24, Only5 };

// As the radio has it now. Any task may ask.
HomeNetwork homeNetwork();

class Network {
 public:
  static constexpr uint32_t rssiEveryMs = 1000;

  // own: this Clover's name and its hotspot's, for as long as it runs. The radio is on once this is over.
  void begin(Print& log, const Fittings::Values& own);
  void tick(uint32_t now);

  // Tries a new home network, and saves it once it has joined. False, with the reason in `why`, if it
  // can't be a network.
  bool join(const char* ssid, const char* password, const char*& why);
  void forget();
  void startHotspot(HotspotBy by) { connection_.requestHotspot(by); }
  // Lists nearby networks when the scan finishes. False if it's scanning already.
  bool scan(Print& out);
  // What the web task asks for and is told
  WifiBox& box() { return box_; }

  bool saved() const { return saved_; }
  bool connected() const { return linkUp_; }
  bool hotspot() const { return connection_.hotspot(); }
  // The radio's own address. It never changes, and says nothing about the family.
  const char* id() const { return id_; }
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
  static constexpr uint32_t scanAgainMs = 1000;  // After the radio refused a scan
  static constexpr uint8_t scanTries = 5;

  void act(NetAction action);
  bool openHotspot();
  void keepClear(uint32_t now);
  void trialDone(Trial trial);
  bool keep(const char* ssid, const char* password);
  void startName();
  void scanTurn(uint32_t now);
  void readScan(int16_t found, uint32_t now);
  void publish(uint32_t now);

  Print* log_ = nullptr;
  const Fittings::Values* own_ = nullptr;
  Connection connection_;
  Ssid ssid_ = "";
  WifiPassword password_ = "";
  Ssid trialSsid_ = "";
  WifiPassword trialPassword_ = "";
  Ssid joinedSsid_ = "";
  std::atomic<uint8_t> ended_ {0};  // Why the radio last gave up. It says so from its own task.
  bool leaving_ = false;            // We dropped the link ourselves, so it isn't news.
  bool saved_ = false;
  bool linkUp_ = false;
  bool joined_ = false;
  bool nameStarted_ = false;
  char id_[18] = "";
  int8_t rssi_ = 0;
  uint32_t lastRssi_ = 0;
  Band band_ = Band::Auto;

  Print* scanOut_ = nullptr;
  bool scanWanted_ = false;
  bool scanning_ = false;
  uint8_t scanFailed_ = 0;
  uint32_t scanTriedAt_ = 0;

  HotspotNames names_;
  WifiBox box_;
};

}  // namespace clover
