// What this board was told over USB about itself: its lights, its name and its setup hotspot. One image
// serves every Clover, so each board keeps its own, beside its Wi-Fi. What it was never told is the
// build's, from device.example.json.
//
// Read once, at the start, and in force until the next one. Only the main loop writes. Other tasks may
// read values(), which don't change once the loop runs.
#pragma once
#include <Arduino.h>
#include "../lights/Pipeline.h"
#include "../web/Json.h"

namespace clover {

class Fittings {
 public:
  // Any lower, and the estimate would let the lights draw far more than the cap says.
  static constexpr uint16_t leastChannelMilliamps = 10, mostChannelMilliamps = 60;
  static constexpr uint16_t leastCapMilliamps = 20;

  struct Values {
    bool lightsTold = false;  // Or they're the build's.
    lights::Fitted lights;
    char hostname[32] = "";
    char hotspotName[33] = "";
    char hotspotPassword[64] = "";
  };

  static Values defaults();
  // Takes one value by its place in device.example.json, such as "network" and "hostname". False, with `values` as it
  // was, if there's no such value or it can't be this one.
  static bool take(const char* section, const char* name, const Json& value, Values& values);
  // The members of "lights", for flash and for whoever asks
  static void write(JsonOut& out, const lights::Fitted& lights);

  void begin(Print& log);
  // A public image has no password for the hotspot, so each board makes one, once, and keeps it. Only when the
  // radio is on: before, the board's random numbers can be guessed.
  void makePassword(Print& log, uint32_t (*random)());

  const Values& values() const { return values_; }  // In force
  const Values& next() const { return next_; }      // From the next start
  bool waiting() const { return waiting_; }         // For a restart, since they differ
  // For the main loop, which holds the flash gate. False if flash wouldn't take it, and then nothing changes.
  bool save(const Values& wanted);

 private:
  Values values_;
  Values next_;
  bool waiting_ = false;
  char made_[16] = "";  // The password this board made
};

}  // namespace clover
