// How long the server listens to one request. It handles one at a time, and a sender that gives a byte
// every few seconds would otherwise hold it for as long as it liked. Pure logic, on the server's task.
#pragma once
#include <stddef.h>
#include <stdint.h>

namespace clover {

class Patience {
 public:
  static constexpr uint32_t firstMs = 10000;
  static constexpr uint32_t bytesPerMs = 8;      // More time as more arrives, so an update can take minutes
  static constexpr uint32_t newAfterMs = 1000;   // A read this long after the last one is a new request's.
  static constexpr uint8_t places = 12;          // More than the server has sockets

  // Before reading from a socket. False once its request has taken too long.
  bool mayRead(int fd, uint32_t now) {
    Place& place = of(fd);
    if (!place.reading || now - place.readAt >= newAfterMs) {
      place.reading = true;
      place.startedAt = place.readAt = now;
      place.bytes = 0;
    }
    return now - place.startedAt < firstMs + place.bytes / bytesPerMs;
  }
  // After each read, however it went.
  void read(int fd, size_t bytes, uint32_t now) {
    Place& place = of(fd);
    place.bytes += uint32_t(bytes);
    place.readAt = now;
  }
  // The next read is the next request's.
  void answered(int fd) { of(fd).reading = false; }

 private:
  struct Place {
    int fd = -1;
    bool reading = false;
    uint32_t startedAt = 0;
    uint32_t readAt = 0;
    uint32_t bytes = 0;
  };
  // Its place, or the one that has gone unread for longest.
  Place& of(int fd) {
    Place* oldest = &places_[0];
    for (Place& place : places_) {
      if (place.fd == fd) return place;
      if (int32_t(place.readAt - oldest->readAt) < 0) oldest = &place;
    }
    for (Place& place : places_) {
      if (place.fd < 0) oldest = &place;
    }
    *oldest = Place();
    oldest->fd = fd;
    return *oldest;
  }
  Place places_[places];
};

}  // namespace clover
