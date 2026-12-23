// Keeps phones on the setup hotspot out of the home network. The core's lwIP is built to pass packets on
// from one side to the other, and can't be told not to. So every packet from the hotspot is looked at
// first, and one that isn't for Clover goes no further.
#pragma once
#include <stddef.h>
#include <stdint.h>

struct netif;

namespace clover {

// Whether a frame from the hotspot is for Clover, at `own`, or for everyone there. Only IPv4 is ever
// passed on, so other kinds may come in.
bool staysHere(const uint8_t* frame, size_t size, const uint8_t (&own)[4]);

// Puts the guard on the hotspot's network interface. Each start of the hotspot sets the interface up
// afresh without it, so this is called on every pass while it's on.
void guardHotspot(netif* hotspot);

}  // namespace clover
