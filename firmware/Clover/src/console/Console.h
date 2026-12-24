// A plain-text console on the XIAO's own USB port. Whoever reaches that could erase the board, so there's no password.
#pragma once
#include <Arduino.h>

namespace clover {

class Console {
 public:
  using Handler = void (*)(Print& out, const char* args);
  struct Command {
    const char* name;
    const char* usage;
    Handler run;
  };

  Console(Stream& io, const Command* commands, size_t count) : io_(io), commands_(commands), count_(count) {}

  // Reads what has arrived, without waiting, and runs each complete line.
  void tick();
  void help(Print& out) const;

 private:
  void run(char* line);

  static constexpr size_t lineMax = 512;  // Room for `api device` with every value in it
  static constexpr uint8_t charsPerTick = 64;
  Stream& io_;
  const Command* commands_;
  size_t count_;
  char line_[lineMax] {};
  size_t length_ = 0;
  bool overflow_ = false;
};

}  // namespace clover
