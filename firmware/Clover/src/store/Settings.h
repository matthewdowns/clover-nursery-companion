// This board's own settings, in the `settings` partition, one key for each. The defaults come from
// device.example.json and live in code: only what a parent changed is stored, so a new default reaches
// everyone who never touched it.
//
// Any task may take a copy. The main loop applies new values when version() moves.
#pragma once
#include <stdint.h>
#include <atomic>
#include <mutex>

namespace clover {

enum class Setting : uint8_t {
  QuietStartMinute,
  QuietEndMinute,
  DarkLux,
  LightLux,
  AltitudeM,
  TemperatureOffsetC,
  NightLimitPercent,
  WifiBand,
  AiredAt,
  NightLight,
  NightLightLevel,
  FeedingGlow,
};
constexpr uint8_t settingCount = 12;

struct SettingSpec {
  const char* key;  // In flash. Its meaning never changes.
  const char* name;  // In the API
  int64_t least;
  int64_t most;
  uint8_t decimals;     // Of the stored whole number, how many digits come after the point
  const char* choices;  // "a|b|c", stored as its place in the list, or nullptr
};

class Settings {
 public:
  static constexpr const char* partition = "settings";

  struct Values {
    int64_t number[settingCount] = {};
    char zoneName[48] = "";  // Such as Europe/London, for the app to show
    char zoneRule[64] = "";  // The same zone as a POSIX rule, which is what Clover works from

    int64_t operator[](Setting which) const { return number[uint8_t(which)]; }
    int64_t& operator[](Setting which) { return number[uint8_t(which)]; }
  };

  static const SettingSpec& spec(uint8_t which);
  static Values defaults();
  // The API's name for the first value that can't be used, or nullptr.
  static const char* wrong(const Values& values);

  void begin();
  Values values() const;
  uint32_t version() const { return version_; }
  // Stores what changed. False if flash wouldn't take it, and then nothing changes until a restart.
  bool save(const Values& wanted);
  // The same, for the main loop, which holds the flash gate already.
  bool saveInLoop(const Values& wanted);

 private:
  mutable std::mutex lock_;
  Values values_ = defaults();
  std::atomic<uint32_t> version_ {1};
};

}  // namespace clover
