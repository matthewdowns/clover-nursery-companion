#include "Calendar.h"

namespace clover {

// Howard Hinnant's days-from-civil algorithms, for dates from 1970 on.
uint32_t utcFromCivil(const CivilTime& c) {
  const int32_t y = int32_t(c.year) - (c.month <= 2 ? 1 : 0);
  const uint32_t era = uint32_t(y) / 400;
  const uint32_t yoe = uint32_t(y) - era * 400;
  const uint32_t doy = (153 * (c.month > 2 ? c.month - 3 : c.month + 9) + 2) / 5 + c.day - 1;
  const uint32_t doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
  const uint32_t days = era * 146097 + doe - 719468;
  return days * 86400 + uint32_t(c.hour) * 3600 + uint32_t(c.minute) * 60 + c.second;
}

CivilTime civilFromUtc(uint32_t utc) {
  CivilTime c {};
  const uint32_t z = utc / 86400 + 719468;
  const uint32_t rest = utc % 86400;
  const uint32_t era = z / 146097;
  const uint32_t doe = z - era * 146097;
  const uint32_t yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
  const uint32_t doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
  const uint32_t mp = (5 * doy + 2) / 153;
  c.day = uint8_t(doy - (153 * mp + 2) / 5 + 1);
  c.month = uint8_t(mp < 10 ? mp + 3 : mp - 9);
  c.year = uint16_t(yoe + era * 400 + (c.month <= 2 ? 1 : 0));
  c.hour = uint8_t(rest / 3600);
  c.minute = uint8_t(rest / 60 % 60);
  c.second = uint8_t(rest % 60);
  return c;
}

}  // namespace clover
