// The simulated sensor parts, each answering the way its datasheet says, and the Wire shim that
// reaches them. Sensirion parts check argument CRCs, send CRCs, and NACK while busy, so a driver
// that reads too soon or frames a word wrongly fails here as it would on the bench.
#include <Wire.h>
#include <math.h>
#include <cstring>
#include <initializer_list>
#include <iomanip>
#include <sstream>
#include "../Clover/src/core/Calendar.h"
#include "Sim.h"

using sim::world;

namespace {

uint32_t now() { return world().nowMs; }
bool before(uint32_t at) { return int32_t(now() - at) < 0; }

constexpr double unsetClockUtc = 946684800;  // 2000-01-01, where a DS3231 starts without its time

uint8_t crc(uint8_t a, uint8_t b) {
  uint8_t c = 0xFF;
  for (uint8_t byte : {a, b}) {
    c ^= byte;
    for (int bit = 0; bit < 8; ++bit) c = (c & 0x80) ? uint8_t((c << 1) ^ 0x31) : uint8_t(c << 1);
  }
  return c;
}

uint16_t ticks(double value) { return value <= 0 ? 0 : value >= 65535 ? 65535 : uint16_t(value + 0.5); }

class Part {
 public:
  virtual ~Part() = default;
  virtual uint8_t address() const = 0;
  virtual sim::PartId id() const = 0;
  virtual bool write(const uint8_t* data, size_t length) = 0;  // false: NACK
  virtual size_t read(uint8_t* data, size_t length) = 0;       // 0: NACK
  virtual void powerOn() = 0;
};

class SensirionPart : public Part {
 public:
  size_t read(uint8_t* data, size_t length) override {
    if (busy() || !length_ || before(readyAt_)) return 0;
    const size_t n = length < length_ ? length : length_;
    memcpy(data, out_, n);
    length_ = 0;
    return n;
  }
  void powerOn() override {
    busyUntil_ = now();
    length_ = 0;
  }

 protected:
  bool busy() const { return before(busyUntil_); }
  void respond(std::initializer_list<uint16_t> words, uint32_t readyInMs) {
    length_ = 0;
    for (uint16_t w : words) {
      out_[length_] = uint8_t(w >> 8);
      out_[length_ + 1] = uint8_t(w);
      out_[length_ + 2] = crc(out_[length_], out_[length_ + 1]);
      length_ += 3;
    }
    readyAt_ = now() + readyInMs;
  }
  // The argument words after a command, each with its CRC. False if any is missing or wrong.
  static bool args(const uint8_t* data, size_t length, uint16_t* out, size_t count) {
    if (length != 2 + 3 * count) return false;
    for (size_t i = 0; i < count; ++i) {
      const uint8_t* w = data + 2 + 3 * i;
      if (crc(w[0], w[1]) != w[2]) return false;
      out[i] = uint16_t(w[0] << 8 | w[1]);
    }
    return true;
  }

  uint8_t out_[32] {};
  size_t length_ = 0;
  uint32_t readyAt_ = 0;
  uint32_t busyUntil_ = 0;
};

// STCC4 with its SHT41, per the STCC4 datasheet (v1, June 2025).
class Stcc4Part : public SensirionPart {
 public:
  uint8_t address() const override { return 0x64; }
  sim::PartId id() const override { return sim::Co2Part; }
  void powerOn() override {
    SensirionPart::powerOn();
    measuring = false;
    reading_ = false;
    pressure = 0;
  }
  // After a restart of the board alone, the STCC4 is still measuring.
  void keepMeasuring() {
    measuring = true;
    started_ = now() - 60000;
    served_ = 0;
  }

  bool write(const uint8_t* data, size_t length) override {
    if (busy()) return false;  // No ACK during stop_continuous_measurement.
    if (length == 0) return true;
    reading_ = false;
    uint16_t word;
    if (length > 1 && data[0] == 0xE0 && data[1] == 0x16) {  // set_pressure_compensation, in steps of 2 Pa
      if (world().pressureRefused || !args(data, length, &word, 1)) return false;
      pressure = word * 2 < 40000 ? 40000 : word * 2 > 110000 ? 110000 : word * 2;
      busyUntil_ = now() + 1;
      return true;
    }
    if (length != 2) return false;
    switch (data[0] << 8 | data[1]) {
      case 0x3F86:  // stop_continuous_measurement
        measuring = false;
        length_ = 0;
        busyUntil_ = now() + 1200;
        return true;
      case 0x365B:  // get_product_id: not while measuring
        if (measuring) return false;
        respond({0x0901, 0x018A, 0x1234, 0x5678, 0x9ABC, 0xDEF0}, 1);
        return true;
      case 0x218B:  // start_continuous_measurement: not while measuring
        if (measuring) return false;
        measuring = true;
        started_ = now();
        served_ = 0;
        return true;
      case 0xEC05:  // read_measurement
        if (!measuring) return false;
        reading_ = true;
        length_ = 0;
        readyAt_ = now() + 1;
        return true;
    }
    return false;
  }

