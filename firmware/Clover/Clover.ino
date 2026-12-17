// Clover v2 core firmware. Design: docs/v2/firmware.md.
// The loop never waits: every module takes a quick turn and returns.

#include "src/Version.h"
#include "src/board/Board.h"
#include "src/board/Pins.h"
#include "src/bus/Bus.h"
#include "src/console/Console.h"
#include "src/core/Calendar.h"
#include "src/core/Events.h"
#include "src/core/Health.h"
#include "src/core/StateStore.h"
#include "src/lights/Lights.h"
#include "src/net/Network.h"
#include "src/power/SupplyMonitor.h"
#include "src/sensors/Parts.h"
#include "src/sensors/Sensors.h"
#include "src/status/Button.h"
#include "src/status/StatusLight.h"
#include "src/time/TimeService.h"
#include "src/update/Updates.h"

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
Lights flowers;
TimeService timeService(sensors, store);
Network network;
Updates updates;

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
  inputs.hotspot = network.hotspot();
  inputs.wifiProblem = network.problem(millis());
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

void printUtc(Print& out, uint32_t utc) {
  const CivilTime t = civilFromUtc(utc);
  out.printf("%04u-%02u-%02u %02u:%02u:%02u UTC", t.year, t.month, t.day, t.hour, t.minute, t.second);
}

