// Facts as text to read aloud, such as "1 hour 10 minutes ago". A sentence is written with blanks, as in
// "{last} feed {time}, {ago}.", and filled in here. Pure logic, so host tests can check it.
#pragma once
#include "../time/TimeZone.h"
#include "Json.h"

namespace clover {

// What goes into the blanks
struct Facts {
  const char* who = "";    // {who}, {for}, such as " for Wren", and {last}, such as "Wren's last". Empty for the only child
  uint32_t at = 0;         // {time}, such as 2:10 pm, and {ago}
  uint32_t seconds = 0;    // {long}, such as 1 hour 20 minutes
  uint32_t others = 0;     // {also}: another length
  uint32_t tenths = 0;     // {much}: of a milliliter
  uint32_t count = 0;      // {count}
  bool right = false;      // {side}, and {other} for the other one
  const char* what = "";   // {what}
};

// Minutes go by the clock, as on the phones, so that from 11:23 to 12:43 is never an hour and 19 minutes.
inline uint32_t minutesFrom(uint32_t at, uint32_t end) { return end > at ? end / 60 - at / 60 : 0; }
// How many seconds that makes. The first minute lasts its 60. None, if another phone's clock is a little ahead.
inline uint32_t clockSpan(uint32_t at, uint32_t end) { return end < at + 60 ? (end > at ? end - at : 0) : minutesFrom(at, end) * 60; }

struct Speech {
  TimeZone zone;
  uint32_t now = 0;     // UTC
  bool twelve = true;   // 3:12 pm, and not 15:12
  bool ounces = false;  // And not milliliters

  void say(JsonOut& out, const char* sentence, const Facts& facts) const;
};

// The simplest whole number, tenth or quarter of an ounce that's stored as this many tenths of a milliliter, in
// hundredths of an ounce. The app shows the same: see app/src/core/units.ts.
uint32_t ouncesOf(uint32_t tenths);

}  // namespace clover
