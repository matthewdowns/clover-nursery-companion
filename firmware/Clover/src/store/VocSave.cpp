#include "VocSave.h"
#include <Preferences.h>
#include <math.h>
#include <stdio.h>
#include <string.h>
#include "../core/FlashGate.h"
#include "Settings.h"

namespace clover {

namespace {
constexpr const char* space = "voc";
}

bool VocSave::fresh(const TimeKeeper& time, uint32_t now) const {
  if (!state.usable || time.quality() < TimeQuality::Clock) return false;
  const uint32_t utcNow = time.utc(now);
  return utc <= utcNow && utcNow - utc <= gapMaxS;
}

void VocSave::write(char (&out)[textSize]) const {
  uint32_t mean, deviation;
  memcpy(&mean, &state.mean, 4);
  memcpy(&deviation, &state.deviation, 4);
  snprintf(out, sizeof out, "%08lx %08lx %08lx", (unsigned long)utc, (unsigned long)mean, (unsigned long)deviation);
}

bool VocSave::read(const char* text, VocSave& out) {
  unsigned long utc, mean, deviation;
  if (strlen(text) != 26 || sscanf(text, "%8lx %8lx %8lx", &utc, &mean, &deviation) != 3) return false;
  const uint32_t bits[2] = {uint32_t(mean), uint32_t(deviation)};
  out.utc = uint32_t(utc);
  memcpy(&out.state.mean, &bits[0], 4);
  memcpy(&out.state.deviation, &bits[1], 4);
  out.state.usable = isfinite(out.state.mean) && isfinite(out.state.deviation) && out.state.deviation > 0;
  return out.state.usable;
}

bool VocSave::load() {
  Preferences flash;
  char text[textSize] = "";
  if (!flash.begin(space, true, Settings::partition)) return false;
  if (flash.isKey("state")) flash.getString("state", text, sizeof text);
  flash.end();
  return read(text, *this);
}

bool VocSave::save() const {
  char text[textSize];
  write(text);
  std::lock_guard<std::mutex> burst(flashGate());
  Preferences flash;
  const bool saved = flash.begin(space, false, Settings::partition) && flash.putString("state", text) == strlen(text);
  flash.end();
  return saved;
}

}  // namespace clover
