// The setup hotspot's own address and network. It keeps clear of the home network's addresses: with both
// the same, a reply could leave by the wrong side, and a phone at home could pass for one on the hotspot.
#pragma once
#include <stddef.h>
#include <stdint.h>

namespace clover {

// The one to use, and the one for homes that use the first themselves. The hotspot has the address and
// the /24 around it. Few routers use either. The card, the setup page and the guides give the first.
constexpr uint8_t hotspotRanges[2][4] = {{192, 168, 71, 1}, {10, 71, 71, 1}};

// Clover's address on home Wi-Fi, all zero without one, and how much of it names the network
struct HomeNetwork {
  uint8_t address[4];
  uint8_t mask[4];
};

// Whether the home network and this range share any address
bool overlaps(const uint8_t (&range)[4], const HomeNetwork& home);
// Which range to use from here on: the one in use, unless home overlaps it and not the other.
uint8_t rangeFor(uint8_t inUse, const HomeNetwork& home);

// Whether a connection came in over the hotspot, from its own two ends. Both must be on the hotspot's
// network: a phone on home Wi-Fi can send to the hotspot's address, but not from there. Nothing the
// phone says counts. While home overlaps the hotspot, nobody can tell, so the answer is no.
bool onHotspot(const uint8_t (&here)[4], const uint8_t (&there)[4], const HomeNetwork& home);

// The range in use. The main loop sets it, and any task may ask.
uint8_t hotspotRange();
void useHotspotRange(uint8_t range);
inline const uint8_t (&hotspotAddress())[4] { return hotspotRanges[hotspotRange()]; }
void hotspotAddressText(char (&out)[16]);

}  // namespace clover