void printTimeLine(Print& out, const char* label) {
  out.print(label);
  const TimeKeeper& keeper = timeService.keeper();
  if (keeper.known()) {
    printUtc(out, keeper.utc(millis()));
    out.printf(", %s\n", timeQualityName(keeper.quality()));
  } else {
    out.println("unknown");
  }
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
  network.printStatus(out, millis());
  printTimeLine(out, "Time: ");
  out.printf("Flowers: %s, about %u mA\n", lights::sceneName(flowers.scenes().scene()),
             flowers.lit() ? flowers.rendered().milliamps : 0);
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
  out.printf("LED cap %u %% of the family cap: %u of %u mA\n", supply.capPercent(), flowers.capInForce(),
             flowers.layout().capMilliamps);
  out.printf("Flowers draw about %u mA\n", flowers.lit() ? flowers.rendered().milliamps : 0);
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

// Reads "<r> <g> <b> <w>", each 0–255.
bool parseColour(const char* text, lights::Rgbw& colour) {
  int v[4];
  char extra;
  if (sscanf(text, "%d %d %d %d %c", &v[0], &v[1], &v[2], &v[3], &extra) != 4) return false;
  for (int x : v) {
    if (x < 0 || x > 255) return false;
  }
  colour = {uint8_t(v[0]), uint8_t(v[1]), uint8_t(v[2]), uint8_t(v[3])};
  return true;
}

void printLights(Print& out) {
  const lights::Rendered& r = flowers.rendered();
  const lights::Layout& layout = flowers.layout();
  out.printf("Scene: %s\n", lights::sceneName(flowers.scenes().scene()));
  uint8_t led = 0;
  for (uint8_t p = 0; p < layout.plateCount; ++p) {
    const lights::Rgbw& c = r.frame.led[led];
    out.printf("  Plate %u: rgbw(%u, %u, %u, %u) on %u LED%s\n", p + 1, c.r, c.g, c.b, c.w, layout.ledsOnPlate[p],
               layout.ledsOnPlate[p] == 1 ? "" : "s");
    led += layout.ledsOnPlate[p];
  }
  out.printf("About %u mA, cap in force %u mA (%u %% of the family cap of %u mA)\n", r.milliamps, flowers.capInForce(),
             supply.capPercent(), layout.capMilliamps);
  if (r.nightLimited) {
    const bool dark = sensors.room() == Room::Dark;
    out.printf("Held to the night limit, %u %% of the cap: %s\n", layout.nightLimitPercent,
               dark ? "the room is dark" : "quiet hours");
  }
  if (r.capped) out.println("Held to the cap.");
  if (!flowers.live()) out.println("The LED supply is off, so nothing is sent.");
  if (!flowers.ready()) out.println("The LED output didn't start.");
}

void cmdLights(Print& out, const char* args) {
  char word[12] = "";
  int consumed = 0;
  sscanf(args, "%11s %n", word, &consumed);
  const char* rest = args + consumed;
  lights::Rgbw colour;
  lights::Scenes& scenes = flowers.scenes();
  if (!*word) {
    printLights(out);
  } else if (strcmp(word, "off") == 0) {
    scenes.off();
    out.println("Flowers fading off.");
  } else if (strcmp(word, "night") == 0) {
    scenes.night();
    out.println("Night light.");
  } else if (strcmp(word, "test") == 0) {
    scenes.test(millis());
    out.printf("Testing each plate in turn: red, green, blue, white. Then all at full for %lu s.\n",
               (unsigned long)(lights::Scenes::testFullMs / 1000));
  } else if (strcmp(word, "colour") == 0 && parseColour(rest, colour)) {
    scenes.steady(colour);
    out.println("Steady colour.");
  } else if (strcmp(word, "breathe") == 0 && parseColour(rest, colour)) {
    scenes.breathe(colour);
    out.println("Slow breathing.");
  } else if (strcmp(word, "set") == 0) {
    int plate = 0;
    int skip = 0;
    lights::Rgbw showing[lights::maxPlates];
    flowers.showing(showing);
    if (sscanf(rest, "%d %n", &plate, &skip) == 1 && parseColour(rest + skip, colour) &&
        scenes.set(uint8_t(plate - 1), colour, showing)) {
      out.printf("Plate %d set.\n", plate);
    } else {
      out.printf("Use: lights set <plate 1-%u> <r> <g> <b> <w>, each 0-255\n", flowers.layout().plateCount);
    }
  } else {
    out.println("Use: lights [off|night|test|colour <r> <g> <b> <w>|breathe <r> <g> <b> <w>|set <plate> <r> <g> <b> <w>]");
  }
}

void cmdTime(Print& out, const char* args) {
  const uint32_t now = millis();
  if (strncmp(args, "set ", 4) == 0) {
    unsigned year, month, day, hour, minute, second;
    char zulu = 0;
    char extra;
    const int got = sscanf(args + 4, "%4u-%2u-%2u%*[T ]%2u:%2u:%2u%c %c", &year, &month, &day, &hour, &minute,
                           &second, &zulu, &extra);
    if (got != 7 || zulu != 'Z' || year < 2024 || year > 2105 || month < 1 || month > 12 || day < 1 || day > 31 ||
        hour > 23 || minute > 59 || second > 59) {
      out.println("Use: time set YYYY-MM-DDTHH:MM:SSZ, in UTC");
      return;
    }
    const uint32_t utc = utcFromCivil({uint16_t(year), uint8_t(month), uint8_t(day), uint8_t(hour), uint8_t(minute),
                                       uint8_t(second)});
    if (timeService.fromPhone(utc, now)) {
      out.println("Time set, as a phone would set it.");
    } else {
      out.printf("Kept the time %s: a phone's time doesn't replace it.\n", timeQualityName(timeService.keeper().quality()));
    }
    return;
  }
  if (*args) {
    out.println("Use: time, or time set YYYY-MM-DDTHH:MM:SSZ");
    return;
  }
  printTimeLine(out, "Time:   ");
  const TimeKeeper& keeper = timeService.keeper();
  if (keeper.known()) {
    bool dst = false;
    const uint32_t utc = keeper.utc(now);
    const CivilTime local = timeService.zone().local(utc, &dst);
    const int32_t offset = timeService.zone().offsetAt(utc);
    out.printf("Local:  %04u-%02u-%02u %02u:%02u:%02u %s (UTC%+ld:%02ld)\n", local.year, local.month, local.day,
               local.hour, local.minute, local.second, timeService.zone().name(dst), (long)(offset / 3600),
               (long)(labs(offset) / 60 % 60));
  }
  out.printf("Zone:   %s\n", device::posixTimezone);
  const QuietHours& quiet = timeService.quietHours();
  out.printf("Quiet:  %02u:%02u to %02u:%02u local%s\n", quiet.startMinute / 60, quiet.startMinute % 60,
             quiet.endMinute / 60, quiet.endMinute % 60, timeService.quiet(now) ? ", now" : "");
  const ClockReading reading = store.snapshot().clock;
  out.print("Clock:  ");
  if (!sensors.clockOk() || !reading.read) {
    out.println("not answering");
  } else if (!reading.valid) {
    out.println("lost its time");
  } else {
    const uint32_t clockNow = reading.utc + (now - reading.at) / 1000;
    printUtc(out, clockNow);
    // Compared at the moment it was read, so rounding can't show a second that isn't there.
    if (keeper.known()) out.printf(", %ld s from the time in use", (long)(int64_t(reading.utc) - keeper.utcAt(reading.at)));
    out.println();
  }
}

// Reads one word, or a "quoted phrase", and moves past it and the spaces after.
bool takeWord(const char*& p, char* out, size_t size) {
  size_t n = 0;
  const char end = *p == '"' ? '"' : ' ';
  if (end == '"') ++p;
  while (*p && *p != end) {
    if (n + 1 >= size) return false;
    out[n++] = *p++;
  }
  if (end == '"' && *p++ != '"') return false;
  out[n] = '\0';
  while (*p == ' ') ++p;
  return n > 0;
}

void cmdWifi(Print& out, const char* args) {
  if (!*args) {
    network.printStatus(out, millis());
  } else if (strncmp(args, "set ", 4) == 0) {
    const char* p = args + 4;
    char ssid[Network::ssidMax + 1];
    char password[Network::passwordMax + 2] = "";
    const char* why = "";
    bool ok = takeWord(p, ssid, sizeof ssid);
    if (ok && *p == '"') {
      // Quoted, a password keeps every space, even at either end.
      const char* end = strrchr(p + 1, '"');
      const size_t length = end ? size_t(end - p - 1) : 0;
      ok = end && end[1] == '\0' && length < sizeof password;
      if (ok) memcpy(password, p + 1, length);
      if (ok) password[length] = '\0';
    } else if (ok) {
      ok = strlen(p) < sizeof password;
      if (ok) strcpy(password, p);
    }
    if (!ok) {
      out.println("Use: wifi set <network> <password>. Quote a name or password with spaces in it.");
    } else if (network.save(ssid, password, why)) {
      out.printf("Saved %s. Joining it.\n", ssid);
    } else {
      out.printf("Not saved: %s.\n", why);
    }
  } else if (strcmp(args, "forget") == 0) {
    network.forget();
    out.println("Home network forgotten. The setup hotspot starts.");
  } else if (strcmp(args, "scan") == 0) {
    out.println(network.scan(out) ? "Scanning." : "Can't scan now: wait for the last scan, or for the hotspot to close.");
  } else {
    out.println("Use: wifi, wifi set <network> <password>, wifi forget or wifi scan");
  }
}

void cmdHotspot(Print& out, const char*) {
  network.startHotspot();
  out.println("Starting the setup hotspot.");
}

void cmdKey(Print& out, const char* args) {
  if (!*args) {
    out.println(updates.hasKey() ? "An update key is set." : "No update key: updates over Wi-Fi are refused.");
  } else if (strncmp(args, "set ", 4) == 0) {
    out.println(updates.setKey(args + 4) ? "Update key saved." : "Use: key set <64 hex digits>");
  } else {
    out.println("Use: key, or key set <64 hex digits>");
  }
}

void cmdUpdate(Print& out, const char*) { updates.printStatus(out, millis()); }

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
    {"lights", "lights               what the flowers show; also off, night, test,\n"
               "                       colour <r> <g> <b> <w>, breathe <r> <g> <b> <w>,\n"
               "                       set <plate> <r> <g> <b> <w>",
     cmdLights},
    {"time", "time                 the time, its source, local time and quiet hours;\n"
             "                       time set YYYY-MM-DDTHH:MM:SSZ sets it as a phone would",
     cmdTime},
    {"wifi", "wifi                 Wi-Fi state; also set <network> <password>, forget, scan", cmdWifi},
    {"hotspot", "hotspot              start the setup hotspot", cmdHotspot},
    {"key", "key                  whether an update key is set; key set <hex> stores one", cmdKey},
    {"update", "update               the running firmware, its trial, and updates over Wi-Fi", cmdUpdate},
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
      case Event::HotspotRequested: network.startHotspot(); break;
      case Event::None: break;
    }
  }
}

}  // namespace

