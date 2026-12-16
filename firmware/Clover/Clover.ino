// Clover v2 core firmware. Design: docs/v2/firmware.md.
// The loop never waits: every module takes a quick turn and returns.

#include "src/Version.h"
#include "src/board/Board.h"
#include "src/console/Console.h"
#include "src/core/Events.h"
#include "src/core/Health.h"
#include "src/power/SupplyMonitor.h"
#include "src/status/Button.h"
#include "src/status/StatusLight.h"

using namespace clover;

namespace {

constexpr uint32_t supplyEveryMs = 100;

Health health;
SupplyMonitor supply;
Button button;
StatusLight statusLight;
EventQueue<8> events;

uint32_t lastSupplySample = 0;

// `led <colour>` overrides the service light for a few seconds on the bench.
Rgb ledTest = colours::off;
uint32_t ledTestUntil = 0;
constexpr uint32_t ledTestMs = 5000;

StatusInputs currentInputs() {
  StatusInputs inputs;
  inputs.powerWeak = supply.state() == Supply::Weak;
  // Sensors, Wi-Fi, the clock and the hotspot report here from later milestones.
  return inputs;
}

const char* supplyName(Supply state) {
  switch (state) {
    case Supply::Unknown: return "not read yet";
    case Supply::Good: return "good";
    case Supply::Weak: return "weak";
    case Supply::Off: return "off (running from the board's own USB port)";
  }
  return "unknown";
}

void printUptime(Print& out) {
  const unsigned long s = millis() / 1000;
  out.printf("%lu d %02lu:%02lu:%02lu", s / 86400, s / 3600 % 24, s / 60 % 60, s % 60);
}

void cmdHelp(Print& out, const char*);

void cmdStatus(Print& out, const char*) {
  out.printf("Clover %s (%s)\n", version, milestone);
  out.print("Up ");
  printUptime(out);
  out.printf(", last reset: %s\n", health.resetReason());
  out.printf("Memory: heap %lu KB free, PSRAM %lu KB free\n", (unsigned long)(ESP.getFreeHeap() / 1024),
             (unsigned long)(ESP.getFreePsram() / 1024));
  out.printf("Loop: slowest %.2f ms\n", health.slowestLoopMicros() / 1000.0);
  out.printf("Supply: %.2f V, %s, LED cap %u %%\n", supply.millivolts() / 1000.0, supplyName(supply.state()),
             supply.capPercent());
  out.printf("Status light would show %s\n", describe(classify(currentInputs())));
  if (events.dropped()) out.printf("Events dropped: %lu\n", (unsigned long)events.dropped());
}

void cmdPower(Print& out, const char*) {
  out.printf("Supply %.2f V (%s), lowest %.2f V\n", supply.millivolts() / 1000.0, supplyName(supply.state()),
             supply.lowest() / 1000.0);
  out.printf("LED cap %u %% of the family cap\n", supply.capPercent());
  out.printf("Last reset: %s%s\n", health.resetReason(), health.afterBrownout() ? " (started at half cap)" : "");
}

void cmdLed(Print& out, const char* args) {
  struct Named {
    const char* name;
    Rgb colour;
  };
  static const Named named[] = {{"off", colours::off},     {"red", colours::red},     {"green", colours::green},
                                {"blue", colours::blue},   {"amber", colours::amber}, {"purple", colours::purple},
                                {"white", colours::white}};
  for (const Named& n : named) {
    if (strcmp(args, n.name) == 0) {
      ledTest = n.colour;
      ledTestUntil = millis() + ledTestMs;
      out.printf("Service light %s for 5 seconds.\n", n.name);
      return;
    }
  }
  out.println("Use: led off|red|green|blue|amber|purple|white");
}

void cmdButton(Print& out, const char*) {
  if (button.down()) {
    out.printf("Button down for %.1f s\n", button.heldFor(millis()) / 1000.0);
  } else {
    out.println("Button up");
  }
}

void cmdReboot(Print& out, const char*) {
  out.println("Restarting.");
  Serial.flush();
  ESP.restart();
}

const Console::Command commands[] = {
    {"help", "help                 this list", cmdHelp},
    {"status", "status               health summary", cmdStatus},
    {"power", "power                supply voltage and LED cap", cmdPower},
    {"led", "led <colour>         test the service light", cmdLed},
    {"button", "button               service button state", cmdButton},
    {"reboot", "reboot               restart the board", cmdReboot},
};
Console console(Serial, commands, sizeof commands / sizeof commands[0]);

void cmdHelp(Print& out, const char*) {
  out.println("Commands:");
  console.help(out);
}

void handleButton(uint32_t now) {
  switch (button.update(board::buttonDown(), now)) {
    case ButtonEvent::Press: events.push(Event::ShowStatus); break;
    case ButtonEvent::HoldStarted: statusLight.holding(now); break;
    case ButtonEvent::Held:
      statusLight.confirmed(now);
      events.push(Event::HotspotRequested);
      break;
    case ButtonEvent::HoldCancelled: statusLight.off(); break;
    case ButtonEvent::None: break;
  }
}

void handleEvents(uint32_t now) {
  for (Event event = events.pop(); event != Event::None; event = events.pop()) {
    switch (event) {
      case Event::ShowStatus: statusLight.show(now); break;
      case Event::HotspotRequested: Serial.println("Hotspot requested. The network arrives in milestone 5."); break;
      case Event::None: break;
    }
  }
}

}  // namespace

void setup() {
  Serial.begin(115200);  // USB CDC: never waits for a computer.
  board::begin();
  health.begin();
  const uint32_t now = millis();
  supply.begin(health.afterBrownout(), now);
  supply.sample(board::supplyPinMillivolts(), now, false);
  lastSupplySample = now;
  statusLight.boot(now);
  enableLoopWDT();  // A loop stuck for 5 s restarts the board.
  Serial.printf("Clover %s started after %s. Type help.\n", version, health.resetReason());
}

void loop() {
  const uint32_t started = micros();
  const uint32_t now = millis();

  if (now - lastSupplySample >= supplyEveryMs) {
    lastSupplySample = now;
    supply.sample(board::supplyPinMillivolts(), now, false);  // No lights until milestone 3.
  }

  handleButton(now);
  handleEvents(now);

  const bool testing = int32_t(ledTestUntil - now) > 0;
  board::showStatus(testing ? ledTest : statusLight.colour(currentInputs(), now));

  console.tick();
  health.loopTook(micros() - started);
}
