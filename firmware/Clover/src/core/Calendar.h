// UTC seconds since 1970 to and from a calendar date. Valid from 1970 to 2105.
// Pure logic, so host tests can check it.
#pragma once
#include <stdint.h>

namespace clover {

struct CivilTime {
  uint16_t year;
  uint8_t month;  // 1–12
  uint8_t day;    // 1–31
  uint8_t hour, minute, second;
};

uint32_t utcFromCivil(const CivilTime& civil);
CivilTime civilFromUtc(uint32_t utc);

}  // namespace clover
