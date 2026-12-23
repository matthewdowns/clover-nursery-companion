#include "HotspotNames.h"
#include <lwip/sockets.h>
#include <string.h>

namespace clover {

bool onHotspot(const uint8_t (&here)[4], const uint8_t (&there)[4]) {
  return memcmp(here, hotspotAddress, 4) == 0 && memcmp(there, hotspotAddress, 3) == 0;
}

size_t answerLookup(uint8_t* packet, size_t size, size_t room) {
  constexpr size_t head = 12;
  if (size < head + 5 || size > dnsMax) return 0;
  // A standard query with one question. Never a reply, so two servers can't answer each other for ever.
  if ((packet[2] & 0xF8) || packet[4] || packet[5] != 1) return 0;
  size_t at = head;
  while (at < size && packet[at]) {
    if (packet[at] > 63) return 0;
    at += packet[at] + 1;
  }
  if (at - head > 254 || at + 5 > size) return 0;
  const uint8_t* question = packet + at + 1;
  const bool wantsAddress = question[0] == 0 && (question[1] == 1 || question[1] == 255) && question[2] == 0 && question[3] == 1;
  size = at + 5;  // Whatever else came with it, such as EDNS options, isn't sent back.
  packet[2] = uint8_t(0x84 | (packet[2] & 1));  // A reply, from the name's own server
  packet[3] = 0;
  memset(packet + 6, 0, 6);
  if (!wantsAddress) return size;  // The name is there, but not in IPv6.
  // Kept for no time at all, so no phone takes these home with it
  static const uint8_t answer[] = {0xC0, head, 0, 1, 0, 1, 0, 0, 0, 0, 0, 4};
  if (size + sizeof answer + 4 > room) return 0;
  packet[7] = 1;
  memcpy(packet + size, answer, sizeof answer);
  memcpy(packet + size + sizeof answer, hotspotAddress, 4);
  return size + sizeof answer + 4;
}

void HotspotNames::tick(bool hotspotOn, uint32_t now) {
  if (!hotspotOn) {
    if (socket_ >= 0) lwip_close(socket_);
    socket_ = -1;
    tried_ = false;
    return;
  }
  sockaddr_in at = {};
  if (socket_ < 0) {
    if (tried_ && now - triedAt_ < againMs) return;
    tried_ = true;
    triedAt_ = now;
    socket_ = lwip_socket(AF_INET, SOCK_DGRAM, 0);
    if (socket_ < 0) return;
    at.sin_family = AF_INET;
    at.sin_port = htons(53);
    memcpy(&at.sin_addr, hotspotAddress, 4);
    if (lwip_bind(socket_, reinterpret_cast<sockaddr*>(&at), sizeof at) != 0) {
      lwip_close(socket_);
      socket_ = -1;
      return;
    }
  }
  uint8_t packet[dnsMax + 16];
  for (uint8_t i = 0; i < mostAtOnce; ++i) {
    socklen_t length = sizeof at;
    const ssize_t got = lwip_recvfrom(socket_, packet, dnsMax, MSG_DONTWAIT, reinterpret_cast<sockaddr*>(&at), &length);
    if (got <= 0) return;
    const size_t reply = answerLookup(packet, size_t(got), sizeof packet);
    if (reply) lwip_sendto(socket_, packet, reply, MSG_DONTWAIT, reinterpret_cast<sockaddr*>(&at), length);
  }
}

}  // namespace clover
