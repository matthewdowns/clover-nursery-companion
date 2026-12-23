// A board for host tests: flash that can lose its power or fail at any operation, and stored settings
// that can fail too. Nothing here starts by itself.
#pragma once
#include <stdint.h>
#include <map>
#include <string>
#include <vector>

namespace board {

struct Chip {
  std::vector<uint8_t> bytes;
  long operations = 0;  // Writes and erases since power()
  long cutAt = -1;      // The power goes at this one, and nothing works until power().
  long failFrom = -1;   // From this one, `failCount` report an error, and the board stays up.
  long failCount = 0;
  int torn = 0;         // What becomes of that operation: 0 nothing, 1 half of it, 2 all of it
  std::vector<size_t> failReads;  // Reads of these addresses fail.
  bool dead = false;
};
extern Chip chip;

extern std::vector<uint8_t> crash;  // The partition a crash leaves its memory in. Empty if there's none

void blank(uint32_t blocks = 464);  // A new board, with this many 4 KB blocks of storage
void power();                       // Power back on, and no faults

extern std::map<std::string, std::string> nvs;  // "partition:space/key"
extern bool nvsBroken;                          // It won't open.
extern bool nvsOnChip;                          // Its writes are the chip's operations too, and end with its power.
extern int nvsWritesLeft;                       // Then every write fails. -1 for no limit
extern int nvsFailsOnce;                        // Only this write from now fails, counting from 1. 0 for none

extern long rests;  // How often a task rested in the middle of its work. None runs by itself here.

uint32_t random();
void setMillis(uint32_t now);

}  // namespace board
