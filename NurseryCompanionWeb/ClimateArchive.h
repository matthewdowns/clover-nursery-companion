#pragma once

#include <LittleFS.h>

constexpr size_t climateCapacity = 144;
constexpr int16_t noClimateReading = INT16_MIN;

struct ClimatePoint {
  uint32_t seconds;
  int16_t temperature;
  int16_t humidity;
};
static_assert(sizeof(ClimatePoint) == 8, "Unexpected room-trend record layout.");

class ClimateArchive {
 public:
  bool begin(bool mounted) {
    mounted_ = healthy_ = mounted;
    if (!mounted || !LittleFS.exists(path_)) return mounted;
    File file = LittleFS.open(path_, "r");
    if (!file || file.size() % sizeof(ClimatePoint) || file.size() / sizeof(ClimatePoint) > climateCapacity) {
      mounted_ = healthy_ = false;
      return false;
    }
    const size_t count = file.size() / sizeof(ClimatePoint);
    for (size_t index = 0; index < count; ++index) {
      ClimatePoint point{};
      if (!read(file, point) || point.seconds <= latest() || !valid(point)) {
        start_ = count_ = 0;
        mounted_ = healthy_ = false;
        return false;
      }
      add(point);
    }
    pending_ = 0;
    return true;
  }

  size_t size() const { return count_; }
  static bool eraseStored() {
    return (!LittleFS.exists(path_) || LittleFS.remove(path_)) &&
        (!LittleFS.exists(temporary_) || LittleFS.remove(temporary_));
  }
  bool healthy() const { return healthy_; }
  uint32_t latest() const { return count_ ? at(count_ - 1).seconds : 0; }
  const ClimatePoint& at(size_t index) const { return points_[(start_ + index) % climateCapacity]; }

  bool add(const ClimatePoint& point) {
    if (point.seconds <= latest()) return false;
    points_[(start_ + count_) % climateCapacity] = point;
    if (count_ == climateCapacity) start_ = (start_ + 1) % climateCapacity;
    else ++count_;
    ++pending_;
    return true;
  }

  void checkpoint() {
    // Save the first new point promptly, then batch each three 10-minute samples.
    if (!mounted_ || !pending_ || (savedThisBoot_ && pending_ < 3)) return;
    healthy_ = rewrite();
    if (healthy_) {
      pending_ = 0;
      savedThisBoot_ = true;
    }
  }

 private:
  static constexpr char path_[] = "/room-trends.v1";
  static constexpr char temporary_[] = "/room-trends.tmp";
  ClimatePoint points_[climateCapacity]{};
  size_t start_ = 0;
  size_t count_ = 0;
  size_t pending_ = 0;
  bool mounted_ = false;
  bool healthy_ = false;
  bool savedThisBoot_ = false;

  static bool valid(const ClimatePoint& point) {
    if (point.temperature == noClimateReading) return point.humidity == noClimateReading;
    return point.temperature >= -400 && point.temperature <= 850 && point.humidity >= 0 && point.humidity <= 1000;
  }

  static bool read(File& file, ClimatePoint& point) {
    return file.read(reinterpret_cast<uint8_t*>(&point), sizeof(point)) == sizeof(point);
  }

  bool rewrite() {
    File target = LittleFS.open(temporary_, "w");
    if (!target) return false;
    for (size_t index = 0; index < count_; ++index) {
      const auto& point = at(index);
      if (target.write(reinterpret_cast<const uint8_t*>(&point), sizeof(point)) != sizeof(point)) return false;
    }
    target.close();
    File verify = LittleFS.open(temporary_, "r");
    if (!verify || verify.size() != count_ * sizeof(ClimatePoint)) return false;
    for (size_t index = 0; index < count_; ++index) {
      ClimatePoint point{};
      if (!read(verify, point) || memcmp(&point, &at(index), sizeof(point)) != 0) return false;
    }
    verify.close();
    return LittleFS.rename(temporary_, path_);
  }
};
