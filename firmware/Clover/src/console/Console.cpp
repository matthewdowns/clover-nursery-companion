#include "Console.h"
#include <string.h>

namespace clover {

void Console::tick() {
  for (uint8_t n = 0; n < charsPerTick && io_.available() > 0; ++n) {
    const int c = io_.read();
    if (c < 0) return;
    if (c == '\r' || c == '\n') {
      if (overflow_) {
        io_.println("That line is too long.");
      } else if (length_) {
        line_[length_] = '\0';
        run(line_);
      }
      length_ = 0;
      overflow_ = false;
    } else if (length_ + 1 < lineMax) {
      line_[length_++] = char(c);
    } else {
      overflow_ = true;
    }
  }
}

void Console::help(Print& out) const {
  for (size_t i = 0; i < count_; ++i) out.printf("  %s\n", commands_[i].usage);
}

void Console::run(char* line) {
  while (*line == ' ') ++line;
  char* args = line;
  while (*args && *args != ' ') ++args;
  if (*args) *args++ = '\0';
  while (*args == ' ') ++args;
  for (char* end = args + strlen(args); end > args && end[-1] == ' ';) *--end = '\0';
  if (!*line) return;

  for (size_t i = 0; i < count_; ++i) {
    if (strcmp(line, commands_[i].name) == 0) {
      commands_[i].run(io_, args);
      return;
    }
  }
  io_.printf("Unknown command \"%s\". Type help.\n", line);
}

}  // namespace clover
