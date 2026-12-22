// Decides whether the room is dark or light from the lux readings, slowly, so a passing shadow
// or a phone screen changes nothing. Pure logic, so host tests can check it.
#pragma once
#include <stdint.h>

namespace clover {

enum class Room : uint8_t { Unknown, Dark, Light };

inline const char* roomName(Room room) {
  switch (room) {
    case Room::Unknown: return "not decided yet";
    case Room::Dark: return "dark";
    case Room::Light: return "light";
  }
  return "unknown";
}

struct RoomLightConfig {
  float darkLux = 5;    // Dark once every reading stays below this for holdMs.
  float lightLux = 15;  // Light once every reading stays above this for holdMs.
  uint32_t holdMs = 2UL * 60 * 1000;
};

class RoomLight {
 public:
  explicit RoomLight(const RoomLightConfig& config = RoomLightConfig()) : cfg_(config) {}

  void sample(float lux, uint32_t now) {
    const Room seen = lux < cfg_.darkLux ? Room::Dark : lux > cfg_.lightLux ? Room::Light : Room::Unknown;
    if (seen != candidate_) {
      candidate_ = seen;
      since_ = now;
    }
    if (candidate_ != Room::Unknown && candidate_ != room_ && now - since_ >= cfg_.holdMs) {
      room_ = candidate_;
      changedAt_ = now;
    }
  }
  // A reading that can't count, such as one taken while the flowers glow, breaks the run.
  void skip() { candidate_ = Room::Unknown; }
  // New limits. What was decided stands until readings say otherwise.
  void setLux(float dark, float light) {
    cfg_.darkLux = dark;
    cfg_.lightLux = light;
    skip();
  }

  Room room() const { return room_; }
  uint32_t changedAt() const { return changedAt_; }

 private:
  RoomLightConfig cfg_;
  Room room_ = Room::Unknown;
  Room candidate_ = Room::Unknown;
  uint32_t since_ = 0;
  uint32_t changedAt_ = 0;
};

}  // namespace clover
