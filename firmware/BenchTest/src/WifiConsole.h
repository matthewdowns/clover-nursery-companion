// The same console over Wi-Fi, for checks on the wall charger, where the XIAO's one jack has no computer
// on it. One computer at a time, through `v2.py bench --wifi`, which sends a zero every second. Without
// one for 10 s, the console closes and its run stops. Nothing here waits.
#pragma once
#include <stdint.h>

namespace clover {

class WifiConsole {
 public:
  static constexpr uint16_t port = 2323;  // Also in tools/v2.py
  static constexpr uint32_t silentMs = 10000;

  bool begin();
  // True once for each computer that connects.
  bool accepted(uint32_t now);
  // The next typed character, or -1.
  int read(uint32_t now);
  void write(const char* text);
  // True once after the computer has gone.
  bool gone(uint32_t now);

 private:
  void send(const char* data, int length);
  void close();

  int server_ = -1;
  int client_ = -1;
  bool gone_ = false;
  uint32_t heardAt_ = 0;
};

// As much Wi-Fi traffic as the radio takes, to the router's discard port.
class Traffic {
 public:
  void send(uint32_t routerAddress);
  uint32_t kilobytes() const { return uint32_t(bytes_ / 1024); }

 private:
  int socket_ = -1;
  uint64_t bytes_ = 0;
};

}  // namespace clover
