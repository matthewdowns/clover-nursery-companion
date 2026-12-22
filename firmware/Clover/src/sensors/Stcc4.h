// STCC4 CO₂ sensor with its SHT41: continuous mode, read every 10 s.
#pragma once
#include "../core/StateStore.h"
#include "PartDriver.h"

namespace clover {

class Stcc4 : public PartDriver {
 public:
  static constexpr uint32_t readEveryMs = 10000;
  static constexpr uint32_t firstReadMs = 1500;    // Datasheet: start, wait 1 s, then read.
  static constexpr uint32_t climateFreshMs = 30000;

  explicit Stcc4(StateStore& store) : store_(store) {}

  void turn(Bus& bus, uint32_t now) override;
  // Added to the temperature shown, for the warmth of the board itself. Relative humidity follows it.
  void setOffset(float celsius) { offset_ = celsius; }
  // The latest temperature and humidity at the sensor, if fresh. The SGP41 corrects its readings
  // with them.
  bool climate(uint32_t now, float& celsius, float& humidity) const;

 private:
  enum class Step : uint8_t { Stop, AskId, ReadId, Start, Ask, Read };
  void problem(uint32_t now);
  void lost() override;

  StateStore& store_;
  Step step_ = Step::Stop;
  bool retried_ = false;
  uint32_t startedAt_ = 0;
  bool climateOk_ = false;
  float offset_ = 0;
  float celsius_ = 0;
  float humidity_ = 0;
  uint32_t climateAt_ = 0;
};

}  // namespace clover
