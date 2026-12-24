// A stand-in for Arduino-ESP32's Wire, talking to the simulated sensor parts in Parts.cpp.
// Same calls and return codes as the core's Wire: endTransmission gives 0 ok, 2 NACK, 4 bus
// fault, 5 timeout; endTransmission(false) holds the write for requestFrom's repeated start.
#pragma once
#include <Arduino.h>

class TwoWire : public Stream {
 public:
  bool begin(int sda, int scl, uint32_t frequency = 0);
  bool end();
  void setTimeOut(uint16_t timeOutMillis) { timeoutMs_ = timeOutMillis; }
  uint16_t getTimeOut() const { return timeoutMs_; }

  void beginTransmission(uint8_t address);
  uint8_t endTransmission(bool sendStop);
  uint8_t endTransmission() { return endTransmission(true); }
  size_t requestFrom(uint8_t address, size_t length, bool sendStop);
  size_t requestFrom(uint8_t address, size_t length) { return requestFrom(address, length, true); }

  size_t write(uint8_t c) override;
  size_t write(const uint8_t* data, size_t length) override;
  using Print::write;
  int available() override { return int(rxLength_ - rxNext_); }
  int read() override { return rxNext_ < rxLength_ ? rx_[rxNext_++] : -1; }
  int peek() override { return rxNext_ < rxLength_ ? rx_[rxNext_] : -1; }

 private:
  static constexpr size_t bufferSize = 128;
  uint16_t timeoutMs_ = 50;
  uint8_t address_ = 0;
  uint8_t tx_[bufferSize] {};
  size_t txLength_ = 0;
  bool held_ = false;  // A write waiting for requestFrom.
  uint8_t rx_[bufferSize] {};
  size_t rxLength_ = 0;
  size_t rxNext_ = 0;
};

extern TwoWire Wire;