  size_t read(uint8_t* data, size_t length) override {
    if (reading_) {
      if (busy() || before(readyAt_)) return 0;
      // One sample a second. The buffer empties on reading; with nothing new, NACK.
      const uint32_t sample = (now() - started_) / 1000;
      if (sample == 0 || sample <= served_) return 0;
      served_ = sample;
      reading_ = false;
      const sim::Room& room = world().room;
      const double co2 = now() - started_ < 20000 ? 390 : room.co2;
      respond({uint16_t(int16_t(lround(co2))), ticks((room.temperature + 45) * 65535 / 175),
               ticks((room.humidity + 6) * 65535 / 125), 0},
              0);
    }
    return SensirionPart::read(data, length);
  }

  bool measuring = false;
  uint32_t pressure = 0;  // As told, in Pa. Kept until its power goes, also through a restart of the board alone

 private:
  bool reading_ = false;
  uint32_t started_ = 0;
  uint32_t served_ = 0;
};

// SGP41, per Sensirion's SGP41 datasheet and driver.
class Sgp41Part : public SensirionPart {
 public:
  uint8_t address() const override { return 0x59; }
  sim::PartId id() const override { return sim::VocPart; }

  bool write(const uint8_t* data, size_t length) override {
    if (busy()) return false;
    if (length == 0) return true;
    if (length < 2) return false;
    uint16_t compensation[2];
    const sim::Room& room = world().room;
    switch (data[0] << 8 | data[1]) {
      case 0x3682:  // get_serial_number
        if (length != 2) return false;
        respond({0x0000, 0x0123, 0x4567}, 1);
        return true;
      case 0x2612:  // execute_conditioning: RH and T ticks
        if (!args(data, length, compensation, 2)) return false;
        respond({ticks(room.voc)}, 50);
        return true;
      case 0x2619:  // measure_raw_signals: RH and T ticks
        if (!args(data, length, compensation, 2)) return false;
        respond({ticks(room.voc), ticks(room.nox)}, 50);
        return true;
      case 0x3615:  // turn_heater_off
        length_ = 0;
        return length == 2;
    }
    return false;
  }
};

// VEML7700, per Vishay's datasheet rev. 1.8. 16-bit registers, LSB first.
class Veml7700Part : public Part {
 public:
  uint8_t address() const override { return 0x10; }
  sim::PartId id() const override { return sim::LightPart; }
  void powerOn() override {
    config_ = 0x0001;  // Shut down.
    counts_ = 0;
  }

  bool write(const uint8_t* data, size_t length) override {
    if (length == 0) return true;
    pointer_ = data[0];
    if (length >= 3 && pointer_ == 0x00) {
      const uint16_t value = uint16_t(data[1] | data[2] << 8);
      if (value != config_) configuredAt_ = now();
      config_ = value;
    }
    return true;
  }

  size_t read(uint8_t* data, size_t length) override {
    uint16_t value = 0;
    switch (pointer_) {
      case 0x00: value = config_; break;
      case 0x04:
      case 0x05: value = counts(); break;
      case 0x07: value = 0xC481; break;
    }
    if (length > 0) data[0] = uint8_t(value);
    if (length > 1) data[1] = uint8_t(value >> 8);
    return length < 2 ? length : 2;
  }

 private:
  uint16_t counts() {
    if (config_ & 0x0001) return counts_;  // Shut down: the last result stays.
    static const uint8_t gainEighths[4] = {8, 16, 1, 2};
    const uint8_t gain = gainEighths[(config_ >> 11) & 3];
    double ms = 0;
    switch ((config_ >> 6) & 0xF) {
      case 0b1100: ms = 25; break;
      case 0b1000: ms = 50; break;
      case 0b0000: ms = 100; break;
      case 0b0001: ms = 200; break;
      case 0b0010: ms = 400; break;
      case 0b0011: ms = 800; break;
      default: return counts_;
    }
    if (now() - configuredAt_ < ms) return counts_;  // The first integration isn't finished.
    const double luxPerCount = 0.0042 * (16.0 / gain) * (800.0 / ms);
    counts_ = ticks(world().room.lux / luxPerCount);
    return counts_;
  }

