#include "Bus.h"
#include <Wire.h>
#include "../board/Pins.h"
#include "Sensirion.h"

namespace clover {

namespace {

constexpr uint8_t firstAddress = 0x08;  // 0x00–0x07 and 0x78–0x7F are reserved. 0x00 would reset every Sensirion part.
constexpr uint8_t lastAddress = 0x77;
constexpr uint8_t freeingClocks = 9;
constexpr uint32_t halfClockUs = 5;  // 100 kHz

const char* nameAt(uint8_t address) {
  switch (address) {
    case 0x10: return "VEML7700 light";
    case 0x59: return "SGP41 VOC";
    case 0x64: return "STCC4 pod (CO2, temperature, humidity)";
    case 0x68: return "DS3231 clock";
  }
  return "unexpected";
}

}  // namespace

void Bus::begin(Print& log) {
  log_ = &log;
  start();
}

void Bus::start() {
  Wire.begin(pins::sda, pins::scl, clockHz);
  Wire.setTimeOut(timeoutMs);
  running_ = true;
}

bool Bus::add(BusClient& client) {
  if (count_ == maxClients) return false;
  clients_[count_++] = &client;
  return true;
}

void Bus::tick(uint32_t now) {
  if (suspect_ && (!checked_ || now - lastCheck_ >= checkEveryMs)) {
    checkLines(now);
    return;
  }
  if (scanOut_) {
    scanSome();
    return;
  }
  for (uint8_t i = 0; i < count_; ++i) {
    const uint8_t index = uint8_t((next_ + i) % count_);
    if (clients_[index]->due(now)) {
      next_ = uint8_t((index + 1) % count_);
      clients_[index]->takeTurn(*this, now);
      return;
    }
  }
}

I2c Bus::result(uint8_t wireError) {
  switch (wireError) {
    case 0: return I2c::Ok;
    case 2:  // address NACK
    case 3:  // data NACK
      return I2c::Nack;
    default:  // 1 too long, 4 bus fault, 5 timeout
      suspect_ = true;
      return I2c::BusError;
  }
}

I2c Bus::write(uint8_t address, const uint8_t* data, size_t length) {
  if (!running_) return stopped();
  Wire.beginTransmission(address);
  if (length) Wire.write(data, length);
  return result(Wire.endTransmission(true));
}

I2c Bus::read(uint8_t address, uint8_t* data, size_t length) {
  if (!running_) return stopped();
  const size_t got = Wire.requestFrom(address, length, true);
  for (size_t i = 0; i < got; ++i) {
    const int c = Wire.read();
    if (i < length) data[i] = uint8_t(c);
  }
  if (got == length) return I2c::Ok;
  // Wire doesn't say whether a short read was a NACK or a bus fault, so glance at SDA soon.
  suspect_ = true;
  return I2c::Nack;
}

I2c Bus::writeRead(uint8_t address, const uint8_t* out, size_t outLength, uint8_t* in, size_t inLength) {
  if (!running_) return stopped();
  Wire.beginTransmission(address);
  Wire.write(out, outLength);
  const I2c sent = result(Wire.endTransmission(false));
  if (sent != I2c::Ok) return sent;
  return read(address, in, inLength);
}

I2c Bus::command(uint8_t address, uint16_t command, const uint16_t* args, size_t count) {
  uint8_t frame[2 + 3 * 4];
  if (count > 4) return I2c::BusError;
  return write(address, frame, sensirion::frame(command, args, count, frame));
}

I2c Bus::readWords(uint8_t address, uint16_t* words, size_t count) {
  uint8_t data[3 * 9];
  if (count > 9) return I2c::BusError;
  const I2c got = read(address, data, 3 * count);
  if (got != I2c::Ok) return got;
  return sensirion::words(data, count, words) ? I2c::Ok : I2c::BadCrc;
}

I2c Bus::stopped() {
  suspect_ = true;  // Keep checking, once a second, until SDA is free.
  return I2c::BusError;
}

// After an error: glance at SDA. Only if a part is holding it low, release the bus and clock the
// part free, then send a STOP and start the bus again. Wire allocates when it starts, so it is
// only restarted when that is needed, and left stopped while SDA stays low.
void Bus::checkLines(uint32_t now) {
  suspect_ = false;
  checked_ = true;
  lastCheck_ = now;
  // The core warns that reading a pin it lent to I²C may be unreliable; the bench check confirms it.
  if (running_ && digitalRead(pins::sda) == HIGH) return;
  if (running_) Wire.end();
  running_ = false;
  pinMode(pins::sda, INPUT_PULLUP);
  pinMode(pins::scl, OUTPUT_OPEN_DRAIN);
  digitalWrite(pins::scl, HIGH);
  delayMicroseconds(halfClockUs);
  const bool wasLow = digitalRead(pins::sda) == LOW;
  uint8_t clocks = 0;
  while (digitalRead(pins::sda) == LOW && clocks < freeingClocks) {
    digitalWrite(pins::scl, LOW);
    delayMicroseconds(halfClockUs);
    digitalWrite(pins::scl, HIGH);
    delayMicroseconds(halfClockUs);
    ++clocks;
  }
  // STOP: SDA rises while SCL is high.
  digitalWrite(pins::scl, LOW);
  pinMode(pins::sda, OUTPUT_OPEN_DRAIN);
  digitalWrite(pins::sda, LOW);
  delayMicroseconds(halfClockUs);
  digitalWrite(pins::scl, HIGH);
  delayMicroseconds(halfClockUs);
  digitalWrite(pins::sda, HIGH);
  delayMicroseconds(halfClockUs);
  pinMode(pins::sda, INPUT_PULLUP);
  const bool free = digitalRead(pins::sda) == HIGH;
  if (free) start();

  if (wasLow && free) {
    ++recoveries_;
    log_->printf("Sensor bus: a part was holding SDA low. Freed it after %u clocks.\n", clocks);
  }
  if (!free && !stuck_) log_->println("Sensor bus stuck: SDA stays low. Trying again every second.");
  if (free && stuck_) log_->println("Sensor bus free again.");
  stuck_ = !free;
}

void Bus::scan(Print& out) {
  scanOut_ = &out;
  scanAddress_ = firstAddress;
  for (uint8_t& bits : found_) bits = 0;
}

void Bus::scanSome() {
  for (uint8_t n = 0; n < scanPerTurn && scanAddress_ <= lastAddress; ++n, ++scanAddress_) {
    if (write(scanAddress_, nullptr, 0) == I2c::Ok) found_[scanAddress_ / 8] |= uint8_t(1 << (scanAddress_ % 8));
  }
  if (scanAddress_ <= lastAddress) return;

  Print& out = *scanOut_;
  scanOut_ = nullptr;
  if (stuck_) out.println("The sensor bus is stuck: SDA is held low.");
  uint8_t answered = 0;
  for (uint8_t a = firstAddress; a <= lastAddress; ++a) {
    if (found_[a / 8] & (1 << (a % 8))) {
      out.printf("  0x%02X  %s\n", a, nameAt(a));
      ++answered;
    }
  }
  out.printf("%u address%s answered.\n", answered, answered == 1 ? "" : "es");
}

}  // namespace clover
