// Host tests for the sensor bus logic that has no hardware in it: Sensirion CRCs and framing,
// each part's conversions, part states, the light sensor's ranging, and dark/light decisions.
// c++ -std=c++17 -Ifirmware/Clover/src tests/v2/sensors.cpp firmware/Clover/src/bus/Sensirion.cpp
//     firmware/Clover/src/sensors/Parts.cpp firmware/Clover/src/core/Calendar.cpp -o v2-sensors-test
#include <assert.h>
#include <initializer_list>
#include <math.h>
#include <stdio.h>
#include <string.h>
#include "bus/PartHealth.h"
#include "bus/Sensirion.h"
#include "core/Calendar.h"
#include "sensors/Parts.h"
#include "sensors/RoomLight.h"

using namespace clover;

static bool near(float a, float b, float within) { return fabsf(a - b) <= within; }

static void sensirionTests() {
  const uint8_t beef[2] = {0xBE, 0xEF};
  assert(sensirion::crc8(beef, 2) == 0x92);

  // The STCC4 datasheet's examples: set_rht_compensation for 25 °C and 50 %RH, and 101 300 Pa.
  uint8_t out[14];
  const uint16_t rht[2] = {0x6666, 0x72B0};
  const uint8_t rhtFrame[] = {0xE0, 0x00, 0x66, 0x66, 0x93, 0x72, 0xB0, 0xDC};
  assert(sensirion::frame(0xE000, rht, 2, out) == sizeof rhtFrame && memcmp(out, rhtFrame, sizeof rhtFrame) == 0);
  const uint16_t pressure = 50650;
  const uint8_t pressureFrame[] = {0xE0, 0x16, 0xC5, 0xDA, 0x83};
  assert(sensirion::frame(0xE016, &pressure, 1, out) == 5 && memcmp(out, pressureFrame, 5) == 0);
  assert(sensirion::frame(0x3F86, nullptr, 0, out) == 2 && out[0] == 0x3F && out[1] == 0x86);

  // Reading words back, and refusing a word whose CRC is wrong.
  uint16_t words[2] = {};
  assert(sensirion::words(rhtFrame + 2, 2, words) && words[0] == 0x6666 && words[1] == 0x72B0);
  uint8_t bad[6];
  memcpy(bad, rhtFrame + 2, 6);
  bad[4] ^= 0x01;
  assert(!sensirion::words(bad, 2, words));
}

static void stcc4Tests() {
  assert(near(stcc4::temperature(26214), 25.0f, 0.01f));
  assert(near(stcc4::humidity(29360), 50.0f, 0.01f));

  const uint16_t good[4] = {812, 26214, 29360, 0};
  const stcc4::Measurement m = stcc4::decode(good);
  assert(m.co2 == 812 && m.climateValid && near(m.temperature, 25, 0.01f) && near(m.humidity, 50, 0.01f));

  // No sensible temperature from the SHT41: the climate isn't trusted. A negative CO₂ reads as 0.
  const uint16_t odd[4] = {0xFFFF, 0xFFFF, 0xFFFF, 0};
  const stcc4::Measurement o = stcc4::decode(odd);
  assert(!o.climateValid && o.co2 == 0 && o.humidity == 100);

  // The standard atmosphere's own table, in the STCC4's steps of 2 Pa
  const float atmosphere[][2] = {{-400, 106223}, {1500, 84556}, {2000, 79495}, {3000, 70109}, {5000, 54020}};
  for (const auto& [metres, pascals] : atmosphere) assert(near(stcc4::pressureAt(int32_t(metres)) * 2, pascals, 2));
  assert(stcc4::pressureAt(0) == 50650);  // Nothing set: what it has when its power comes on, as in the datasheet
}

static void sgp41Tests() {
  // Sensirion's defaults: 0x8000 for 50 %RH and 0x6666 for 25 °C.
  assert(sgp41::humidityTicks(50) == 0x8000);
  assert(sgp41::temperatureTicks(25) == 0x6666);
  assert(sgp41::humidityTicks(-5) == 0 && sgp41::humidityTicks(150) == 65535);
  assert(sgp41::temperatureTicks(-50) == 0 && sgp41::temperatureTicks(200) == 65535);
}

static void veml7700Tests() {
  using namespace veml7700;
  assert(config(startRange) == 0x1000);   // Gain 1/8, 100 ms, powered on
  assert(config(0) == 0x1300);            // Gain 1/8, 25 ms
  assert(config(rangeCount - 1) == 0x08C0);  // Gain 2, 800 ms
  assert(integrationMs(0) == 25 && integrationMs(rangeCount - 1) == 800);

  assert(near(lux(1000, rangeCount - 1), 4.2f, 0.001f));
  assert(near(lux(100, startRange), 53.76f, 0.01f));
  assert(lux(10000, startRange) > 5376.0f * 1.05f);  // Bright light is corrected upwards.

  assert(nextRange(50000, startRange) == startRange - 1);
  assert(nextRange(50, startRange) == startRange + 1);
  assert(nextRange(5000, startRange) == startRange);
  assert(nextRange(50, rangeCount - 1) == rangeCount - 1);
  assert(nextRange(65535, 0) == 0);

  // From the starting range, the steps settle on usable counts and give back the light level.
  // Above 1000 lx the correction applies, so only the counts are checked there.
  for (float room : {0.5f, 5.0f, 300.0f, 900.0f, 20000.0f}) {
    uint8_t range = startRange;
    uint16_t counts = 0;
    for (int step = 0; step < rangeCount; ++step) {
      const float c = room / lux(1, range);
      counts = c > 65535 ? 65535 : uint16_t(c);
      const uint8_t next = nextRange(counts, range);
      if (next == range) break;
      range = next;
    }
    assert(counts >= tooLow && counts <= tooHigh);
    if (room < 1000) assert(near(lux(counts, range), room, room * 0.02f + 0.01f));
  }
}

