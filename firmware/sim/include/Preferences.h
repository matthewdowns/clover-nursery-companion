// A stand-in for Arduino-ESP32's Preferences: NVS in the simulated flash, which outlives restarts.
#pragma once
#include <Arduino.h>

class Preferences {
 public:
  bool begin(const char* name, bool readOnly = false, const char* partition_label = nullptr);
  void end();
  bool clear();
  bool remove(const char* key);
  bool isKey(const char* key);
  size_t putString(const char* key, const char* value);
  size_t getString(const char* key, char* value, size_t maxLen);

 private:
  std::string space_;
  bool open_ = false;
  bool readOnly_ = false;
};
