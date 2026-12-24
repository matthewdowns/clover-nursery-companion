// A small stand-in for the Arduino-ESP32 API, so the real Clover firmware runs on a computer.
// Only what the firmware uses is here. Every call lands on the simulated hardware in Sim.cpp.
#pragma once
#include <stdarg.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <string>

#define INPUT 0x01
#define OUTPUT 0x03
#define INPUT_PULLUP 0x05
#define OUTPUT_OPEN_DRAIN 0x13
#define LOW 0
#define HIGH 1

// XIAO ESP32-C5 pads, as in the board's pins_arduino.h.
static const uint8_t D0 = 1, D1 = 0, D2 = 25, D3 = 7, D4 = 23, D5 = 24, D6 = 11, D7 = 12, D8 = 8, D9 = 9, D10 = 10;

// Arduino's String, only as far as the firmware uses it.
class String {
 public:
  String(const char* text = "") : text_(text ? text : "") {}
  String(const std::string& text) : text_(text) {}
  const char* c_str() const { return text_.c_str(); }
  size_t length() const { return text_.size(); }

 private:
  std::string text_;
};

class Print {
 public:
  virtual ~Print() = default;
  virtual size_t write(uint8_t c) = 0;
  virtual int availableForWrite() { return 0; }
  virtual void flush() {}
  virtual size_t write(const uint8_t* data, size_t size) {
    size_t n = 0;
    while (size--) n += write(*data++);
    return n;
  }
  size_t write(const char* text) { return write(reinterpret_cast<const uint8_t*>(text), strlen(text)); }
  size_t print(const char* text) { return write(text); }
  size_t print(char c) { return write(uint8_t(c)); }
  size_t println(const char* text) { return print(text) + print('\n'); }
  size_t println() { return print('\n'); }
  size_t printf(const char* format, ...) __attribute__((format(printf, 2, 3))) {
    char buffer[256];
    va_list args;
    va_start(args, format);
    int n = vsnprintf(buffer, sizeof buffer, format, args);
    va_end(args);
    if (n < 0) return 0;
    return write(reinterpret_cast<const uint8_t*>(buffer), size_t(n) < sizeof buffer ? size_t(n) : sizeof buffer - 1);
  }
};

class Stream : public Print {
 public:
  virtual int available() = 0;
  virtual int read() = 0;
  virtual int peek() = 0;
};

class HardwareSerial : public Stream {
 public:
  void begin(unsigned long) {}
  size_t setRxBufferSize(size_t size) { return size; }
  void setTxTimeoutMs(uint32_t) {}
  int availableForWrite() override { return 256; }
  void flush() override;
  int available() override;
  int read() override;
  int peek() override;
  size_t write(uint8_t c) override;
  using Print::write;
};
extern HardwareSerial Serial;

uint32_t millis();
uint32_t micros();
void delayMicroseconds(uint32_t us);
void pinMode(uint8_t pin, uint8_t mode);
void digitalWrite(uint8_t pin, uint8_t level);
int digitalRead(uint8_t pin);
void analogReadResolution(uint8_t bits);
uint32_t analogReadMilliVolts(uint8_t pin);
void enableLoopWDT();

// The RMT peripheral, as in esp32-hal-rmt.h. The simulator decodes what is sent as LED frames.
typedef enum { RMT_RX_MODE = 0, RMT_TX_MODE = 1 } rmt_ch_dir_t;
typedef enum { RMT_MEM_NUM_BLOCKS_1 = 1, RMT_MEM_NUM_BLOCKS_2 = 2 } rmt_reserve_memsize_t;
typedef union {
  struct {
    uint32_t duration0 : 15;
    uint32_t level0 : 1;
    uint32_t duration1 : 15;
    uint32_t level1 : 1;
  };
  uint32_t val;
} rmt_data_t;
bool rmtInit(int pin, rmt_ch_dir_t direction, rmt_reserve_memsize_t memsize, uint32_t frequency_Hz);
bool rmtSetEOT(int pin, uint8_t level);
bool rmtWrite(int pin, rmt_data_t* data, size_t symbols, uint32_t timeout_ms);

class EspClass {
 public:
  uint32_t getFreeHeap();
  uint32_t getFreePsram();
  [[noreturn]] void restart();
};
extern EspClass ESP;
