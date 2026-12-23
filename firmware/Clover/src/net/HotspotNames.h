// Name lookups on the setup hotspot. Every name is Clover, so a phone's sign-in check reaches the
// setup page. Only while the hotspot is on, and only at its own address.
#pragma once
#include <stddef.h>
#include <stdint.h>

namespace clover {

// The hotspot's address, as the core sets it, and its network: 192.168.4.0/24
constexpr uint8_t hotspotAddress[4] = {192, 168, 4, 1};
constexpr const char* hotspotAddressText = "192.168.4.1";
constexpr size_t dnsMax = 512;

// Whether a connection came in over the hotspot, from its own two ends. Both must be on the hotspot's
// network: a phone on home Wi-Fi can send to 192.168.4.1, but not from there. Nothing the phone says
// counts.
bool onHotspot(const uint8_t (&here)[4], const uint8_t (&there)[4]);

// The reply to one lookup, in place. Its size, or 0 for no reply. `room` is what `packet` can hold.
size_t answerLookup(uint8_t* packet, size_t size, size_t room);

class HotspotNames {
 public:
  static constexpr uint8_t mostAtOnce = 4;  // Lookups answered in one turn of the loop

  // Called on every pass. Never waits.
  void tick(bool hotspotOn, uint32_t now);

 private:
  static constexpr uint32_t againMs = 1000;
  int socket_ = -1;
  uint32_t triedAt_ = 0;
  bool tried_ = false;
};

}  // namespace clover
