#include "HotspotGuard.h"
#include <lwip/netif.h>
#include <lwip/pbuf.h>
#include <string.h>
#include <atomic>
#include "HotspotRange.h"

namespace clover {

namespace {

std::atomic<netif_input_fn> onward {nullptr};  // Where lwIP takes packets in

// On the Wi-Fi task, for every packet from the hotspot
err_t guarded(pbuf* packet, netif* from) {
  if (staysHere(static_cast<const uint8_t*>(packet->payload), packet->len, hotspotAddress())) {
    return onward.load()(packet, from);
  }
  pbuf_free(packet);
  return ERR_OK;  // Dealt with: after an error the caller would free it again.
}

}  // namespace

bool staysHere(const uint8_t* frame, size_t size, const uint8_t (&own)[4]) {
  constexpr size_t kindAt = 12, toAt = 14 + 16;
  if (size < kindAt + 2) return false;
  const uint16_t kind = uint16_t(frame[kindAt] << 8 | frame[kindAt + 1]);
  if (kind == 0x8100) return false;  // A VLAN's tag, which could hide IPv4
  if (kind != 0x0800) return true;
  if (size < toAt + 4) return false;
  const uint8_t* to = frame + toAt;
  static const uint8_t everyone[4] = {255, 255, 255, 255};
  if (memcmp(to, own, 4) == 0 || memcmp(to, everyone, 4) == 0) return true;
  return (to[0] & 0xF0) == 224 || (memcmp(to, own, 3) == 0 && to[3] == 255);  // Multicast, or all of the hotspot
}

void guardHotspot(netif* hotspot) {
  if (!hotspot || !hotspot->input || hotspot->input == guarded) return;
  onward = hotspot->input;
  hotspot->input = guarded;
}

}  // namespace clover
