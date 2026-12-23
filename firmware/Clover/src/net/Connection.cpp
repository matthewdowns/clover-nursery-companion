#include "Connection.h"

namespace clover {

const char* netStateName(NetState state) {
  switch (state) {
    case NetState::Idle: return "idle";
    case NetState::Leaving: return "leaving";
    case NetState::Joining: return "joining";
    case NetState::Trying: return "trying a new network";
    case NetState::Connected: return "connected";
    case NetState::Waiting: return "waiting to try again";
  }
  return "unknown";
}

// ESP-IDF's wifi_err_reason_t. A wrong password shows up as a handshake that doesn't finish.
Trial trialFrom(uint8_t reason) {
  switch (reason) {
    case 14:   // MIC_FAILURE
    case 15:   // 4WAY_HANDSHAKE_TIMEOUT
    case 202:  // AUTH_FAIL
    case 204:  // HANDSHAKE_TIMEOUT
      return Trial::WrongPassword;
    case 201: return Trial::NotFound;  // NO_AP_FOUND
  }
  return Trial::Refused;
}

NetAction Connection::tick(const NetInputs& in, uint32_t now) {
  saved_ = in.saved;
  weak_ = in.linkUp && in.rssi < weakRssi;
  if (held_ && now - heldAt_ >= hotspotMs) held_ = false;

  if (wanted_ != HotspotBy::Nobody) {
    const HotspotBy by = wanted_;
    const bool on = hotspot();
    wanted_ = HotspotBy::Nobody;
    if (by == HotspotBy::Button) {
      held_ = true;
      ++holds_;
      heldAt_ = now;
    }
    // A hold always starts 15 new minutes. The console leaves a running hotspot as it is.
    if (!on || by == HotspotBy::Button) {
      by_ = by;
      hotspotAt_ = now;
      hotspotFor_ = hotspotMs;
    }
    if (!on) return NetAction::StartHotspot;
  }

  if (restart_) {
    restart_ = tryWanted_ = notSaved_ = false;
    trial_ = Trial::None;
    retryMs_ = firstRetryMs;
    failures_ = 0;
    downSince_ = now;
    enter(NetState::Idle, now);
    return NetAction::Leave;
  }

  if (tryWanted_) {
    tryWanted_ = false;
    // A second new network before the first has finished doesn't change what there is to go back to.
    if (!busy()) hadHome_ = state_ == NetState::Connected;
    trial_ = Trial::Running;
    tries_ = ended_ = 0;
    return leaveFor(NetState::Trying, now);
  }

  if (notSaved_) {
    notSaved_ = false;
    if (trial_ == Trial::Joined) return failTrial(Trial::NotSaved, now);
  }

  // Not while a try is running, which would take the page away before its answer.
  if (hotspot() && in.saved && !busy() && now - hotspotAt_ >= hotspotFor_) {
    by_ = HotspotBy::Nobody;
    held_ = false;
    if (state_ == NetState::Waiting) {
      retryMs_ = firstRetryMs;
      enter(NetState::Idle, now);
    }
    return NetAction::StopHotspot;
  }

  switch (state_) {
    case NetState::Idle:
      downSince_ = now;
      if (in.saved) return in.linked ? leaveFor(NetState::Joining, now) : start(NetState::Joining, now);
      if (hotspot()) return NetAction::None;
      by_ = HotspotBy::NoNetwork;
      hotspotAt_ = now;
      hotspotFor_ = hotspotMs;
      return NetAction::StartHotspot;

    case NetState::Leaving:
      if (in.linked && now - since_ < leaveMs) return NetAction::None;
      // Still on the old network: a try now could take its link for the new one's.
      if (in.linked && goal_ == NetState::Trying) return failTrial(Trial::Refused, now);
      return start(goal_, now);

    case NetState::Trying:
      if (in.linkUp) {
        enter(NetState::Connected, now);
        trial_ = Trial::Joined;
        retryMs_ = firstRetryMs;
        failures_ = 0;
        hotspotAt_ = now;
        hotspotFor_ = joinedMs;
        return NetAction::None;
      }
      if (in.ended) {
        ended_ = in.ended;
        if (++tries_ >= maxTries) return failTrial(trialFrom(ended_), now);
        return NetAction::Try;  // One lost packet can look like a wrong password.
      }
      if (now - since_ < joinTimeoutMs) return NetAction::None;
      return failTrial(in.linked ? Trial::NoAddress : trialFrom(ended_), now);

    case NetState::Joining:
      if (in.linkUp) {
        enter(NetState::Connected, now);
        retryMs_ = firstRetryMs;
        return NetAction::None;
      }
      if (now - since_ < joinTimeoutMs) return NetAction::None;
      ++failures_;
      enter(NetState::Waiting, now);
      return NetAction::Leave;

    case NetState::Connected:
      if (in.linkUp) return NetAction::None;
      downSince_ = now;
      enter(NetState::Waiting, now);
      return NetAction::Leave;

    case NetState::Waiting:
      // Each try moves the radio to other channels, which would drop phones off the hotspot.
      if (hotspot() || now - since_ < retryMs_) return NetAction::None;
      retryMs_ = retryMs_ * 2 > maxRetryMs ? maxRetryMs : retryMs_ * 2;
      if (!in.saved) {
        enter(NetState::Idle, now);
        return NetAction::None;
      }
      return start(NetState::Joining, now);
  }
  return NetAction::None;
}

NetAction Connection::failTrial(Trial why, uint32_t now) {
  trial_ = why;
  downSince_ = now;
  retryMs_ = firstRetryMs;
  // Time to read why, and to try again
  if (why == Trial::NotSaved || hotspotLeftMs(now) < joinedMs) {
    hotspotAt_ = now;
    hotspotFor_ = joinedMs;
  }
  // The old network again, unless it was down too and the hotspot needs the radio to stay put.
  if (saved_ && (hadHome_ || !hotspot())) return leaveFor(NetState::Joining, now);
  enter(saved_ ? NetState::Waiting : NetState::Idle, now);
  return NetAction::Leave;
}

bool Connection::problem(uint32_t now) const {
  if (!saved_ || hotspot() || busy()) return false;
  if (state_ == NetState::Connected) return weak_;
  return now - downSince_ >= problemAfterMs;
}

uint32_t Connection::hotspotLeftMs(uint32_t now) const {
  if (!hotspot() || !saved_) return 0;
  const uint32_t on = now - hotspotAt_;
  return on >= hotspotFor_ ? 0 : hotspotFor_ - on;
}

}  // namespace clover
