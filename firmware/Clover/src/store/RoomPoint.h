// One moment of the room in 8 bytes, and the averages they're made from. Pure logic.
// A column with every bit set is missing: a gap in the graph, never a zero.
#pragma once
#include <math.h>
#include <stdint.h>

namespace clover {

constexpr uint8_t roomColumns = 6;

struct RoomColumn {
  const char* name;  // In the API
  uint8_t bits;
  uint8_t shift;
  uint8_t decimals;  // In the API
};

constexpr RoomColumn roomColumn[roomColumns] = {
    {"co2Ppm", 13, 0, 0},   {"temperatureC", 11, 13, 1}, {"humidityPercent", 8, 24, 1},
    {"vocIndex", 9, 32, 0}, {"noxIndex", 9, 41, 0},      {"lux", 12, 50, 1},
};

struct RoomPoint {
  uint64_t bits = ~uint64_t(0);

  bool empty() const { return bits == ~uint64_t(0); }

  bool get(uint8_t column, float& out) const {
    const uint32_t most = (1u << roomColumn[column].bits) - 1;
    const uint32_t raw = uint32_t(bits >> roomColumn[column].shift) & most;
    if (raw == most) return false;
    switch (column) {
      case 1: out = float(raw) / 10 - 40; break;       // −40 to 164.6 °C
      case 2: out = float(raw) / 2; break;             // Half a percent
      case 5: out = exp2f(float(raw) / 240) - 1; break;  // Within 0.3 %, up to 130,000 lux
      default: out = float(raw);
    }
    return true;
  }

  void set(uint8_t column, float value) {
    const uint32_t most = (1u << roomColumn[column].bits) - 1;
    float scaled = value;
    if (column == 1) scaled = (value + 40) * 10;
    if (column == 2) scaled = value * 2;
    if (column == 5) scaled = log2f(1 + (value > 0 ? value : 0)) * 240;
    if (!(scaled > 0)) scaled = 0;
    const uint32_t raw = scaled >= float(most - 1) ? most - 1 : uint32_t(scaled + 0.5f);
    bits = (bits & ~(uint64_t(most) << roomColumn[column].shift)) | uint64_t(raw) << roomColumn[column].shift;
  }
};

class RoomAverage {
 public:
  void add(uint8_t column, float value) {
    sum_[column] += value;
    ++count_[column];
  }
  void add(const RoomPoint& point) {
    float value;
    for (uint8_t c = 0; c < roomColumns; ++c) {
      if (point.get(c, value)) add(c, value);
    }
  }
  // The averages so far, and starts again.
  RoomPoint take() {
    RoomPoint point;
    for (uint8_t c = 0; c < roomColumns; ++c) {
      if (count_[c]) point.set(c, float(sum_[c] / count_[c]));
      sum_[c] = 0;
      count_[c] = 0;
    }
    return point;
  }

 private:
  double sum_[roomColumns] = {};
  uint32_t count_[roomColumns] = {};
};

}  // namespace clover
