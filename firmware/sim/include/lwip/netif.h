// A stand-in for lwIP's network interface: only the way packets come in.
#pragma once
#include <lwip/pbuf.h>

struct netif;
typedef err_t (*netif_input_fn)(pbuf* p, netif* inp);
struct netif {
  netif_input_fn input;
};
