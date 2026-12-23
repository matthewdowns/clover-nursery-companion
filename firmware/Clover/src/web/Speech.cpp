#include "Speech.h"
#include <stdio.h>
#include <string.h>
#include "Entries.h"

namespace clover {

namespace {

constexpr uint32_t halfDay = 43200, day = 86400;
using Text = char[64];

int counted(char* out, size_t size, uint32_t n, const char* one, const char* many) {
  return n == 1 ? snprintf(out, size, "%s", one) : snprintf(out, size, "%u %s", unsigned(n), many);
}

void lengthText(uint32_t minutes, Text& out) {
  const uint32_t hours = minutes / 60, rest = minutes % 60;
  if (!minutes) {
    snprintf(out, sizeof out, "less than a minute");
    return;
  }
  size_t n = hours ? size_t(counted(out, sizeof out, hours, "an hour", "hours")) : 0;
  if (hours && rest) n += size_t(snprintf(out + n, sizeof out - n, " and "));
  if (rest) counted(out + n, sizeof out - n, rest, "a minute", "minutes");
}

void agoText(uint32_t seconds, Text& out) {
  if (seconds < 60) {
    snprintf(out, sizeof out, "just now");
    return;
  }
  if (seconds < day) lengthText(seconds / 60, out);
  else counted(out, sizeof out, seconds / day, "a day", "days");
  strncat(out, " ago", sizeof out - strlen(out) - 1);
}

void volumeText(uint32_t tenths, bool ounces, Text& out) {
  static constexpr struct {
    uint32_t hundredths;
    const char* alone;
    const char* after;
  } parts[] = {{25, "a quarter of an ounce", "a quarter"}, {50, "half an ounce", "a half"},
               {75, "three quarters of an ounce", "three-quarter"}};
  if (!ounces) {
    // From 10 ml on, tenths only come from an amount that was typed in ounces.
    if (tenths >= 100 && tenths % 5) tenths = (tenths + 5) / 10 * 10;
    if (tenths % 10) snprintf(out, sizeof out, "%u.%u milliliters", unsigned(tenths / 10), unsigned(tenths % 10));
    else counted(out, sizeof out, tenths / 10, "1 milliliter", "milliliters");
    return;
  }
  const uint32_t all = ouncesOf(tenths), whole = all / 100, rest = all % 100;
  for (const auto& part : parts) {
    if (part.hundredths != rest) continue;
    if (whole) snprintf(out, sizeof out, "%u and %s ounces", unsigned(whole), part.after);
    else snprintf(out, sizeof out, "%s", part.alone);
    return;
  }
  if (rest) snprintf(out, sizeof out, "%u.%u ounces", unsigned(whole), unsigned(rest / 10));
  else counted(out, sizeof out, whole, "1 ounce", "ounces");
}

// Whether a new sentence begins at this place
bool begins(const char* text, const char* place) {
  while (place > text && place[-1] == ' ') --place;
  return place == text || place[-1] == '.';
}

}  // namespace

uint32_t ouncesOf(uint32_t tenths) {
  constexpr uint64_t one = 295735296;  // A hundredth of a US fluid ounce, in tenths of a milliliter times 10^8
  constexpr uint64_t scale = 100000000;
  for (const uint32_t step : {100u, 10u, 25u}) {
    const uint32_t near = uint32_t((tenths * scale + one * step / 2) / (one * step)) * step;
    if ((near * one + scale / 2) / scale == tenths) return near;
  }
  return uint32_t((tenths * scale + one * 5) / (one * 10)) * 10;
}

void Speech::say(JsonOut& out, const char* sentence, const Facts& is) const {
  enum Blank : int { Who, Time, Ago, So, Long, Also, Much, Count, Times, Side, Other, What };
  const uint32_t since = is.at < now ? now - is.at : 0;  // Another phone's clock may be a little ahead.
  for (const char* p = sentence; *p;) {
    const size_t plain = strcspn(p, "{");
    out.append(p, plain);
    p += plain;
    if (!*p) return;
    char blank[8] = "";
    const size_t size = strcspn(++p, "}");
    memcpy(blank, p, size < sizeof blank ? size : sizeof blank - 1);
    Text text = "";
    const char* said = text;
    switch (placeOf(blank, "who|time|ago|so|long|also|much|count|times|side|other|what")) {
      case Who: said = *is.who ? is.who : begins(sentence, p - 1) ? "The baby" : "the baby"; break;
      case Time: {
        const CivilTime t = zone.local(is.at);
        // A time in the past half day can't be mistaken for another.
        const char* half = !twelve || since < halfDay ? "" : t.hour < 12 ? " am" : " pm";
        const unsigned hour = !twelve ? t.hour : t.hour % 12 ? t.hour % 12 : 12;
        snprintf(text, sizeof text, twelve ? "%u:%02u%s" : "%02u:%02u%s", hour, unsigned(t.minute), half);
        break;
      }
      case Ago: agoText(since, text); break;
      case So:
        if (is.seconds < 60) break;
        out.append(", so ", 5);
        [[fallthrough]];
      case Long: lengthText(is.seconds / 60, text); break;
      case Also: lengthText(is.others / 60, text); break;
      case Much: volumeText(is.tenths, ounces, text); break;
      case Count: snprintf(text, sizeof text, "%u", unsigned(is.count)); break;
      case Times:
        if (is.count == 2) said = "twice";
        else counted(text, sizeof text, is.count, "once", "times");
        break;
      case Side: said = is.right ? "right" : "left"; break;
      case Other: said = is.right ? "left" : "right"; break;
      case What: said = is.what; break;
    }
    out.append(said, strlen(said));
    p += size + 1;
  }
}

}  // namespace clover
