// What the network should do next: join home Wi-Fi, wait and try again, or run the setup hotspot.
// Wi-Fi trouble never reboots the board. Pure logic: the caller passes in the link's state and the
// time, and carries out the action. Host tests drive it.
#pragma once
#include <stdint.h>

namespace clover {

enum class NetAction : uint8_t { None, Join, Leave, StartHotspot, StopHotspot };
enum class NetState : uint8_t { Idle, Joining, Connected, Waiting, Hotspot };

const char* netStateName(NetState state);

struct NetInputs {
  bool saved;   // A home network is saved.
  bool linkUp;  // Connected to it, with an address.
  int8_t rssi;  // dBm, while connected
};

class Connection {
 public:
  static constexpr uint32_t joinTimeoutMs = 20000;
  static constexpr uint32_t firstRetryMs = 1000;
  static constexpr uint32_t maxRetryMs = 60000;
  static constexpr uint32_t problemAfterMs = 3UL * 60 * 1000;  // Amber after this long without home Wi-Fi
  static constexpr int8_t weakRssi = -75;                       // Amber below this
  static constexpr uint32_t hotspotMs = 15UL * 60 * 1000;      // With a home network saved, the hotspot closes after this.

  // Called on every pass. Returns at most one action for the caller to carry out.
  NetAction tick(const NetInputs& in, uint32_t now);
  // A 10-second button hold, or the console.
  void requestHotspot() { hotspotWanted_ = true; }
  // A network was saved or forgotten: start again with it.
  void restart() { restart_ = true; }

  NetState state() const { return state_; }
  bool hotspot() const { return state_ == NetState::Hotspot; }
  // The status light's amber: home Wi-Fi lost for 3 minutes, or connected but weak.
  bool problem(uint32_t now) const;
  uint32_t retryMs() const { return retryMs_; }
  uint32_t failures() const { return failures_; }
  uint32_t hotspotLeftMs(uint32_t now) const;

 private:
  void enter(NetState state, uint32_t now) {
    state_ = state;
    since_ = now;
  }

  NetState state_ = NetState::Idle;
  uint32_t since_ = 0;
  uint32_t retryMs_ = firstRetryMs;
  uint32_t failures_ = 0;
  bool saved_ = false;
  bool weak_ = false;
  uint32_t downSince_ = 0;
  bool hotspotWanted_ = false;
  bool restart_ = false;
};

}  // namespace clover
