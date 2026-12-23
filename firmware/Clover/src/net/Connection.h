// What the network should do next: join home Wi-Fi, wait and try again, try a new network, or run the
// setup hotspot beside all that. Wi-Fi trouble never reboots the board. Pure logic: the caller passes
// in the link's state and the time, and carries out the action. Host tests drive it.
#pragma once
#include <stdint.h>

namespace clover {

// Join is the saved network. Try is the new one, which is saved only once it has joined.
enum class NetAction : uint8_t { None, Join, Try, Leave, StartHotspot, StopHotspot };
enum class NetState : uint8_t { Idle, Leaving, Joining, Trying, Connected, Waiting };
// Who started the hotspot. Only a hold of the button shows that someone is at the board.
enum class HotspotBy : uint8_t { Nobody, NoNetwork, Console, Button };
// How the last try of a new network went.
enum class Trial : uint8_t { None, Running, Joined, WrongPassword, NotFound, NoAddress, Refused, NotSaved };

const char* netStateName(NetState state);
// The radio's reason code for a try that ended
Trial trialFrom(uint8_t reason);

struct NetInputs {
  bool saved = false;   // A home network is saved.
  bool linkUp = false;  // Connected, with an address
  int8_t rssi = 0;      // dBm, while connected
  bool linked = false;  // Connected, perhaps with no address yet
  uint8_t ended = 0;    // Why the radio gave up since the last call, or 0
};

class Connection {
 public:
  static constexpr uint32_t joinTimeoutMs = 20000;
  static constexpr uint32_t leaveMs = 1000;  // For the radio to let go of one network before the next
  static constexpr uint32_t firstRetryMs = 1000;
  static constexpr uint32_t maxRetryMs = 60000;
  static constexpr uint32_t problemAfterMs = 3UL * 60 * 1000;  // Amber after this long without home Wi-Fi
  static constexpr int8_t weakRssi = -75;                       // Amber below this
  static constexpr uint32_t hotspotMs = 15UL * 60 * 1000;      // With a home network saved, the hotspot closes after this.
  static constexpr uint32_t joinedMs = 2UL * 60 * 1000;        // After a new network joined, so the page can say so
  static constexpr uint8_t maxTries = 2;                        // Of a new network, if the radio gives up early

  // Called on every pass. Returns at most one action for the caller to carry out.
  NetAction tick(const NetInputs& in, uint32_t now);
  // A 10-second button hold, or the console.
  void requestHotspot(HotspotBy by) {
    if (by > wanted_) wanted_ = by;
  }
  // Leaves the network in use and tries a new one. The caller keeps the saved one until it's in.
  void tryNew() {
    tryWanted_ = true;
    trial_ = Trial::Running;
  }
  // The new network joined but couldn't be saved: back to the old one.
  void notSaved() { notSaved_ = true; }
  // The saved network was forgotten: start again.
  void restart() { restart_ = true; }

  NetState state() const { return state_; }
  Trial trial() const { return trial_; }
  bool hotspot() const { return by_ != HotspotBy::Nobody; }
  HotspotBy hotspotBy() const { return by_; }
  // Someone held the button in the last 15 minutes, and its hotspot is still on.
  bool held() const { return held_; }
  // Which hold that was, from 1, or 0 for none. What a hold allows, it allows once.
  uint32_t hold() const { return held_ ? holds_ : 0; }
  // The amber status: home Wi-Fi lost for 3 minutes, or connected but weak.
  bool problem(uint32_t now) const;
  uint32_t retryMs() const { return retryMs_; }
  uint32_t failures() const { return failures_; }
  // 0 if it isn't on, or has no time limit.
  uint32_t hotspotLeftMs(uint32_t now) const;

 private:
  void enter(NetState state, uint32_t now) {
    state_ = state;
    since_ = now;
  }
  NetAction leaveFor(NetState goal, uint32_t now) {
    goal_ = goal;
    enter(NetState::Leaving, now);
    return NetAction::Leave;
  }
  NetAction start(NetState goal, uint32_t now) {
    enter(goal, now);
    return goal == NetState::Trying ? NetAction::Try : NetAction::Join;
  }
  NetAction failTrial(Trial why, uint32_t now);
  bool busy() const { return state_ == NetState::Trying || (state_ == NetState::Leaving && goal_ == NetState::Trying); }

  NetState state_ = NetState::Idle;
  NetState goal_ = NetState::Idle;  // After Leaving
  uint32_t since_ = 0;
  uint32_t retryMs_ = firstRetryMs;
  uint32_t failures_ = 0;
  bool saved_ = false;
  bool weak_ = false;
  uint32_t downSince_ = 0;
  bool restart_ = false;

  Trial trial_ = Trial::None;
  bool tryWanted_ = false;
  bool notSaved_ = false;
  bool hadHome_ = false;  // The saved network was up when the try began.
  uint8_t tries_ = 0;
  uint8_t ended_ = 0;     // The last reason in this try

  HotspotBy by_ = HotspotBy::Nobody;
  HotspotBy wanted_ = HotspotBy::Nobody;
  uint32_t hotspotAt_ = 0;
  uint32_t hotspotFor_ = 0;
  uint32_t heldAt_ = 0;
  bool held_ = false;
  uint32_t holds_ = 0;
};

}  // namespace clover
