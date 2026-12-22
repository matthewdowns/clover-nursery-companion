// A stand-in for lwIP's socket calls, under the names lwIP gives them, so no computer's socket
// header reaches the firmware. The numbers are lwIP's. sim/Http.cpp answers them.
#pragma once
#include <stddef.h>
#include <sys/types.h>

#define IPPROTO_TCP 6
#define TCP_NODELAY 0x01
#define MSG_PEEK 0x01
#define MSG_DONTWAIT 0x08
#define SHUT_RDWR 2

ssize_t lwip_send(int s, const void* data, size_t size, int flags);
int lwip_shutdown(int s, int how);
ssize_t lwip_recv(int s, void* mem, size_t len, int flags);
int lwip_setsockopt(int s, int level, int optname, const void* optval, unsigned optlen);
