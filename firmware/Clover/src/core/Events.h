// One-off happenings passed between modules, such as a button hold.
// The main loop is the only producer and consumer, so the queue needs no lock.
#pragma once
#include <stdint.h>

namespace clover {

enum class Event : uint8_t { None, ShowStatus, HotspotRequested };

template <uint8_t Capacity>
class EventQueue {
 public:
  bool push(Event event) {
    if (count_ == Capacity) {
      ++dropped_;
      return false;
    }
    items_[(head_ + count_) % Capacity] = event;
    ++count_;
    return true;
  }

  Event pop() {
    if (!count_) return Event::None;
    Event event = items_[head_];
    head_ = (head_ + 1) % Capacity;
    --count_;
    return event;
  }

  uint8_t size() const { return count_; }
  uint32_t dropped() const { return dropped_; }

 private:
  Event items_[Capacity] {};
  uint8_t head_ = 0;
  uint8_t count_ = 0;
  uint32_t dropped_ = 0;
};

}  // namespace clover
