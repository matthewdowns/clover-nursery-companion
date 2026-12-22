// The four sensor parts on the bus. Keeps the state store's part report current, logs each
// part's changes to the console, and tells the status light which part needs attention.
#pragma once
#include <Arduino.h>
#include "../bus/Bus.h"
#include "../Device.h"
#include "../core/StateStore.h"
#include "../status/StatusLight.h"
#include "Ds3231.h"
#include "Sgp41.h"
#include "Stcc4.h"
#include "Veml7700.h"

namespace clover {

class Sensors {
 public:
  Sensors(Bus& bus, StateStore& store)
      : bus_(bus),
        store_(store),
        pod_(store),
        voc_(store, pod_),
        light_(store, RoomLightConfig {device::darkLux, device::lightLux}),
        clock_(store) {}

  void begin(Print& log);
  void tick();

  // Lights (milestone 3) report the flowers' level, so light readings taken in their glow are ignored.
  void setFlowerLevel(uint8_t percentOfCap) { light_.setFlowerLevel(percentOfCap); }

  void setTemperatureOffset(float celsius) { pod_.setOffset(celsius); }
  void setRoomLux(float dark, float light) { light_.setRoomLux(dark, light); }
  // What the VOC index has learned about the room. See Sgp41.
  VocState vocState() const { return voc_.state(); }
  bool restoreVoc(const VocState& state) { return voc_.restore(state); }

  // The first faulty part, in the order of the status light's blinks.
  Part faultyPart() const;
  // The clock answers, but its oscillator stopped: a dead coin cell, or none through a power cut.
  bool clockLost() const;

  PartState state(SensorPart part) const { return driver(part).health().state(); }
  uint8_t lightRange() const { return light_.range(); }
  Room room() const { return light_.room(); }
  bool clockOk() const { return clock_.health().state() == PartState::Ok; }
  uint32_t clockReads() const { return clock_.reads(); }
  void rereadClock() { clock_.reread(); }
  void writeClock(uint32_t utc, uint32_t at) { clock_.write(utc, at); }
  static const char* describe(SensorPart part);

 private:
  const PartDriver& driver(SensorPart part) const;

  Bus& bus_;
  StateStore& store_;
  Print* log_ = nullptr;
  Stcc4 pod_;
  Sgp41 voc_;
  Veml7700 light_;
  Ds3231 clock_;
  PartReport reported_[sensorPartCount];
};

}  // namespace clover
