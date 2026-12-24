#include "Settings.h"
#include <Preferences.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "../Device.h"
#include "../core/FlashGate.h"
#include "../lights/Scenes.h"
#include "../time/TimeZone.h"

namespace clover {

namespace {

constexpr const char* space = "device";

constexpr SettingSpec specs[settingCount] = {
    {"quietStart", "quietStartMinute", 0, 1439, 0, nullptr},
    {"quietEnd", "quietEndMinute", 0, 1439, 0, nullptr},
    {"darkLux", "darkLux", 1, 10000, 1, nullptr},
    {"lightLux", "lightLux", 1, 10000, 1, nullptr},
    {"altitude", "altitudeM", -400, 5000, 0, nullptr},
    {"tempOffset", "temperatureOffsetC", -100, 100, 1, nullptr},
    {"nightLimit", "nightLimitPercent", 1, 7, 0, nullptr},  // More would hide the morning from the light sensor
    {"band", "wifiBand", 0, 2, 0, "auto|2.4|5"},
    {"airedAt", "airedAt", 0, 4000000000LL, 0, nullptr},
    {"nightLight", "nightLight", 0, 1, 0, "off|on"},
    {"nightLevel", "nightLightLevel", lights::Scenes::leastLevel, 100, 0, nullptr},
    {"feedingGlow", "feedingGlow", 0, 1, 0, "off|on"},
};

bool printable(const char* text) {
  for (; *text; ++text) {
    if (*text < 0x20 || *text > 0x7E) return false;
  }
  return true;
}

// Keeps a value only while it isn't the default. What flash holds already isn't written again.
bool put(Preferences& flash, const char* key, const char* value, bool standard) {
  const bool there = flash.isKey(key);
  if (standard) return !there || flash.remove(key);
  char held[64];
  if (there && flash.getString(key, held, sizeof held) && strcmp(held, value) == 0) return true;
  return flash.putString(key, value) == strlen(value);
}

bool putAll(Preferences& flash, const Settings::Values& wanted) {
  const Settings::Values standard = Settings::defaults();
  for (uint8_t i = 0; i < settingCount; ++i) {
    char text[24];
    snprintf(text, sizeof text, "%lld", (long long)wanted.number[i]);
    if (!put(flash, specs[i].key, text, wanted.number[i] == standard.number[i])) return false;
  }
  return put(flash, "zoneRule", wanted.zoneRule, strcmp(wanted.zoneRule, standard.zoneRule) == 0) &&
         put(flash, "zoneName", wanted.zoneName, !wanted.zoneName[0]);
}

}  // namespace

const SettingSpec& Settings::spec(uint8_t which) { return specs[which]; }

Settings::Values Settings::defaults() {
  Values values;
  values[Setting::QuietStartMinute] = device::quietStartMinute;
  values[Setting::QuietEndMinute] = device::quietEndMinute;
  values[Setting::DarkLux] = llround(device::darkLux * 10);
  values[Setting::LightLux] = llround(device::lightLux * 10);
  values[Setting::TemperatureOffsetC] = llround(device::temperatureOffsetC * 10);
  values[Setting::NightLimitPercent] = device::nightLimitPercent;
  values[Setting::NightLightLevel] = lights::Scenes::nightLevel;
  snprintf(values.zoneRule, sizeof values.zoneRule, "%s", device::posixTimezone);
  return values;
}

const char* Settings::wrong(const Values& values) {
  for (uint8_t i = 0; i < settingCount; ++i) {
    if (values.number[i] < specs[i].least || values.number[i] > specs[i].most) return specs[i].name;
  }
  if (values[Setting::DarkLux] >= values[Setting::LightLux]) return "darkLux";
  TimeZone zone;
  if (!zone.parse(values.zoneRule) || !printable(values.zoneRule) || !printable(values.zoneName)) return "zone";
  return nullptr;
}

void Settings::begin() {
  std::lock_guard<std::mutex> hold(lock_);
  values_ = defaults();
  Preferences flash;
  if (!flash.begin(space, true, partition)) return;
  // Each is checked by itself, so one bad value costs only itself.
  for (uint8_t i = 0; i < settingCount; ++i) {
    char text[24];
    if (!flash.isKey(specs[i].key) || !flash.getString(specs[i].key, text, sizeof text)) continue;
    const int64_t value = strtoll(text, nullptr, 10);
    if (value >= specs[i].least && value <= specs[i].most) values_.number[i] = value;
  }
  if (values_[Setting::DarkLux] >= values_[Setting::LightLux]) {  // A restart between the two writes
    values_[Setting::DarkLux] = defaults()[Setting::DarkLux];
    values_[Setting::LightLux] = defaults()[Setting::LightLux];
  }
  Values zone = values_;
  if (flash.isKey("zoneRule")) flash.getString("zoneRule", zone.zoneRule, sizeof zone.zoneRule);
  if (flash.isKey("zoneName")) flash.getString("zoneName", zone.zoneName, sizeof zone.zoneName);
  if (!wrong(zone)) values_ = zone;
  flash.end();
}

Settings::Values Settings::values() const {
  std::lock_guard<std::mutex> hold(lock_);
  return values_;
}

bool Settings::save(const Values& wanted) {
  std::lock_guard<std::mutex> burst(flashGate());
  return saveInLoop(wanted);
}

bool Settings::saveInLoop(const Values& wanted) {
  Preferences flash;
  if (!flash.begin(space, false, partition)) return false;
  const bool ok = putAll(flash, wanted);
  // Part of a refused change mustn't turn up after a restart.
  if (!ok) putAll(flash, values());
  flash.end();
  if (!ok) return false;
  {
    std::lock_guard<std::mutex> hold(lock_);
    values_ = wanted;
  }
  ++version_;
  return true;
}

}  // namespace clover
