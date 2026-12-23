// Which connection to close when every place is taken: the one that has been idle for longest. The server's own way
// would also close one whose request has just arrived, and that phone's page would go without the file it asked for.
// Pure logic, on the server's task.
#pragma once
#include <stddef.h>
#include <stdint.h>

namespace clover {

class Idle {
 public:
  static constexpr uint32_t askedMs = 500;    // After an answer. A page that's loading asks for the next file at once.
  static constexpr uint32_t silentMs = 2000;  // Of one that has asked for nothing. Browsers open some just in case.
  static constexpr uint8_t places = 12;       // More than the server has sockets

  void opened(int fd, uint32_t now) { keep(fd, now, false); }
  void answered(int fd, uint32_t now) { keep(fd, now, true); }

  // Of these, or -1 if any of them may still be in use.
  int longest(const int* fds, size_t count, uint32_t now) const {
    int found = -1;
    uint32_t most = 0;
    for (size_t i = 0; i < count; ++i) {
      const Place* its = nullptr;
      for (const Place& place : places_) {
        if (place.fd == fds[i]) its = &place;
      }
      if (!its) return fds[i];  // Idle for longer than any that has a place here
      const uint32_t idle = now - its->at;
      if (idle < (its->asked ? askedMs : silentMs) || idle < most) continue;
      found = its->fd;
      most = idle;
    }
    return found;
  }

 private:
  struct Place {
    int fd = -1;
    uint32_t at = 0;
    bool asked = false;
  };
  // In its own place, or in that of the one seen least recently. That one is closed: there are more places than sockets.
  void keep(int fd, uint32_t now, bool asked) {
    Place* its = &places_[0];
    for (Place& place : places_) {
      if (place.fd == fd) {
        its = &place;
        break;
      }
      if (its->fd >= 0 && (place.fd < 0 || int32_t(place.at - its->at) < 0)) its = &place;
    }
    *its = {fd, now, asked};
  }
  Place places_[places];
};

}  // namespace clover
