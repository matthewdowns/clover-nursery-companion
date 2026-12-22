#include "WifiConsole.h"
#include <errno.h>
#include <fcntl.h>
#include <lwip/sockets.h>
#include <string.h>

namespace clover {

namespace {

constexpr uint16_t discardPort = 9;
constexpr uint8_t packetsPerTurn = 20;

void neverWait(int socket) { fcntl(socket, F_SETFL, fcntl(socket, F_GETFL, 0) | O_NONBLOCK); }

}  // namespace

bool WifiConsole::begin() {
  server_ = socket(AF_INET, SOCK_STREAM, 0);
  if (server_ < 0) return false;
  neverWait(server_);
  sockaddr_in here {};
  here.sin_family = AF_INET;
  here.sin_port = htons(port);
  here.sin_addr.s_addr = htonl(INADDR_ANY);
  return bind(server_, reinterpret_cast<sockaddr*>(&here), sizeof here) == 0 && listen(server_, 1) == 0;
}

bool WifiConsole::accepted(uint32_t now) {
  if (server_ < 0 || client_ >= 0 || gone_) return false;
  client_ = accept(server_, nullptr, nullptr);
  if (client_ < 0) return false;
  neverWait(client_);
  heardAt_ = now;
  return true;
}

int WifiConsole::read(uint32_t now) {
  while (client_ >= 0) {
    char c;
    const int got = recv(client_, &c, 1, 0);
    if (got < 0 && (errno == EAGAIN || errno == EWOULDBLOCK)) return -1;
    if (got <= 0) {
      close();
      return -1;
    }
    heardAt_ = now;
    if (c) return uint8_t(c);
    send("", 1);  // Answer the zero, so the computer knows Clover is still there.
  }
  return -1;
}

void WifiConsole::write(const char* text) { send(text, int(strlen(text))); }

void WifiConsole::send(const char* data, int length) {
  if (client_ < 0) return;
  // A full buffer only loses this text. The time limits never wait for Wi-Fi.
  if (::send(client_, data, length, MSG_DONTWAIT) < 0 && errno != EAGAIN && errno != EWOULDBLOCK && errno != ENOMEM) close();
}

void WifiConsole::close() {
  ::close(client_);
  client_ = -1;
  gone_ = true;
}

bool WifiConsole::gone(uint32_t now) {
  if (client_ >= 0 && now - heardAt_ >= silentMs) close();
  const bool was = gone_;
  gone_ = false;
  return was;
}

void Traffic::send(uint32_t routerAddress) {
  static const char packet[1400] = {};
  if (socket_ < 0) {
    socket_ = socket(AF_INET, SOCK_DGRAM, 0);
    if (socket_ < 0) return;
    neverWait(socket_);
  }
  sockaddr_in router {};
  router.sin_family = AF_INET;
  router.sin_port = htons(discardPort);
  router.sin_addr.s_addr = routerAddress;
  for (uint8_t n = 0; n < packetsPerTurn; ++n) {
    const int sent = sendto(socket_, packet, sizeof packet, MSG_DONTWAIT, reinterpret_cast<sockaddr*>(&router), sizeof router);
    if (sent < 0) return;  // The radio's buffers are full.
    bytes_ += uint32_t(sent);
  }
}

}  // namespace clover
