// What every sensor driver shares: its part's state, and what happens after an error.
#pragma once
#include "../bus/Bus.h"
#include "../bus/PartHealth.h"

namespace clover {

class PartDriver : public BusClient {
 public:
  const PartHealth& health() const { return health_; }

 protected:
  static constexpr uint32_t retryMs = 1000;

  // After a failed transaction. Returns true when the part is now faulty: its readings are
  // marked missing and it is probed again in 30 s. Otherwise the caller retries soon.
  bool failed(uint32_t now) {
    health_.failure();
    if (health_.state() != PartState::Faulty) return false;
    lost();
    comeBack(now, PartHealth::reprobeMs);
    return true;
  }

  // Nothing answered the probe.
  void notThere(uint32_t now) {
    health_.missing();
    lost();
    comeBack(now, PartHealth::reprobeMs);
  }

  // Marks this part's readings missing.
  virtual void lost() = 0;

  PartHealth health_;
};

}  // namespace clover
