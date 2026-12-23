// A stand-in for lwIP's socket calls, under the names lwIP gives them, so no computer's socket
// header reaches the firmware. The numbers are lwIP's. sim/Http.cpp answers them, and
// sim/Network.cpp the ones for UDP.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <sys/types.h>

#define AF_INET 2
#define AF_INET6 10
#define SOCK_DGRAM 2
#define IPPROTO_TCP 6
#define TCP_NODELAY 0x01
#define MSG_PEEK 0x01
#define MSG_DONTWAIT 0x08
#define SHUT_RDWR 2

ssize_t lwip_send(int s, const void* data, size_t size, int flags);
int lwip_shutdown(int s, int how);
ssize_t lwip_recv(int s, void* mem, size_t len, int flags);
int lwip_setsockopt(int s, int level, int optname, const void* optval, unsigned optlen);

typedef uint32_t socklen_t;
struct sockaddr {
  uint8_t sa_len;
  uint8_t sa_family;
  char sa_data[14];
};
struct in_addr {
  uint32_t s_addr;
};
struct sockaddr_in {
  uint8_t sin_len;
  uint8_t sin_family;
  uint16_t sin_port;
  in_addr sin_addr;
  char sin_zero[8];
};
struct in6_addr {
  union {
    uint32_t u32_addr[4];
    uint8_t u8_addr[16];
  } un;
};
struct sockaddr_in6 {
  uint8_t sin6_len;
  uint8_t sin6_family;
  uint16_t sin6_port;
  uint32_t sin6_flowinfo;
  in6_addr sin6_addr;
  uint32_t sin6_scope_id;
};
struct sockaddr_storage {
  uint8_t s2_len;
  uint8_t ss_family;
  char s2_data1[2];
  uint32_t s2_data2[3];
  uint32_t s2_data3[3];
};
#ifndef htons
#define htons(x) uint16_t(uint16_t(x) << 8 | uint16_t(x) >> 8)
#define ntohs(x) htons(x)
#endif

int lwip_getsockname(int s, sockaddr* name, socklen_t* namelen);
int lwip_getpeername(int s, sockaddr* name, socklen_t* namelen);
int lwip_socket(int domain, int type, int protocol);
int lwip_bind(int s, const sockaddr* name, socklen_t namelen);
int lwip_close(int s);
ssize_t lwip_recvfrom(int s, void* mem, size_t len, int flags, sockaddr* from, socklen_t* fromlen);
ssize_t lwip_sendto(int s, const void* data, size_t size, int flags, const sockaddr* to, socklen_t tolen);
