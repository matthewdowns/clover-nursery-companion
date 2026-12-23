// What the web task may ask of the network, and what it may know of it. The main loop owns the radio,
// so a request waits here until the loop's next turn, and neither task waits for the other.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <mutex>
#include "Connection.h"

namespace clover {

constexpr size_t ssidMax = 32;      // Bytes, of any kind but zero
constexpr size_t passwordMax = 63;  // Bytes: an accented letter takes two.
using Ssid = char[ssidMax + 1];
using WifiPassword = char[passwordMax + 1];
using ShownName = char[ssidMax * 3 + 4];

// A name that's safe to print and to send. A network may call itself anything, so whatever isn't sound
// UTF-8, or would move the cursor, becomes U+FFFD. False if that changed it.
bool showName(const char* ssid, ShownName& out);
// Null, or why these can't be a network.
const char* wifiProblem(const char* ssid, const char* password);

struct NearbyNetwork {
  Ssid ssid = "";
  int8_t rssi = 0;
  bool open = false;
};

// Strongest first, and one for each name
struct NearbyList {
  static constexpr uint8_t most = 24;
  NearbyNetwork network[most];
  uint8_t count = 0;
  bool scanned = false;  // Since the start
  uint32_t at = 0;       // millis() when it was finished

  void add(const char* ssid, int8_t rssi, bool open);
};

// No password is ever in here.
struct WifiReport {
  bool saved = false;
  Ssid ssid = "";  // The saved network
  bool connected = false;
  int8_t signal = 0;
  char address[16] = "";
  Trial trial = Trial::None;
  Ssid tried = "";  // The last new network
  bool scanning = false;
  bool hotspot = false;
  uint32_t hold = 0;  // Which hold of the button started it, or 0 if none did in the last 15 minutes
  uint32_t hotspotLeftMs = 0;  // 0 for no limit
};

class WifiBox {
 public:
  // For the web task. A new network replaces one that hasn't been taken yet.
  void join(const char* ssid, const char* password);
  void scan();
  WifiReport report() const;
  NearbyList nearby() const;

  // For the main loop
  bool takeJoin(Ssid& ssid, WifiPassword& password);
  bool takeScan();
  void set(const WifiReport& report);
  void set(const NearbyList& nearby);

 private:
  mutable std::mutex lock_;
  bool joinWanted_ = false;
  bool scanWanted_ = false;
  Ssid ssid_ = "";
  WifiPassword password_ = "";
  WifiReport report_;
  NearbyList nearby_;
};

}  // namespace clover