// The core marks a new image good at boot unless this says the sketch will decide. Updates does,
// after its trial.
extern "C" bool verifyRollbackLater() { return true; }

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
  timeService.begin(Serial);
  network.begin(Serial);
  updates.begin(Serial, now);
  updates.serve();
  const bool started = flowers.begin(pins::ledData, [] { return SupplyMonitor::supplyFromPin(board::supplyPinMillivolts()); });
  if (!started) Serial.println("The LED output didn't start. The flowers stay dark.");
  enableLoopWDT();  // A loop stuck for 5 s restarts the board.
  Serial.printf("Clover %s started after %s. Type help.\n", version, health.resetReason());
}

void loop() {
  const uint32_t started = micros();
  const uint32_t now = millis();

  if (now - lastSupplySample >= supplyEveryMs) {
    lastSupplySample = now;
    supply.sample(board::supplyPinMillivolts(), now, flowers.lit());
  }
  network.tick(now);
  updates.tick(now, !network.saved() || network.connected());
  if (network.joined()) timeService.ntp().start();
  timeService.tick(now);
  flowers.tick(now, {supply.state(), supply.capPercent(), sensors.room() == Room::Dark || timeService.quiet(now)});
  sensors.setFlowerLevel(flowers.levelPercent());

  bus.tick(now);  // One sensor part's turn, at most one short transaction.
  sensors.tick();
  handleButton(now);
  handleEvents(now);

  const bool testing = int32_t(ledTestUntil - now) > 0;
  board::showStatus(testing ? ledTest : statusLight.colour(currentInputs(), now));

  console.tick();
  health.loopTook(micros() - started);
}
