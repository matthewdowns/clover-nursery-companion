// The simulated SK6812 strip on D7. Each RMT frame is decoded bit by bit and its timing checked
// against the SK6812RGBW datasheet. A bad frame, or any frame sent while the LED supply is off,
// stops the simulation: on the bench either would show as a wrong colour or a flash.
// The strip has the example device's LEDs and channel order.
#include <Arduino.h>
#include "../Clover/src/Device.h"
#include "Sim.h"

using sim::world;

namespace {

constexpr uint8_t rmtMode = 0x80;  // The pin belongs to the RMT, not GPIO.

void fault(const std::string& why) {
  if (world().stripFault.empty()) world().stripFault = why;
}

// SK6812: a 0 is 0.3 µs high then 0.9 µs low; a 1 is 0.6 µs high then 0.6 µs low; each ±0.15 µs.
bool near(double ns, double target) { return ns >= target - 150 && ns <= target + 150; }

}  // namespace

bool rmtInit(int pin, rmt_ch_dir_t direction, rmt_reserve_memsize_t, uint32_t frequency_Hz) {
  if (pin != D7 || direction != RMT_TX_MODE || frequency_Hz == 0) return false;
  world().rmtStarted = true;
  world().rmtHz = frequency_Hz;
  world().mode[pin] = rmtMode;
  world().level[pin] = LOW;
  return true;
}

bool rmtSetEOT(int pin, uint8_t level) {
  if (pin != D7 || !world().rmtStarted) return false;
  if (level != LOW) fault("the LED data line would idle high between frames");
  return true;
}

bool rmtWrite(int pin, rmt_data_t* data, size_t symbols, uint32_t) {
  sim::World& w = world();
  if (pin != D7 || !w.rmtStarted) return false;
  if (w.supplyVolts < 1.0) {
    fault("a frame was sent while the LED supply was off");
    return true;
  }
  const size_t channels = clover::device::channelCount;
  if (symbols % (8 * channels)) {
    fault("a frame that isn't a whole number of LEDs");
    return true;
  }
  const double ns = 1e9 / w.rmtHz;
  const double before = sim::stripMilliamps();
  uint8_t bytes[sim::stripLength * 4] = {};
  const size_t length = symbols / 8 < sizeof bytes ? symbols / 8 : sizeof bytes;
  for (size_t i = 0; i < length * 8; ++i) {
    const rmt_data_t& s = data[i];
    const double high = s.duration0 * ns;
    const double low = s.duration1 * ns;
    bool one;
    if (!s.level0 || s.level1) {
      fault("a bit that doesn't start high and end low");
      return true;
    } else if (near(high, 600) && near(low, 600)) {
      one = true;
    } else if (near(high, 300) && near(low, 900)) {
      one = false;
    } else {
      fault("a bit outside the SK6812's timing: " + std::to_string(int(high)) + " ns high, " +
            std::to_string(int(low)) + " ns low");
      return true;
    }
    bytes[i / 8] = uint8_t(bytes[i / 8] << 1 | one);
  }
  // Each LED keeps the first data it sees and passes the rest on. Data past the last LED is lost.
  for (size_t led = 0; led < clover::device::ledCount && led < length / channels; ++led) {
    uint8_t values[4] = {};
    for (size_t c = 0; c < channels; ++c) values[clover::device::channelOrder[c]] = bytes[led * channels + c];
    w.strip[led] = {values[0], values[1], values[2], values[3]};
  }
  const double now = sim::stripMilliamps();
  if (now > w.stripPeakMilliamps) w.stripPeakMilliamps = now;
  if (now - before > w.stripStepMilliamps) w.stripStepMilliamps = now - before;
  return true;
}

namespace sim {

double stripMilliamps() {
  double steps = 0;
  for (const Led& led : world().strip) steps += double(led.r) + led.g + led.b + led.w;
  return steps * stripMilliampsPerChannel / 255.0;
}

void stripDark() {
  for (Led& led : world().strip) led = Led();
}

}  // namespace sim
