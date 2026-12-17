#include "Ntp.h"
#include <Arduino.h>
#include <esp_sntp.h>
#include <atomic>

namespace clover {

namespace {

std::atomic<uint32_t> syncedUtc {0};
std::atomic<uint32_t> syncedAt {0};
std::atomic<bool> waiting {false};

void onSync(struct timeval* tv) {
  // tv is the time now. Anchor the whole second it began at.
  syncedUtc.store(uint32_t(tv->tv_sec), std::memory_order_relaxed);
  syncedAt.store(millis() - uint32_t(tv->tv_usec / 1000), std::memory_order_relaxed);
  waiting.store(true, std::memory_order_release);
}

}  // namespace

void Ntp::begin() { sntp_set_time_sync_notification_cb(onSync); }

void Ntp::start() {
  if (esp_sntp_enabled()) return;
  esp_sntp_setoperatingmode(ESP_SNTP_OPMODE_POLL);
  esp_sntp_setservername(0, server);
  sntp_set_sync_interval(everyMs);
  esp_sntp_init();
}

bool Ntp::take(uint32_t& utc, uint32_t& at) {
  if (!waiting.exchange(false, std::memory_order_acquire)) return false;
  utc = syncedUtc.load(std::memory_order_relaxed);
  at = syncedAt.load(std::memory_order_relaxed);
  return true;
}

}  // namespace clover
