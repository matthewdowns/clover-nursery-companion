// VEML7700 light sensor: a reading every 2 s, choosing its own gain and integration time.
// Decides whether the room is dark or light, from readings taken while the flowers are nearly off.
#pragma once
#include "../core/StateStore.h"
#include "PartDriver.h"
#include "RoomLight.h"

namespace clover {

class Veml7700 : public PartDriver {
 public:
  static constexpr uint32_t everyMs = 2000;
  static constexpr uint8_t verifyEvery = 15;    // Re-read the config every 30 s, in case the part reset.
  static constexpr uint8_t flowersMaxPercent = 8;  // Readings only count below this share of the cap.

  explicit Veml7700(StateStore& store, const RoomLightConfig& room = RoomLightConfig())
      : store_(store), roomConfig_(room), room_(room) {}

  void turn(Bus& bus, uint32_t now) override;
  void setFlowerLevel(uint8_t percentOfCap) { flowers_ = percentOfCap; }
  void setRoomLux(float dark, float light) {
    roomConfig_.darkLux = dark;
    roomConfig_.lightLux = light;
    room_.setLux(dark, light);
  }
  uint8_t range() const { return range_; }
  Room room() const { return room_.room(); }

 private:
  enum class Step : uint8_t { Probe, Configure, Read, Verify };
  void problem(uint32_t now);
  void lost() override;

  StateStore& store_;
  RoomLightConfig roomConfig_;
  RoomLight room_;
  Step step_ = Step::Probe;
  uint8_t range_ = 0;
  uint8_t reads_ = 0;
  uint8_t flowers_ = 0;
};

}  // namespace clover
