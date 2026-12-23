#include "HotspotRange.h"
#include <atomic>
#include <stdio.h>
#include <string.h>

namespace clover {

namespace {
std::atomic<uint8_t> inUse {0};
}

bool overlaps(const uint8_t (&range)[4], const HomeNetwork& home) {
  static const uint8_t none[4] = {};
  if (memcmp(home.address, none, 4) == 0) return false;
  // Two networks overlap when they agree as far as the wider one goes. The hotspot's is three bytes.
  for (int i = 0; i < 3; ++i) {
    if ((range[i] ^ home.address[i]) & home.mask[i]) return false;
  }
  return true;
}

uint8_t rangeFor(uint8_t range, const HomeNetwork& home) {
  const uint8_t other = range ? 0 : 1;
  return overlaps(hotspotRanges[range], home) && !overlaps(hotspotRanges[other], home) ? other : range;
}

bool onHotspot(const uint8_t (&here)[4], const uint8_t (&there)[4], const HomeNetwork& home) {
  const uint8_t (&own)[4] = hotspotAddress();
  return memcmp(here, own, 4) == 0 && memcmp(there, own, 3) == 0 && !overlaps(own, home);
}

uint8_t hotspotRange() { return inUse; }
void useHotspotRange(uint8_t range) { inUse = range; }

void hotspotAddressText(char (&out)[16]) {
  const uint8_t (&own)[4] = hotspotAddress();
  snprintf(out, sizeof out, "%u.%u.%u.%u", own[0], own[1], own[2], own[3]);
}

}  // namespace clover
