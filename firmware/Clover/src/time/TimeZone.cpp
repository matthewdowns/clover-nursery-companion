#include "TimeZone.h"
#include <ctype.h>
#include <string.h>

namespace clover {

namespace {

// A zone name: three or more letters, or anything in angle brackets such as <+0530>.
bool parseName(const char*& p, char* out, size_t size) {
  size_t n = 0;
  if (*p == '<') {
    ++p;
    while (*p && *p != '>') {
      if (n + 1 >= size || !(isalnum((unsigned char)*p) || *p == '+' || *p == '-')) return false;
      out[n++] = *p++;
    }
    if (*p++ != '>') return false;
  } else {
    while (isalpha((unsigned char)*p)) {
      if (n + 1 >= size) return false;
      out[n++] = *p++;
    }
  }
  out[n] = '\0';
  return n >= 3;
}

// [+|-]hh[:mm[:ss]], in seconds. Hours up to `maxHours`.
bool parseTime(const char*& p, int32_t& seconds, int32_t maxHours) {
  int32_t sign = 1;
  if (*p == '+' || *p == '-') sign = *p++ == '-' ? -1 : 1;
  int32_t parts[3] = {0, 0, 0};
  for (int i = 0; i < 3; ++i) {
    if (!isdigit((unsigned char)*p)) return false;
    int32_t v = 0;
    for (int digits = 0; isdigit((unsigned char)*p); ++digits) {
      if (digits == 3) return false;
      v = v * 10 + (*p++ - '0');
    }
    parts[i] = v;
    if (i > 0 && v > 59) return false;
    if (*p != ':' || i == 2) break;
    ++p;
  }
  if (parts[0] > maxHours) return false;
  seconds = sign * (parts[0] * 3600 + parts[1] * 60 + parts[2]);
  return true;
}

bool parseNumber(const char*& p, int32_t low, int32_t high, int32_t& out) {
  if (!isdigit((unsigned char)*p)) return false;
  int32_t v = 0;
  for (int digits = 0; isdigit((unsigned char)*p); ++digits) {
    if (digits == 3) return false;
    v = v * 10 + (*p++ - '0');
  }
  if (v < low || v > high) return false;
  out = v;
  return true;
}

bool leap(uint16_t year) { return (year % 4 == 0 && year % 100 != 0) || year % 400 == 0; }

uint8_t daysIn(uint8_t month, uint16_t year) {
  static const uint8_t days[12] = {31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
  return uint8_t(days[month - 1] + (month == 2 && leap(year) ? 1 : 0));
}

int64_t daysFromCivil(uint16_t year, uint8_t month, uint8_t day) {
  return int64_t(utcFromCivil({year, month, day, 0, 0, 0}) / 86400);
}

}  // namespace

bool TimeZone::parse(const char* posix) {
  TimeZone zone;
  const char* p = posix;
  if (!p || !parseName(p, zone.stdName_, sizeof zone.stdName_)) return false;
  int32_t west = 0;
  if (!parseTime(p, west, 24)) return false;
  zone.stdOffset_ = -west;
  if (*p) {
    if (!parseName(p, zone.dstName_, sizeof zone.dstName_)) return false;
    zone.hasDst_ = true;
    zone.dstOffset_ = zone.stdOffset_ + 3600;
    if (*p && *p != ',') {
      if (!parseTime(p, west, 24)) return false;
      zone.dstOffset_ = -west;
    }
    if (!*p) {
      // No rules given: the US rules, as most C libraries assume.
      zone.start_ = {'M', 0, 3, 2, 0, 7200};
      zone.end_ = {'M', 0, 11, 1, 0, 7200};
    } else {
      Rule* rules[2] = {&zone.start_, &zone.end_};
      for (Rule* rule : rules) {
        if (*p++ != ',') return false;
        int32_t a, b, c;
        if (*p == 'J') {
          ++p;
          if (!parseNumber(p, 1, 365, a)) return false;
          *rule = {'J', uint16_t(a), 0, 0, 0, 7200};
        } else if (*p == 'M') {
          ++p;
          if (!parseNumber(p, 1, 12, a) || *p++ != '.' || !parseNumber(p, 1, 5, b) || *p++ != '.' ||
              !parseNumber(p, 0, 6, c)) {
            return false;
          }
          *rule = {'M', 0, uint8_t(a), uint8_t(b), uint8_t(c), 7200};
        } else {
          if (!parseNumber(p, 0, 365, a)) return false;
          *rule = {'D', uint16_t(a), 0, 0, 0, 7200};
        }
        if (*p == '/') {
          ++p;
          if (!parseTime(p, rule->time, 167)) return false;
        }
      }
    }
  }
  if (*p) return false;
  *this = zone;
  return true;
}

int64_t TimeZone::transition(const Rule& rule, uint16_t year) {
  int64_t days;
  switch (rule.kind) {
    case 'J':
      days = daysFromCivil(year, 1, 1) + rule.day - 1 + (leap(year) && rule.day >= 60 ? 1 : 0);
      break;
    case 'D':
      days = daysFromCivil(year, 1, 1) + rule.day;
      break;
    default: {
      const int64_t first = daysFromCivil(year, rule.month, 1);
      const int firstWeekday = int((first + 4) % 7);  // 1970-01-01 was a Thursday.
      int day = 1 + (rule.weekday - firstWeekday + 7) % 7 + (rule.week - 1) * 7;
      while (day > daysIn(rule.month, year)) day -= 7;
      days = first + day - 1;
    }
  }
  return days * 86400 + rule.time;
}

int32_t TimeZone::offsetAt(uint32_t utc, bool* dst) const {
  bool summer = false;
  if (hasDst_) {
    const int64_t standard = int64_t(utc) + stdOffset_;
    const uint16_t year = civilFromUtc(uint32_t(standard < 0 ? 0 : standard)).year;
    // The change to summer time happens on standard time, and the change back on summer time.
    const int64_t start = transition(start_, year) - stdOffset_;
    const int64_t end = transition(end_, year) - dstOffset_;
    const int64_t t = utc;
    summer = start < end ? (t >= start && t < end) : !(t >= end && t < start);
  }
  if (dst) *dst = summer;
  return summer ? dstOffset_ : stdOffset_;
}

CivilTime TimeZone::local(uint32_t utc, bool* dst) const {
  const int64_t t = int64_t(utc) + offsetAt(utc, dst);
  return civilFromUtc(uint32_t(t < 0 ? 0 : t));
}

}  // namespace clover
