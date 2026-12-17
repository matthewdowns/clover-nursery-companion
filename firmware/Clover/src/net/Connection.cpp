#include "Connection.h"

namespace clover {

const char* netStateName(NetState state) {
  switch (state) {
    case NetState::Idle: return "idle";
    case NetState::Joining: return "joining";
    case NetState::Connected: return "connected";
    case NetState::Waiting: return "waiting to try again";
    case NetState::Hotspot: return "setup hotspot";
  }
  return "unknown";
}

NetAction Connection::tick(const NetInputs& in, uint32_t now) {
  saved_ = in.saved;
  weak_ = in.linkUp && in.rssi < weakRssi;

  if (hotspotWanted_ && state_ != NetState::Hotspot) {
    hotspotWanted_ = false;
    enter(NetState::Hotspot, now);
    return NetAction::StartHotspot;
  }
  hotspotWanted_ = false;

  if (restart_) {
    restart_ = false;
    retryMs_ = firstRetryMs;
    failures_ = 0;
    downSince_ = now;
    if (state_ == NetState::Hotspot) {
      // Nothing saved any more: the hotspot stays up, with no time limit.
      if (!in.saved) return NetAction::None;
      enter(NetState::Idle, now);
      return NetAction::StopHotspot;
    }
    enter(NetState::Idle, now);
    return NetAction::Leave;
  }

  switch (state_) {
    case NetState::Idle:
      downSince_ = now;
      if (!in.saved) {
        enter(NetState::Hotspot, now);
        return NetAction::StartHotspot;
      }
      enter(NetState::Joining, now);
      return NetAction::Join;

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
      if (now - since_ < retryMs_) return NetAction::None;
      retryMs_ = retryMs_ * 2 > maxRetryMs ? maxRetryMs : retryMs_ * 2;
      if (!in.saved) {
        enter(NetState::Idle, now);
        return NetAction::None;
      }
      enter(NetState::Joining, now);
      return NetAction::Join;

    case NetState::Hotspot:
      if (in.saved && now - since_ >= hotspotMs) {
        enter(NetState::Idle, now);
        downSince_ = now;
        return NetAction::StopHotspot;
      }
      return NetAction::None;
  }
  return NetAction::None;
}

bool Connection::problem(uint32_t now) const {
  if (!saved_ || state_ == NetState::Hotspot) return false;
  if (state_ == NetState::Connected) return weak_;
  return now - downSince_ >= problemAfterMs;
}

uint32_t Connection::hotspotLeftMs(uint32_t now) const {
  if (state_ != NetState::Hotspot || !saved_) return 0;
  const uint32_t on = now - since_;
  return on >= hotspotMs ? 0 : hotspotMs - on;
}

}  // namespace clover
