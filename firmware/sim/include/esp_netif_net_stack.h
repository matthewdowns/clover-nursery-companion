// A stand-in for ESP-IDF's way from its own network interface to lwIP's. Answered by sim/Network.cpp.
#pragma once

typedef struct esp_netif_obj esp_netif_t;
void* esp_netif_get_netif_impl(esp_netif_t* esp_netif);
