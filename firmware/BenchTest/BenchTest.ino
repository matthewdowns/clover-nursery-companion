// *** WARNING: A BENCH TEST, NOT CLOVER'S FIRMWARE. ***
// It can force every LED fully on, past the 150 mA cap, to check the fuse and the charger. Use it on the
// bench, stay with it, and never leave it on a Clover in use. Go back with `python3 tools/v2.py upload`.
// How to run each check: docs/v2/wiring.md#bench-checks.
//
// Build it with `python3 tools/v2.py bench`, not from the Arduino IDE. A sketch can only include files in
// its own folder, so v2.py copies this one to build/ and puts Clover's own files beside it: the pins, the
// device settings, the LED driver, the pipeline with the cap, the supply reading and Wi-Fi. Nothing is
// written down twice. The copied partition table keeps Clover's records and saved Wi-Fi in place.

#include <WiFi.h>
#include "src/Bench.h"
#include "src/WifiConsole.h"
#include "src/board/Board.h"
#include "src/board/Pins.h"
#include "src/core/Health.h"
#include "src/lights/LedStrip.h"
#include "src/net/Network.h"
#include "src/store/Fittings.h"

using namespace clover;

namespace {

constexpr uint32_t sampleEveryMs = 10;

Fittings fittings;
lights::LedStrip strip;
clover::Network network;  // Not the core's own Network object
WifiConsole wifiConsole;
Traffic traffic;
Health health;
uint32_t lastSample = 0;

class XiaoBoard : public BenchBoard {
 public:
  void say(const char* text) override {
    Serial.print(text);
    wifiConsole.write(text);
  }
  bool show(const lights::Frame& frame) override { return strip.send(frame); }
  Link link() override {
    if (!network.connected()) return Link::None;
    return WiFi.getBand() == WIFI_BAND_5G ? Link::On5 : Link::On24;
  }
  void band(Link only) override {
    network.setBand(only == Link::On5 ? Band::Only5 : only == Link::On24 ? Band::Only24 : Band::Auto);
    WiFi.disconnect(false);  // The network module joins again by itself.
  }
  uint32_t sentKilobytes() override { return traffic.kilobytes(); }
} xiao;

Bench bench(xiao, fittings.values().lights);

}  // namespace

void setup() {
  Serial.begin(115200);  // USB CDC: never waits for a computer.
  board::begin();
  health.begin();
  // Dark before anything else: the LEDs may still hold a run's colour from before a restart.
  fittings.begin(Serial);
  if (!strip.begin(pins::ledData, fittings.values().lights.byteOrder)) Serial.println("The LED output didn't start.");
  bench.begin(health.resetReason(), millis());
  network.begin(Serial, fittings.values());
  if (!wifiConsole.begin()) Serial.println("The Wi-Fi console didn't start. Use USB.");
  enableLoopWDT();  // A loop stuck for 5 s restarts the board, and setup() turns the lights off.
}

void loop() {
  const uint32_t now = millis();
  if (now - lastSample >= sampleEveryMs) {
    lastSample = now;
    bench.sample(board::supplyPinMillivolts(), now);
  }
  bench.tick(now);
  if (board::buttonDown()) bench.stop("the Boot button was pressed", now);

  if (Serial.available() > 0) bench.key(From::Usb, char(Serial.read()), now);
  if (wifiConsole.accepted(now)) bench.greet();
  const int typed = wifiConsole.read(now);
  if (typed >= 0) bench.key(From::Wifi, char(typed), now);
  if (wifiConsole.gone(now)) bench.wifiGone(now);

  network.tick(now);
  if (bench.traffic() && network.connected()) traffic.send(uint32_t(WiFi.gatewayIP()));
  delay(1);
}