  uint16_t config_ = 0x0001;
  uint16_t counts_ = 0;
  uint8_t pointer_ = 0;
  uint32_t configuredAt_ = 0;
};

// DS3231, per Maxim's datasheet. BCD time registers 0x00–0x06, status at 0x0F.
class Ds3231Part : public Part {
 public:
  uint8_t address() const override { return 0x68; }
  sim::PartId id() const override { return sim::ClockPart; }
  void powerOn() override {
    // On its coin cell, the clock keeps running through anything. Without it, it stops.
    if (!world().coinCell) {
      world().clockStopped = true;
      world().clockUtcAtBoot = unsetClockUtc - now() / 1000.0;
    }
  }

  bool write(const uint8_t* data, size_t length) override {
    if (length == 0) return true;
    pointer_ = data[0];
    bool timeWritten = false;
    for (size_t i = 1; i < length; ++i, pointer_ = uint8_t((pointer_ + 1) % 0x13)) {
      if (pointer_ <= 0x06) {
        if (!timeWritten) {
          for (uint8_t r = 0; r <= 0x06; ++r) shadow_[r] = reg(r);
          timeWritten = true;
        }
        shadow_[pointer_] = data[i];
      } else if (pointer_ == 0x0F) {
        // The oscillator-stop flag can only be cleared.
        world().clockStopped = world().clockStopped && (data[i] & 0x80);
      }
    }
    if (timeWritten) {
      auto bcd = [](uint8_t v) { return uint8_t((v >> 4) * 10 + (v & 0x0F)); };
      const clover::CivilTime c {uint16_t(2000 + bcd(shadow_[6]) + ((shadow_[5] & 0x80) ? 100 : 0)),
                                 bcd(shadow_[5] & 0x1F), bcd(shadow_[4] & 0x3F), bcd(shadow_[2] & 0x3F),
                                 bcd(shadow_[1] & 0x7F), bcd(shadow_[0] & 0x7F)};
      world().clockUtcAtBoot = clover::utcFromCivil(c) - now() / 1000.0;
    }
    return true;
  }

  size_t read(uint8_t* data, size_t length) override {
    for (size_t i = 0; i < length; ++i, pointer_ = uint8_t((pointer_ + 1) % 0x13)) data[i] = reg(pointer_);
    return length;
  }

 private:
  uint8_t reg(uint8_t r) const {
    const uint32_t utc = uint32_t(floor(world().clockUtcAtBoot + now() / 1000.0));
    const clover::CivilTime c = clover::civilFromUtc(utc);
    auto bcd = [](unsigned v) { return uint8_t((v / 10) << 4 | v % 10); };
    switch (r) {
      case 0x00: return bcd(c.second);
      case 0x01: return bcd(c.minute);
      case 0x02: return bcd(c.hour);
      case 0x03: return uint8_t((utc / 86400 + 4) % 7 + 1);
      case 0x04: return bcd(c.day);
      case 0x05: return uint8_t(bcd(c.month) | (c.year >= 2100 ? 0x80 : 0));
      case 0x06: return bcd(c.year % 100);
      case 0x0E: return 0x1C;
      case 0x0F: return uint8_t((world().clockStopped ? 0x80 : 0) | 0x08);
      case 0x11: return uint8_t(int(world().room.temperature));
    }
    return 0;
  }

  uint8_t pointer_ = 0;
  uint8_t shadow_[7] {};
};

Stcc4Part stcc4;
Sgp41Part sgp41;
Veml7700Part veml7700;
Ds3231Part ds3231;
Part* const parts[] = {&stcc4, &sgp41, &veml7700, &ds3231};

Part* at(uint8_t address) {
  for (Part* part : parts) {
    if (part->address() == address && world().plugged[part->id()]) return part;
  }
  return nullptr;
}

}  // namespace

