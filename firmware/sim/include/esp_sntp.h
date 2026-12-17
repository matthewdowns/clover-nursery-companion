// A stand-in for ESP-IDF's SNTP client. The simulator's !ntp command delivers a sync to the
// registered callback, as the real client does from the network task once Wi-Fi is up.
#pragma once
#include <stdint.h>
#if defined(_WIN32) && !defined(__MINGW32__)
#include <winsock2.h>  // struct timeval, for LLVM on Windows with Microsoft's headers
#else
#include <sys/time.h>
#endif

typedef enum { ESP_SNTP_OPMODE_POLL, ESP_SNTP_OPMODE_LISTENONLY } esp_sntp_operatingmode_t;
typedef void (*sntp_sync_time_cb_t)(struct timeval* tv);

void sntp_set_time_sync_notification_cb(sntp_sync_time_cb_t callback);
void sntp_set_sync_interval(uint32_t interval_ms);
void esp_sntp_setoperatingmode(esp_sntp_operatingmode_t operating_mode);
void esp_sntp_setservername(uint8_t idx, const char* server);
void esp_sntp_init(void);
bool esp_sntp_enabled(void);