static void ds3231Tests() {
  uint32_t utc = 0;
  const uint8_t evening[7] = {0x26, 0x27, 0x18, 0x05, 0x17, 0x12, 0x26};  // 2026-12-17 18:27:26
  assert(ds3231::decode(evening, utc) && utc == 1797532046);

  uint8_t twelveHour[7];
  memcpy(twelveHour, evening, 7);
  twelveHour[2] = 0x40 | 0x20 | 0x06;  // 6 PM
  assert(ds3231::decode(twelveHour, utc) && utc == 1797532046);
  twelveHour[2] = 0x40 | 0x12;  // 12 AM
  assert(ds3231::decode(twelveHour, utc) && utc == 1797532046 - 18 * 3600);

  const uint8_t century[7] = {0x00, 0x00, 0x00, 0x01, 0x01, 0x81, 0x00};  // 2100-01-01
  assert(ds3231::decode(century, utc) && utc == 4102444800u);

  // Encoding and decoding agree, including the century bit.
  for (uint32_t t : {1797532046u, 4102444800u, 946684800u, 1767268800u}) {
    uint8_t regs[7];
    ds3231::encode(t, regs);
    assert(ds3231::decode(regs, utc) && utc == t);
  }
  uint8_t encoded[7];
  ds3231::encode(1797532046, encoded);
  assert(memcmp(encoded, evening, 7) == 0);

  uint8_t broken[7];
  memcpy(broken, evening, 7);
  broken[5] = 0x13;  // Month 13
  assert(!ds3231::decode(broken, utc));
  memcpy(broken, evening, 7);
  broken[0] = 0x5A;  // Not BCD
  assert(!ds3231::decode(broken, utc));
}

static void calendarTests() {
  assert(utcFromCivil({1970, 1, 1, 0, 0, 0}) == 0);
  assert(utcFromCivil({2000, 1, 1, 0, 0, 0}) == 946684800);
  assert(utcFromCivil({2024, 2, 29, 12, 0, 0}) == 1709208000);
  assert(utcFromCivil({2105, 12, 31, 23, 59, 59}) == 4291747199u);
  const CivilTime leap = civilFromUtc(1709208000);
  assert(leap.year == 2024 && leap.month == 2 && leap.day == 29 && leap.hour == 12);
  for (uint32_t t = 0; t < 4291747199u - 999983; t += 999983) assert(utcFromCivil(civilFromUtc(t)) == t);
}

static void partHealthTests() {
  PartHealth part;
  assert(part.state() == PartState::Absent);
  part.missing();
  assert(part.state() == PartState::Absent);  // Never seen: missing is normal.

  part.found();
  assert(part.state() == PartState::Starting);
  part.ready();
  assert(part.state() == PartState::Ok);

  // Two errors and a success: still ok. Three in a row: faulty, reported once.
  assert(!part.failure() && !part.failure());
  part.success();
  assert(!part.failure() && !part.failure() && part.state() == PartState::Ok);
  assert(part.failure() && part.state() == PartState::Faulty);
  assert(!part.failure());
  assert(part.errors() == 6);

  // Seen before, so a probe nobody answers leaves it faulty, not absent.
  part.missing();
  assert(part.state() == PartState::Faulty);
  part.found();
  part.ready();
  part.success();
  assert(part.state() == PartState::Ok && part.errorsInRow() == 0);

  // Answering probes doesn't clear the run of errors: a part that identifies itself but never
  // gives a reading still goes faulty on its third error.
  PartHealth stubborn;
  stubborn.found();
  assert(!stubborn.failure());
  stubborn.found();
  assert(!stubborn.failure());
  stubborn.found();
  assert(stubborn.failure() && stubborn.state() == PartState::Faulty);
}

static void roomLightTests() {
  RoomLight room;
  uint32_t now = 0;
  auto feed = [&](float lux, uint32_t forMs) {
    for (uint32_t end = now + forMs; now < end; now += 2000) room.sample(lux, now);
  };

  feed(3, 118000);
  assert(room.room() == Room::Unknown);
  feed(3, 4000);
  assert(room.room() == Room::Dark);

  // Between the thresholds nothing changes; a brief bright spell doesn't either.
  feed(10, 600000);
  assert(room.room() == Room::Dark);
  feed(200, 60000);
  feed(3, 2000);
  feed(200, 60000);
  assert(room.room() == Room::Dark);
  feed(200, 122000);
  assert(room.room() == Room::Light);

  // A reading taken while the flowers glow breaks the run.
  feed(2, 100000);
  room.skip();
  feed(2, 60000);
  assert(room.room() == Room::Light);
  feed(2, 62000);
  assert(room.room() == Room::Dark);
}

int main() {
  sensirionTests();
  stcc4Tests();
  sgp41Tests();
  veml7700Tests();
  ds3231Tests();
  calendarTests();
  partHealthTests();
  roomLightTests();
  puts("v2 sensor tests passed");
}
