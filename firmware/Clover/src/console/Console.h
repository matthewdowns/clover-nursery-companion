// A plain-text console on the XIAO's own USB port. Opening the case is the only way to reach it.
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

  static constexpr size_t lineMax = 160;  // Room for wifi set with a 32-character name and a 63-character password, quoted
  static constexpr uint8_t charsPerTick = 64;
  Stream& io_;
  const Command* commands_;
  size_t count_;
  char line_[lineMax] {};
  size_t length_ = 0;
  bool overflow_ = false;
};

}  // namespace clover
