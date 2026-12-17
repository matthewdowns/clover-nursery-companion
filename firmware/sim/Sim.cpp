// Arduino and ESP-IDF calls, answered by the simulated board.
#include <Arduino.h>
#include <chrono>
#include <esp_sntp.h>
#include "Sim.h"

namespace sim {
World& world() {
  static World w;
  return w;
}
}  // namespace sim

using sim::world;

HardwareSerial Serial;
EspClass ESP;

void HardwareSerial::flush() { fflush(stdout); }

int HardwareSerial::available() { return int(world().input.size()); }

int HardwareSerial::read() {
  std::string& in = world().input;
  if (in.empty()) return -1;
  const int c = static_cast<unsigned char>(in.front());
  in.erase(0, 1);
  return c;
}

size_t HardwareSerial::write(uint8_t c) {
  fputc(c, stdout);
  world().said.push_back(char(c));
  return 1;
}

uint32_t millis() { return world().nowMs; }

// Real time, so the health report shows how long a pass of the loop really takes.
uint32_t micros() {
  using namespace std::chrono;
  return uint32_t(duration_cast<microseconds>(steady_clock::now().time_since_epoch()).count());
}

void pinMode(uint8_t pin, uint8_t mode) {
  if (pin < 64) world().mode[pin] = mode;
}

void delayMicroseconds(uint32_t) {}

void digitalWrite(uint8_t pin, uint8_t level) {
  if (pin >= 64) return;
  // With Wire released, the firmware clocks SCL by hand to free a part holding SDA low.
  if (pin == D5 && !world().wireStarted && level == HIGH && world().level[pin] == LOW) sim::sclRose();
  world().level[pin] = level;
}

int digitalRead(uint8_t pin) {
  // The service button pulls D1 to ground; the internal pull-up holds it high otherwise.
  if (pin == D1) return world().buttonDown ? LOW : HIGH;
  // SDA: low while a part holds it, or while the firmware drives it low.
  if (pin == D4) {
    if (world().jam != 0) return LOW;
    return world().mode[pin] == OUTPUT_OPEN_DRAIN ? world().level[pin] : HIGH;
  }
  return pin < 64 ? world().level[pin] : LOW;
}

void analogReadResolution(uint8_t) {}

uint32_t analogReadMilliVolts(uint8_t pin) {
  // The 100 kΩ / 47 kΩ divider from the switched 5 V supply.
  if (pin == D0) return uint32_t(world().supplyVolts * 1000.0 * 47.0 / 147.0 + 0.5);
  return 0;
}

bool ledcAttach(uint8_t pin, uint32_t, uint8_t) {
  if (pin >= 64) return false;
  world().attached[pin] = true;
  return true;
}

bool ledcWrite(uint8_t pin, uint32_t duty) {
  if (pin >= 64 || !world().attached[pin]) return false;
  world().duty[pin] = duty;
  return true;
}

void enableLoopWDT() { world().watchdog = true; }

uint32_t EspClass::getFreeHeap() { return 300u * 1024; }
uint32_t EspClass::getFreePsram() { return 8u * 1024 * 1024; }
void EspClass::restart() { sim::restart("restart"); }

esp_reset_reason_t esp_reset_reason() { return world().reason; }

namespace {
sntp_sync_time_cb_t sntpCallback = nullptr;
}

void sntp_set_time_sync_notification_cb(sntp_sync_time_cb_t callback) { sntpCallback = callback; }
void sntp_set_sync_interval(uint32_t) {}
void esp_sntp_setoperatingmode(esp_sntp_operatingmode_t) {}
void esp_sntp_setservername(uint8_t, const char*) {}
void esp_sntp_init() { world().sntpStarted = true; }
bool esp_sntp_enabled() { return world().sntpStarted; }

namespace sim {
bool deliverNtp(double utc) {
  if (!sntpCallback || !world().sntpStarted) return false;
  struct timeval tv;
  tv.tv_sec = decltype(tv.tv_sec)(utc);
  tv.tv_usec = decltype(tv.tv_usec)((utc - double(tv.tv_sec)) * 1e6);
  sntpCallback(&tv);
  return true;
}
}  // namespace sim
