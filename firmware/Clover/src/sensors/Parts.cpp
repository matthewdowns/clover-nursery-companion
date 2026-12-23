#include "Parts.h"
#include <math.h>
#include "../core/Calendar.h"
namespace clover {

namespace stcc4 {

float temperature(uint16_t raw) { return -45.0f + 175.0f * float(raw) / 65535.0f; }
float humidity(uint16_t raw) { return -6.0f + 125.0f * float(raw) / 65535.0f; }

float humidityAt(float humidity, float celsius, float otherCelsius) {
  // Magnus: the most water vapour that air can hold, over water, to a constant factor.
  auto most = [](float t) { return expf(17.62f * t / (243.12f + t)); };
  const float moved = humidity * most(celsius) / most(otherCelsius);
  return moved > 100 ? 100 : moved;
}

Measurement decode(const uint16_t words[4]) {
  Measurement m {};
  m.co2 = int16_t(words[0]);
  if (m.co2 < 0) m.co2 = 0;
  m.temperature = temperature(words[1]);
  m.humidity = humidity(words[2]);
  m.status = words[3];
  // The SHT41 sits on the STCC4's own bus. Values no nursery could have mean it isn't answering.
  m.climateValid = m.temperature > -10 && m.temperature < 60 && m.humidity > -2 && m.humidity < 102;
  if (m.humidity < 0) m.humidity = 0;
  if (m.humidity > 100) m.humidity = 100;
  return m;
}

uint16_t pressureAt(int32_t metres) {
  return metres ? uint16_t(lroundf(101325 * powf(1 - 2.25577e-5f * float(metres), 5.25588f) / 2)) : usualPressure;
}

}  // namespace stcc4

namespace sgp41 {

static uint16_t ticks(float value, float offset, float span) {
  const float t = (value + offset) * 65535.0f / span + 0.5f;
  if (t <= 0) return 0;
  if (t >= 65535) return 65535;
  return uint16_t(t);
}

uint16_t humidityTicks(float humidity) { return ticks(humidity, 0, 100); }
uint16_t temperatureTicks(float celsius) { return ticks(celsius, 45, 175); }

}  // namespace sgp41

namespace veml7700 {

namespace {

struct Range {
  uint8_t gainBits;     // ALS_GAIN, bits 12:11
  uint8_t timeBits;     // ALS_IT, bits 9:6
  uint8_t gainEighths;  // Gain × 8: 1/8 → 1, 1/4 → 2, ×1 → 8, ×2 → 16
  uint16_t ms;
  const char* name;
};

constexpr Range ranges[rangeCount] = {
    {0b10, 0b1100, 1, 25, "gain 1/8, 25 ms"},   {0b10, 0b1000, 1, 50, "gain 1/8, 50 ms"},
    {0b10, 0b0000, 1, 100, "gain 1/8, 100 ms"}, {0b11, 0b0000, 2, 100, "gain 1/4, 100 ms"},
    {0b00, 0b0000, 8, 100, "gain 1, 100 ms"},   {0b01, 0b0000, 16, 100, "gain 2, 100 ms"},
    {0b01, 0b0001, 16, 200, "gain 2, 200 ms"},  {0b01, 0b0010, 16, 400, "gain 2, 400 ms"},
    {0b01, 0b0011, 16, 800, "gain 2, 800 ms"},
};

// Lux per count at gain 2 and 800 ms, from datasheet rev. 1.8. Older revisions said 0.0036.
constexpr float finestLuxPerCount = 0.0042f;

const Range& at(uint8_t range) { return ranges[range < rangeCount ? range : rangeCount - 1]; }

}  // namespace

uint16_t config(uint8_t range) { return uint16_t(at(range).gainBits << 11 | at(range).timeBits << 6); }
uint16_t integrationMs(uint8_t range) { return at(range).ms; }
const char* rangeName(uint8_t range) { return at(range).name; }

float lux(uint16_t counts, uint8_t range) {
  const Range& r = at(range);
  const float perCount = finestLuxPerCount * (16.0f / float(r.gainEighths)) * (800.0f / float(r.ms));
  float value = perCount * float(counts);
  // Vishay's correction for the low gains, where the response bends above about 1000 lx.
  if (r.gainEighths <= 2 && value > 1000) {
    value = (((6.0135e-13f * value - 9.3924e-9f) * value + 8.1488e-5f) * value + 1.0023f) * value;
  }
  return value;
}

uint8_t nextRange(uint16_t counts, uint8_t range) {
  if (counts > tooHigh && range > 0) return range - 1;
  if (counts < tooLow && range + 1 < rangeCount) return range + 1;
  return range;
}

}  // namespace veml7700

namespace ds3231 {

static bool bcd(uint8_t value, uint8_t low, uint8_t high, uint8_t& out) {
  if ((value & 0x0F) > 9 || (value >> 4) > 9) return false;
  out = uint8_t((value >> 4) * 10 + (value & 0x0F));
  return out >= low && out <= high;
}

bool decode(const uint8_t regs[7], uint32_t& utc) {
  CivilTime c {};
  uint8_t year;
  if (!bcd(regs[0] & 0x7F, 0, 59, c.second) || !bcd(regs[1] & 0x7F, 0, 59, c.minute)) return false;
  if (regs[2] & 0x40) {  // 12-hour mode
    uint8_t h12;
    if (!bcd(regs[2] & 0x1F, 1, 12, h12)) return false;
    c.hour = uint8_t(h12 % 12 + ((regs[2] & 0x20) ? 12 : 0));
  } else if (!bcd(regs[2] & 0x3F, 0, 23, c.hour)) {
    return false;
  }
  if (!bcd(regs[4] & 0x3F, 1, 31, c.day) || !bcd(regs[5] & 0x1F, 1, 12, c.month) || !bcd(regs[6], 0, 99, year)) {
    return false;
  }
  c.year = uint16_t(2000 + year + ((regs[5] & 0x80) ? 100 : 0));
  if (c.year > 2105) return false;
  utc = utcFromCivil(c);
  return true;
}

void encode(uint32_t utc, uint8_t regs[7]) {
  const CivilTime c = civilFromUtc(utc);
  auto bcd = [](unsigned v) { return uint8_t((v / 10) << 4 | v % 10); };
  regs[0] = bcd(c.second);
  regs[1] = bcd(c.minute);
  regs[2] = bcd(c.hour);
  regs[3] = uint8_t((utc / 86400 + 4) % 7 + 1);  // 1970-01-01 was a Thursday: day 5.
  regs[4] = bcd(c.day);
  regs[5] = uint8_t(bcd(c.month) | (c.year >= 2100 ? 0x80 : 0));
  regs[6] = bcd(c.year % 100);
}

}  // namespace ds3231

}  // namespace clover
