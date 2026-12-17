// The latest value of every reading, each with when it was taken and how far to trust it.
// Readers take a snapshot copy under a short lock, so a reader on another task (the web layer,
// later) never sees a value half-written.
#pragma once
#include <stdint.h>
#include <mutex>
#include "../bus/PartHealth.h"
#include "../sensors/RoomLight.h"

namespace clover {

enum class Quality : uint8_t {
  Missing,  // No reading, or the part stopped answering.
  Warming,  // The part is still settling; the value may be off.
  Good,
  Reduced,  // Usable, but missing a correction. See the reading's notes.
};

inline const char* qualityName(Quality quality) {
  switch (quality) {
    case Quality::Missing: return "missing";
    case Quality::Warming: return "warming up";
    case Quality::Good: return "good";
    case Quality::Reduced: return "reduced accuracy";
  }
  return "unknown";
}

struct Reading {
  float value = 0;
  Quality quality = Quality::Missing;
  uint32_t at = 0;  // millis() when it was taken
};

struct ClockReading {
  bool read = false;   // The DS3231 has been read since boot.
  bool valid = false;  // False when its oscillator stopped: a dead coin cell or a power cut without one.
  uint32_t utc = 0;    // Its time when read, in seconds since 1970.
  uint32_t at = 0;     // millis() when read
};

// Order matches the status light's red blinks: 1 = pod, 2 = VOC, 3 = light, 4 = clock.
enum class SensorPart : uint8_t { Pod, Voc, Light, Clock };
constexpr uint8_t sensorPartCount = 4;

struct PartReport {
  PartState state = PartState::Absent;
  uint32_t errors = 0;
};

struct Readings {
  Reading co2;          // ppm
  Reading temperature;  // °C
  Reading humidity;     // %RH
  Reading vocIndex;     // 1–500; 100 is the room's usual air
  Reading noxIndex;     // 1–500; 1 is the room's usual air
  Reading lux;
  Room room = Room::Unknown;
  ClockReading clock;
  PartReport parts[sensorPartCount];
};

class StateStore {
 public:
  Readings snapshot() const {
    std::lock_guard<std::mutex> hold(lock_);
    return readings_;
  }

  template <typename Change>
  void update(Change change) {
    std::lock_guard<std::mutex> hold(lock_);
    change(readings_);
  }

 private:
  mutable std::mutex lock_;
  Readings readings_;
};

}  // namespace clover
