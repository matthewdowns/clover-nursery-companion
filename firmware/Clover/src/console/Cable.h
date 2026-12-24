// The USB port, for everything that prints. The core tries a line that doesn't fit 20 times. With a program that has the
// port open and doesn't read, such as a terminal after Ctrl-S, each line would take 2 s, and three would restart the
// board. Here the first one takes 0.4 s, and what follows is dropped until the program reads again.
#pragma once
#include <Arduino.h>
#include <atomic>

namespace clover {

template <class Port>
class Cable : public Stream {
 public:
  explicit Cable(Port& port) : port_(port) {}

  void begin() {
    port_.setRxBufferSize(1024);  // A program sends a whole line at once.
    port_.setTxTimeoutMs(20);
    port_.begin(115200);
  }

  int available() override { return port_.available(); }
  int read() override { return port_.read(); }
  int peek() override { return port_.peek(); }
  void flush() override { port_.flush(); }
  size_t write(uint8_t c) override { return write(&c, 1); }
  size_t write(const uint8_t* data, size_t size) override {
    if (unread_ && port_.availableForWrite() < room) return 0;
    const size_t sent = port_.write(data, size);
    unread_ = sent < size;
    return sent;
  }
  using Print::write;

 private:
  static constexpr int room = 128;  // Half of what the core keeps. With so much free, somebody has read.
  Port& port_;
  std::atomic<bool> unread_ {false};
};

}  // namespace clover
