// The one lock between the main loop and flash. Erasing a flash block stops all code for its whole
// length, which must not land inside a sensor transaction or an LED frame.
//
// The main loop holds it for each of its passes. Any other task holds it for each burst of flash
// writes, up to 4 KB, and lets go between bursts. Locks are taken in this order: the record log or
// the room history, then the files, then this.
#pragma once
#include <mutex>

namespace clover {

inline std::mutex& flashGate() {
  static std::mutex gate;
  return gate;
}

}  // namespace clover
