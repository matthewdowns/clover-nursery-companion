// SGP41 VOC and NOx sensor: 10 s of conditioning, then a reading every second, corrected for the
// room's temperature and humidity and turned into indexes by Sensirion's Gas Index Algorithm.
#pragma once
#include "../core/StateStore.h"
#include "../third_party/gas_index/sensirion_gas_index_algorithm.h"
#include "PartDriver.h"
#include "Stcc4.h"

namespace clover {

class Sgp41 : public PartDriver {
 public:
  static constexpr uint32_t everyMs = 1000;  // The algorithm expects one sample a second.

  Sgp41(StateStore& store, const Stcc4& climate);

  static constexpr uint32_t learnedAfter = 3UL * 60 * 60;  // Samples, one a second

  void turn(Bus& bus, uint32_t now) override;
  VocState state() const;
  // Only before the first sample, so nothing learned since is lost.
  bool restore(const VocState& state);

 private:
  enum class Step : uint8_t { AskSerial, ReadSerial, Condition, ReadCondition, Measure, ReadMeasure };
  void problem(uint32_t now);
  void lost() override;

  StateStore& store_;
  const Stcc4& climate_;
  GasIndexAlgorithmParams voc_;
  GasIndexAlgorithmParams nox_;
  Step step_ = Step::AskSerial;
  uint32_t samples_ = 0;
  bool restored_ = false;
  uint32_t conditionStart_ = 0;
  uint32_t cycleAt_ = 0;
  bool compensated_ = false;
};

}  // namespace clover
