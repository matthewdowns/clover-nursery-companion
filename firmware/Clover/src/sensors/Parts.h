// Commands, registers and conversions for the four sensor parts, from their datasheets.
// Pure logic, so host tests can check it. The drivers that use these are in this folder.
#pragma once
#include <stdint.h>

namespace clover {

// Sensirion STCC4 CO₂ sensor, with an SHT41 on its own controller bus (datasheet v1, June 2025).
namespace stcc4 {
constexpr uint8_t address = 0x64;
constexpr uint16_t startContinuous = 0x218B;  // 1 s sampling; not accepted while measuring
constexpr uint16_t stopContinuous = 0x3F86;   // 1200 ms, no ACK meanwhile
constexpr uint16_t readMeasurement = 0xEC05;  // 1 ms; NACK when no new data
constexpr uint16_t getProductId = 0x365B;     // 1 ms; not accepted while measuring
constexpr uint16_t setPressure = 0xE016;      // 1 ms, also while measuring. One word: the air pressure in 2 Pa
constexpr uint32_t productId = 0x0901018A;
constexpr uint16_t usualPressure = 101300 / 2;  // What it assumes when its power comes on
constexpr uint32_t stopMs = 1200;
constexpr uint32_t bypassMs = 20000;  // The first 20 s of continuous mode report a fixed 390 ppm.
constexpr uint32_t noDataRetryMs = 150;  // Datasheet: if no data yet, wait 150 ms and read again.

struct Measurement {
  int16_t co2;
  float temperature;  // °C, from the SHT41
  float humidity;     // %RH, from the SHT41
  uint16_t status;
  bool climateValid;  // False when temperature or humidity is outside what a room can be.
};

float temperature(uint16_t raw);
float humidity(uint16_t raw);
// The relative humidity of the same air at another temperature.
float humidityAt(float humidity, float celsius, float otherCelsius);
// words: CO₂, temperature, humidity, status.
Measurement decode(const uint16_t words[4]);
// The word for setPressure at this many metres above the sea, by the standard atmosphere.
// 0 is a family that set nothing, so it's what the STCC4 assumes by itself.
uint16_t pressureAt(int32_t metres);
}  // namespace stcc4

// Sensirion SGP41 VOC and NOx sensor.
namespace sgp41 {
constexpr uint8_t address = 0x59;
constexpr uint16_t executeConditioning = 0x2612;  // args RH, T; returns SRAW_VOC after 50 ms
constexpr uint16_t measureRawSignals = 0x2619;    // args RH, T; returns SRAW_VOC, SRAW_NOX after 50 ms
constexpr uint16_t getSerialNumber = 0x3682;      // 3 words after 1 ms
constexpr uint32_t commandMs = 50;
constexpr uint32_t conditioningMs = 10000;  // Never longer: it can damage the sensing material.
constexpr float defaultTemperature = 25;
constexpr float defaultHumidity = 50;

uint16_t humidityTicks(float humidity);
uint16_t temperatureTicks(float celsius);
}  // namespace sgp41

// Vishay VEML7700 ambient light sensor (datasheet rev. 1.8, Nov 2024). Registers are 16-bit, LSB first.
namespace veml7700 {
constexpr uint8_t address = 0x10;
constexpr uint8_t regConfig = 0x00;
constexpr uint8_t regAls = 0x04;
constexpr uint8_t regId = 0x07;
constexpr uint16_t id = 0xC481;  // Low byte 0x81 is the part; high byte 0xC4 is the 0x10 address option.
constexpr uint16_t shutDown = 0x0001;  // Power-on value of the config register.
constexpr uint16_t tooLow = 100;       // Counts: below this, go more sensitive.
constexpr uint16_t tooHigh = 10000;    // Counts: above this, go less sensitive.

// Gain and integration time, from least to most sensitive.
constexpr uint8_t rangeCount = 9;
constexpr uint8_t startRange = 2;  // Gain 1/8, 100 ms, as in Vishay's application note.

uint16_t config(uint8_t range);  // Powered on, no interrupt.
uint16_t integrationMs(uint8_t range);
const char* rangeName(uint8_t range);
float lux(uint16_t counts, uint8_t range);
uint8_t nextRange(uint16_t counts, uint8_t range);  // The same range when the counts are usable.
}  // namespace veml7700

// Maxim DS3231 real-time clock. Holds UTC.
namespace ds3231 {
constexpr uint8_t address = 0x68;
constexpr uint8_t regTime = 0x00;    // 7 BCD registers: seconds to year
constexpr uint8_t regStatus = 0x0F;
constexpr uint8_t oscillatorStopped = 0x80;  // Status bit: the time is not to be trusted.

// False when a register holds a value no clock would.
bool decode(const uint8_t regs[7], uint32_t& utc);
// 24-hour BCD, with the century bit from 2100. The weekday register counts 1 (Sunday) to 7.
void encode(uint32_t utc, uint8_t regs[7]);
}  // namespace ds3231

}  // namespace clover
