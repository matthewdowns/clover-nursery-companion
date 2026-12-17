// Clover v2 core firmware. Design: docs/v2/firmware.md.
// The loop never waits: every module takes a quick turn and returns.

#include "src/Version.h"
#include "src/board/Board.h"
#include "src/bus/Bus.h"
#include "src/console/Console.h"
#include "src/core/Calendar.h"
#include "src/core/Events.h"
#include "src/core/Health.h"
#include "src/core/StateStore.h"
#include "src/power/SupplyMonitor.h"
#include "src/sensors/Parts.h"
#include "src/sensors/Sensors.h"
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
StateStore store;
Bus bus;
Sensors sensors(bus, store);

uint32_t lastSupplySample = 0;

// `led <colour>` overrides the service light for a few seconds on the bench.
Rgb ledTest = colours::off;
uint32_t ledTestUntil = 0;
constexpr uint32_t ledTestMs = 5000;

StatusInputs currentInputs() {
  StatusInputs inputs;
  inputs.powerWeak = supply.state() == Supply::Weak;
  inputs.faultyPart = sensors.faultyPart();
  inputs.clockProblem = sensors.clockLost();
  // Wi-Fi and the hotspot report here from milestone 5.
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

const char* const partNames[sensorPartCount] = {"pod", "VOC", "light", "clock"};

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
  out.print("Parts:");
  const Readings readings = store.snapshot();
  for (uint8_t i = 0; i < sensorPartCount; ++i) {
    const PartReport& part = readings.parts[i];
    out.printf("%s %s %s", i ? "," : "", partNames[i], partStateName(part.state));
    if (part.errors) out.printf(" (%lu error%s)", (unsigned long)part.errors, part.errors == 1 ? "" : "s");
  }
  out.println(sensors.clockLost() ? ", clock lost its time" : "");
  if (bus.stuck()) out.println("Sensor bus: stuck, SDA held low");
  const StatusInputs inputs = currentInputs();
  out.printf("Status light would show %s", describe(classify(inputs)));
  if (classify(inputs) == Status::SensorFault) {
    out.printf(" (%u blink%s: %s)", unsigned(inputs.faultyPart), inputs.faultyPart == Part::Pod ? "" : "s",
               partNames[uint8_t(inputs.faultyPart) - 1]);
  }
  out.println();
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

void cmdI2c(Print& out, const char* args) {
  if (strcmp(args, "scan") != 0) {
    out.println("Use: i2c scan");
    return;
  }
  if (bus.scanning()) {
    out.println("A scan is already running.");
    return;
  }
  out.println("Scanning the sensor bus.");
  bus.scan(out);
}

// One reading: its value, how far to trust it, and its age.
void printReading(Print& out, const char* label, const Reading& reading, const char* format, uint32_t now) {
  out.printf("  %-12s", label);
  if (reading.quality == Quality::Missing) {
    out.println("--");
    return;
  }
  out.printf(format, reading.value);
  out.printf(" (%s, %lu s ago)\n", qualityName(reading.quality), (unsigned long)((now - reading.at) / 1000));
}

void printPart(Print& out, SensorPart part, const Readings& readings) {
  const PartReport& report = readings.parts[uint8_t(part)];
  out.printf("%s: %s", Sensors::describe(part), partStateName(report.state));
  if (report.errors) {
    out.printf(", %lu error%s since boot", (unsigned long)report.errors, report.errors == 1 ? "" : "s");
  }
  out.println();
}

void cmdSensors(Print& out, const char*) {
  const uint32_t now = millis();
  const Readings r = store.snapshot();
  printPart(out, SensorPart::Pod, r);
  printReading(out, "CO2", r.co2, "%.0f ppm", now);
  printReading(out, "Temperature", r.temperature, "%.1f C", now);
  printReading(out, "Humidity", r.humidity, "%.1f %%", now);
  printPart(out, SensorPart::Voc, r);
  printReading(out, "VOC index", r.vocIndex, "%.0f", now);
  printReading(out, "NOx index", r.noxIndex, "%.0f", now);
  if (r.vocIndex.quality == Quality::Reduced) out.println("  Reduced accuracy: no temperature and humidity, so 25 C and 50 % are assumed.");
  printPart(out, SensorPart::Light, r);
  printReading(out, "Light", r.lux, "%.1f lx", now);
  if (sensors.state(SensorPart::Light) == PartState::Ok) out.printf("  Range       %s\n", veml7700::rangeName(sensors.lightRange()));
  out.printf("  Room        %s\n", roomName(r.room));
  printPart(out, SensorPart::Clock, r);
  if (!r.clock.read) {
    out.println("  Time        --");
  } else if (!r.clock.valid) {
    out.println("  Time        lost: the clock stopped, so its coin cell is dead or missing");
  } else {
    const CivilTime t = civilFromUtc(r.clock.utc + (now - r.clock.at) / 1000);
    out.printf("  Time        %04u-%02u-%02u %02u:%02u:%02u UTC\n", t.year, t.month, t.day, t.hour, t.minute, t.second);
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
    {"i2c", "i2c scan             list the addresses that answer on the sensor bus", cmdI2c},
    {"sensors", "sensors              latest readings, with how far to trust them", cmdSensors},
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
  bus.begin(Serial);
  sensors.begin(Serial);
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

  bus.tick(now);  // One sensor part's turn, at most one short transaction.
  sensors.tick();
  handleButton(now);
  handleEvents(now);

  const bool testing = int32_t(ledTestUntil - now) > 0;
  board::showStatus(testing ? ledTest : statusLight.colour(currentInputs(), now));

  console.tick();
  health.loopTook(micros() - started);
}