namespace sim {

uint8_t i2cWrite(uint8_t address, const uint8_t* data, size_t length) {
  if (!world().wireStarted) return 4;
  if (world().jam != 0) return 5;  // SDA held low: no START is possible, and Wire times out.
  Part* part = at(address);
  if (!part) return 2;
  return part->write(data, length) ? 0 : 2;
}

size_t i2cRead(uint8_t address, uint8_t* data, size_t length) {
  if (!world().wireStarted || world().jam != 0) return 0;
  Part* part = at(address);
  return part ? part->read(data, length) : 0;
}

void sclRose() {
  if (world().jam > 0) --world().jam;
}

void plug(PartId id, bool in) {
  const bool was = world().plugged[id];
  world().plugged[id] = in;
  if (in && !was) {
    for (Part* part : parts) {
      if (part->id() == id) part->powerOn();
    }
  }
}

void powerCycleParts() {
  for (Part* part : parts) part->powerOn();
  world().jam = 0;
  stripDark();
}

uint32_t pressureTold() { return stcc4.pressure; }

std::string saveHardware() {
  const World& w = world();
  std::ostringstream out;
  out << std::fixed << std::setprecision(3) << "supply=" << w.supplyVolts << ",divider=" << w.divider << ",co2=" << w.room.co2
      << ",temperature=" << w.room.temperature << ",humidity=" << w.room.humidity << ",voc=" << w.room.voc
      << ",nox=" << w.room.nox << ",lux=" << w.room.lux << ",plugged=";
  for (bool in : w.plugged) out << (in ? '1' : '0');
  out << ",coincell=" << w.coinCell << ",true=" << w.trueUtcAtBoot + w.nowMs / 1000.0
      << ",clock=" << w.clockUtcAtBoot + w.nowMs / 1000.0
      << ",stopped=" << w.clockStopped << ",jam=" << w.jam << ",measuring=" << stcc4.measuring
      << ",pressure=" << stcc4.pressure << ",router=" << w.routerUp << ",networks=" << saveNetworks()
      << ",flash=" << saveFlash() << ",ota=" << saveOta() << ",strip=";
  // The LEDs keep showing their last frame through a restart of the board alone.
  for (const Led& led : w.strip) out << std::hex << std::setw(8) << std::setfill('0') << (led.r << 24 | led.g << 16 | led.b << 8 | led.w);
  return out.str();
}

void loadHardware(const std::string& saved) {
  World& w = world();
  std::istringstream in(saved);
  std::string item;
  while (std::getline(in, item, ',')) {
    const size_t eq = item.find('=');
    if (eq == std::string::npos) continue;
    const std::string key = item.substr(0, eq);
    const std::string value = item.substr(eq + 1);
    const double number = atof(value.c_str());
    if (key == "supply") w.supplyVolts = number;
    else if (key == "divider") w.divider = number != 0;
    else if (key == "co2") w.room.co2 = number;
    else if (key == "temperature") w.room.temperature = number;
    else if (key == "humidity") w.room.humidity = number;
    else if (key == "voc") w.room.voc = number;
    else if (key == "nox") w.room.nox = number;
    else if (key == "lux") w.room.lux = number;
    else if (key == "plugged") {
      for (size_t i = 0; i < partCount && i < value.size(); ++i) w.plugged[i] = value[i] == '1';
    } else if (key == "coincell") w.coinCell = number != 0;
    else if (key == "clock") w.clockUtcAtBoot = number;
    else if (key == "true") w.trueUtcAtBoot = number;
    else if (key == "router") w.routerUp = number != 0;
    else if (key == "networks") loadNetworks(value);
    else if (key == "flash") loadFlash(value);
    else if (key == "ota") loadOta(value);
    else if (key == "stopped") w.clockStopped = number != 0;
    else if (key == "jam") w.jam = int(number);
    else if (key == "measuring" && number != 0) stcc4.keepMeasuring();
    else if (key == "pressure") stcc4.pressure = uint32_t(number);
    else if (key == "strip") {
      for (size_t i = 0; i < stripLength && (i + 1) * 8 <= value.size(); ++i) {
        const uint32_t v = uint32_t(strtoul(value.substr(i * 8, 8).c_str(), nullptr, 16));
        w.strip[i] = {uint8_t(v >> 24), uint8_t(v >> 16), uint8_t(v >> 8), uint8_t(v)};
      }
    }
  }
}

}  // namespace sim

TwoWire Wire;

bool TwoWire::begin(int, int, uint32_t) {
  world().wireStarted = true;
  txLength_ = 0;
  held_ = false;
  rxLength_ = rxNext_ = 0;
  return true;
}

bool TwoWire::end() {
  world().wireStarted = false;
  world().level[D5] = HIGH;  // Released, SCL floats high on its pull-up.
  return true;
}

void TwoWire::beginTransmission(uint8_t address) {
  address_ = address;
  txLength_ = 0;
  held_ = false;
}

size_t TwoWire::write(uint8_t c) {
  if (txLength_ >= bufferSize) return 0;
  tx_[txLength_++] = c;
  return 1;
}

size_t TwoWire::write(const uint8_t* data, size_t length) {
  size_t n = 0;
  while (n < length && write(data[n])) ++n;
  return n;
}

uint8_t TwoWire::endTransmission(bool sendStop) {
  if (!sendStop) {  // Like the core: held until requestFrom sends it with a repeated start.
    held_ = true;
    return 0;
  }
  return sim::i2cWrite(address_, tx_, txLength_);
}

size_t TwoWire::requestFrom(uint8_t address, size_t length, bool) {
  rxLength_ = rxNext_ = 0;
  if (length > bufferSize) length = bufferSize;
  if (held_) {
    held_ = false;
    if (sim::i2cWrite(address, tx_, txLength_) != 0) return 0;
  }
  rxLength_ = sim::i2cRead(address, rx_, length);
  return rxLength_;
}
