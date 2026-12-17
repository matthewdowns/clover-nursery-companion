// The sensor bus: Wire on D4/D5 at 100 kHz. One transaction runs at a time. Each pass of the
// main loop gives one part driver its turn, and a turn is at most one short transaction, so no
// driver ever waits on another. A device holding SDA low is clocked free.
#pragma once
#include <Arduino.h>
#include <stddef.h>
#include <stdint.h>

namespace clover {

enum class I2c : uint8_t {
  Ok,
  Nack,      // Nobody answered, or the part is busy and declined.
  BadCrc,    // A Sensirion data word failed its check.
  BusError,  // A timeout, a bus fault, or the bus is stopped while SDA is held low.
};

class Bus;

// A part driver. It gets a turn once its time comes, then says when to come back.
class BusClient {
 public:
  virtual ~BusClient() = default;
  virtual void turn(Bus& bus, uint32_t now) = 0;
  bool due(uint32_t now) const { return hurry_ || int32_t(now - due_) >= 0; }
  void takeTurn(Bus& bus, uint32_t now) {
    hurry_ = false;
    turn(bus, now);
  }

 protected:
  void comeBack(uint32_t now, uint32_t ms) { due_ = now + ms; }
  // Brings the next turn forward to the next pass of the loop.
  void hurry() { hurry_ = true; }

 private:
  uint32_t due_ = 0;
  bool hurry_ = false;
};

class Bus {
 public:
  static constexpr uint32_t clockHz = 100000;
  static constexpr uint16_t timeoutMs = 20;
  static constexpr uint32_t checkEveryMs = 1000;  // Line checks after bus errors, at most this often.
  static constexpr uint8_t maxClients = 6;
  static constexpr uint8_t scanPerTurn = 4;

  void begin(Print& log);
  bool add(BusClient& client);
  // Gives one due client its turn, or scans a few addresses, or checks the lines after an error.
  void tick(uint32_t now);

  I2c write(uint8_t address, const uint8_t* data, size_t length);
  I2c read(uint8_t address, uint8_t* data, size_t length);
  // Writes, then reads after a repeated start: how register-based parts are read.
  I2c writeRead(uint8_t address, const uint8_t* out, size_t outLength, uint8_t* in, size_t inLength);

  // Sensirion parts: a 16-bit command with optional argument words, and data words with CRCs.
  I2c command(uint8_t address, uint16_t command, const uint16_t* args = nullptr, size_t count = 0);
  I2c readWords(uint8_t address, uint16_t* words, size_t count);

  // Lists the addresses that answer, a few per turn, then prints them to `out`.
  void scan(Print& out);
  bool scanning() const { return scanOut_ != nullptr; }

  bool stuck() const { return stuck_; }
  uint32_t recoveries() const { return recoveries_; }

 private:
  I2c result(uint8_t wireError);
  I2c stopped();
  void start();
  void checkLines(uint32_t now);
  void scanSome();

  Print* log_ = nullptr;
  BusClient* clients_[maxClients] {};
  uint8_t count_ = 0;
  uint8_t next_ = 0;

  bool running_ = false;
  bool suspect_ = false;
  bool checked_ = false;
  uint32_t lastCheck_ = 0;
  bool stuck_ = false;
  uint32_t recoveries_ = 0;

  Print* scanOut_ = nullptr;
  uint8_t scanAddress_ = 0;
  uint8_t found_[16] {};  // One bit per 7-bit address.
};

}  // namespace clover
