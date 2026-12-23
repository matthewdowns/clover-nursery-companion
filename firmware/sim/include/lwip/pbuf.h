// A stand-in for lwIP's packet, in one piece as the Wi-Fi driver hands it over. sim/Network.cpp has the
// call.
#pragma once
#include <stdint.h>

typedef int8_t err_t;
#define ERR_OK 0

struct pbuf {
  pbuf* next;
  void* payload;
  uint16_t tot_len;
  uint16_t len;
};
uint8_t pbuf_free(pbuf* p);
