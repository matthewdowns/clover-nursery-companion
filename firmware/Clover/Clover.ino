// Clover v2 core firmware. Design: docs/v2/firmware.md.
// The loop never waits: every module takes a quick turn and returns. The one exception is a write to
// flash, which stops all code for a few hundredths of a second (src/core/FlashGate.h).

#include <esp_random.h>
#include "src/Version.h"
#include "src/board/Board.h"
#include "src/board/Pins.h"
#include "src/bus/Bus.h"
#include "src/console/Console.h"
#include "src/core/Calendar.h"
#include "src/core/Events.h"
#include "src/core/FlashGate.h"
#include "src/core/Health.h"
#include "src/core/StateStore.h"
#include "src/core/Stuffy.h"
#include "src/lights/Lights.h"
#include "src/net/Network.h"
#include "src/power/SupplyMonitor.h"
#include "src/sensors/Parts.h"
#include "src/sensors/Sensors.h"
#include "src/status/Button.h"
#include "src/status/StatusLight.h"
#include "src/store/CareLog.h"
#include "src/store/Fittings.h"
#include "src/store/Flash.h"
#include "src/store/RoomHistory.h"
#include "src/store/Settings.h"
#include "src/store/StoreTask.h"
#include "src/store/VocSave.h"
#include "src/time/TimeService.h"
#include "src/update/Updates.h"
#include "src/web/Access.h"
#include "src/web/Api.h"
#include "src/web/Web.h"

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
Flash files;
CareLog care(files);
RoomHistory roomHistory(files);
StoreTask storeTask(care, roomHistory, files, store);
Settings settings;
Fittings fittings;
Access phones;
Api api(care, roomHistory, storeTask, files, store, phones, settings, flowers.scenes(), network.box(), fittings);
Web web(api, phones, care, settings, store, flowers.scenes(), fittings);
Stuffy stuffy;
VocSave vocSave;  // From before the restart, until the time is known

// A planned restart lets the store task save first, but doesn't wait for it for ever.
constexpr uint32_t restartWaitMs = 5000;
bool restarting = false;
uint32_t restartFrom = 0;

constexpr uint32_t stuffyEveryMs = 1000;
uint32_t lastStuffy = 0;
bool stuffyNow = false;
uint32_t settingsInUse = 0;
Band bandInUse = Band::Auto;
bool nightLight = false;   // By itself, in quiet hours
bool feedingGlow = false;
bool codeShown = false;

uint32_t lastSupplySample = 0;

StatusInputs currentInputs() {
  StatusInputs inputs;
  inputs.powerWeak = supply.state() == Supply::Weak;
  inputs.sensorFault = sensors.faulty();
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
    case Supply::Unmeasured: return "not measured: check the divider on D0";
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

void printStorage(Print& out) {
  if (care.state() == CareLog::State::Erasing) {
    out.println("Records: starting over. Everything is being erased, which takes up to a few minutes.");
    return;
  }
  switch (files.state()) {
    case Flash::State::NoPartition: out.println("Records: no storage partition. Flash this firmware over USB."); return;
    case Flash::State::Damaged:
      out.println("Records: the storage can't be read. Nothing was erased. See storage in the help.");
      return;
    case Flash::State::Ready:
    case Flash::State::Formatted: break;
  }
  if (care.state() == CareLog::State::Loading) {
    out.println("Records: loading");
  } else if (care.state() == CareLog::State::Failed) {
    out.println("Records: couldn't be read. Nothing was erased.");
  } else {
    out.printf("Records: %lu, using %lu of %lu KB%s\n", (unsigned long)care.entries(),
               (unsigned long)(care.usedBytes() / 1024), (unsigned long)(care.roomBytes() / 1024),
               care.readOnly() == CareLog::ReadOnly::Newer        ? ", read-only: written by newer firmware"
               : care.readOnly() == CareLog::ReadOnly::Unreadable ? ", read-only: part of them can't be read"
                                                                  : "");
  }
}

void restartSoon() {
  if (restarting) return;
  restarting = true;
  restartFrom = millis();
  storeTask.saveAll();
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
  printStorage(out);
  if (flowers.layout().plateCount) {
    out.printf("Flowers: %s, about %u mA\n", flowers.scenes().name(), flowers.rendered().milliamps);
  } else {
    out.println("Flowers: none");
  }
  out.print("Parts:");
  const Readings readings = store.snapshot();
  for (uint8_t i = 0; i < sensorPartCount; ++i) {
    const PartReport& part = readings.parts[i];
    out.printf("%s %s %s", i ? "," : "", partNames[i], partStateName(part.state));
    if (part.errors) out.printf(" (%lu error%s)", (unsigned long)part.errors, part.errors == 1 ? "" : "s");
  }
  out.println(sensors.clockLost() ? ", clock lost its time" : "");
  if (bus.stuck()) out.println("Sensor bus: stuck, SDA held low");
  out.printf("Status: %s\n", describe(classify(currentInputs())));
  if (events.dropped()) out.printf("Events dropped: %lu\n", (unsigned long)events.dropped());
}

void cmdPower(Print& out, const char*) {
  out.printf("Supply %.2f V (%s), lowest %.2f V\n", supply.millivolts() / 1000.0, supplyName(supply.state()),
             supply.lowest() / 1000.0);
  out.printf("LED cap %u %% of the family cap: %u of %u mA\n", supply.capPercent(), flowers.capInForce(),
             flowers.layout().capMilliamps);
  out.printf("Flowers draw about %u mA\n", flowers.rendered().milliamps);
  out.printf("Last reset: %s%s\n", health.resetReason(), health.afterBrownout() ? " (started at half cap)" : "");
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
  out.printf("Scene: %s\n", flowers.scenes().name());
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
  if (!flowers.ready()) out.println("The LED output didn't start.");
}

void cmdLights(Print& out, const char* args) {
  char word[12] = "";
  int consumed = 0;
  sscanf(args, "%11s %n", word, &consumed);
  const char* rest = args + consumed;
  lights::Rgbw colour;
  lights::Scenes& scenes = flowers.scenes();
  if (!scenes.plates()) {
    out.println(fittings.values().lightsTold ? "This Clover has no lights."
                                             : "This Clover was never told of any lights. docs/v2/firmware.md says how.");
  } else if (!*word) {
    printLights(out);
  } else if (strcmp(word, "off") == 0) {
    scenes.all(lights::Scene::Off, {}, 0, millis());
    out.println("Flowers fading off.");
  } else if (strcmp(word, "night") == 0) {
    scenes.all(lights::Scene::Night, {}, 0, millis());
    out.println("Night light.");
  } else if (strcmp(word, "test") == 0) {
    scenes.test(millis());
    out.printf("Testing each plate in turn: red, green, blue, white. Then all at full for %lu s.\n",
               (unsigned long)(lights::Scenes::testFullMs / 1000));
  } else if (strcmp(word, "colour") == 0 && parseColour(rest, colour)) {
    scenes.all(lights::Scene::Steady, colour, 100, millis());
    out.println("Steady colour.");
  } else if (strcmp(word, "breathe") == 0 && parseColour(rest, colour)) {
    scenes.all(lights::Scene::Breathing, colour, 100, millis());
    out.println("Slow breathing.");
  } else if (strcmp(word, "set") == 0) {
    int plate = 0;
    int skip = 0;
    if (sscanf(rest, "%d %n", &plate, &skip) == 1 && parseColour(rest + skip, colour) &&
        scenes.set(uint8_t(plate - 1), colour, millis())) {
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
  out.printf("Zone:   %s\n", timeService.zoneRule());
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
    Ssid ssid;
    char password[passwordMax + 2] = "";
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
    } else if (network.join(ssid, password, why)) {
      ShownName name;
      showName(ssid, name);
      out.printf("Trying %s. It's saved once it joins.\n", name);
    } else {
      out.printf("Not tried: %s.\n", why);
    }
    memset(password, 0, sizeof password);
  } else if (strcmp(args, "forget") == 0) {
    network.forget();
    out.println("Home network forgotten. The setup hotspot starts.");
  } else if (strcmp(args, "scan") == 0) {
    out.println(network.scan(out) ? "Scanning." : "Already scanning.");
  } else {
    out.println("Use: wifi, wifi set <network> <password>, wifi forget or wifi scan");
  }
}

void cmdHotspot(Print& out, const char*) {
  network.startHotspot(HotspotBy::Console);
  const Fittings::Values& own = fittings.values();
  out.printf("Starting the setup hotspot: %s, password %s\n", own.hotspotName, own.hotspotPassword);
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

// For programs. Its answer leaves in one piece, so nothing Clover says meanwhile can land in the middle.
void cmdApi(Print& out, const char* args) {
  Buffer answer;
  api.cable(args, millis(), answer);
  out.write(reinterpret_cast<const uint8_t*>(answer.data()), answer.size());
}

void cmdReboot(Print& out, const char*) {
  out.println("Restarting.");
  restartSoon();
}

void cmdStorage(Print& out, const char* args) {
  if (strcmp(args, "format") == 0) {
    if (care.state() == CareLog::State::Erasing) {
      out.println("Not needed: Clover is starting over, and erases it already.");
      return;
    }
    if (files.state() != Flash::State::Damaged) {
      out.println("Not needed: the storage can be read.");
      return;
    }
    out.println("Trying to read it once more first.");
    storeTask.format();  // formatDone() has the rest.
    return;
  }
  if (*args) {
    out.println("Use: storage, or storage format");
    return;
  }
  printStorage(out);
  if (care.badBytes()) out.printf("Unreadable: %lu bytes\n", (unsigned long)care.badBytes());
  if (care.lostFiles()) out.printf("Unreadable files: %u\n", unsigned(care.lostFiles()));
  if (care.missing()) out.printf("Missing: about %lu saved changes\n", (unsigned long)care.missing());
  if (files.ready()) {
    out.printf("Flash: %lu of %lu KB used, with room history\n", (unsigned long)(storeTask.usedBytes() / 1024),
               (unsigned long)(files.totalBytes() / 1024));
  }
}

void cmdJoin(Print& out, const char* args) {
  char code[Access::codeDigits + 1];
  if (care.state() == CareLog::State::Loading) {
    out.println("Still loading. Try again in a moment.");
  } else if (care.state() == CareLog::State::Erasing) {
    out.println("No setup code: Clover is starting over. The phone that asked for it is still in.");
  } else if (strcmp(args, "reset") == 0) {
    // Nothing is private yet, and whoever is at the USB port could erase the board anyway.
    if (api.hasEntries()) out.println("Not reset: this Clover holds a family's records.");
    else if (phones.forget()) out.println("Every phone is forgotten. Type join for the setup code.");
    else out.println("That couldn't be saved. Try again.");
  } else if (*args) {
    out.println("Use: join, or join reset");
  } else if (phones.setupCode(api.hasEntries(), code)) {
    out.printf("Setup code: %s. It lets in the first phone, until the next restart.\n", code);
  } else if (phones.state(api.hasEntries()) == Access::State::Recovery) {
    out.println("No setup code: this Clover holds a family's records, but knows no parent's phone. "
                "Hold the button for 10 seconds and join the setup hotspot.");
  } else {
    out.println("No setup code: a phone has already joined. A parent's phone can let in others.");
  }
}

const Console::Command commands[] = {
    {"help", "help                 this list", cmdHelp},
    {"status", "status               health summary", cmdStatus},
    {"power", "power                supply voltage and LED cap", cmdPower},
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
    {"hotspot", "hotspot              start the setup hotspot, and show its password", cmdHotspot},
    {"key", "key                  whether an update key is set; key set <hex> stores one", cmdKey},
    {"update", "update               the running firmware, its trial, and updates over Wi-Fi", cmdUpdate},
    {"join", "join                 the setup code for the first phone; also reset", cmdJoin},
    {"storage", "storage              how full the storage is; storage format erases it if it can't be read",
     cmdStorage},
    {"api", "api <route> [<json>] one line of JSON, for programs such as the install page", cmdApi},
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
      case Event::HotspotRequested: network.startHotspot(HotspotBy::Button); break;
      case Event::None: break;
    }
  }
}

const char* nightReason(uint32_t now) {
  if (sensors.room() == Room::Dark) return "dark_room";
  return timeService.quiet(now) ? "quiet_hours" : nullptr;
}

// Settings a parent changed in the app.
void applySettings() {
  const uint32_t version = settings.version();
  if (version == settingsInUse) return;
  settingsInUse = version;
  const Settings::Values values = settings.values();
  timeService.setZone(values.zoneRule);
  timeService.setQuietHours({uint16_t(values[Setting::QuietStartMinute]), uint16_t(values[Setting::QuietEndMinute])});
  sensors.setRoomLux(values[Setting::DarkLux] / 10.0f, values[Setting::LightLux] / 10.0f);
  sensors.setTemperatureOffset(values[Setting::TemperatureOffsetC] / 10.0f);
  sensors.setAltitude(int32_t(values[Setting::AltitudeM]));
  flowers.setNightLimit(uint8_t(values[Setting::NightLimitPercent]));
  flowers.scenes().setNightLevel(uint8_t(values[Setting::NightLightLevel]));
  nightLight = values[Setting::NightLight];
  feedingGlow = values[Setting::FeedingGlow];
  const Band band = Band(values[Setting::WifiBand]);
  if (band != bandInUse) network.setBand(band);
  bandInUse = band;
}

// What the loop and the web layer have for each other. Neither waits for the other.
void webTurn(uint32_t now) {
  applySettings();
  uint32_t utc, at;
  if (api.takeClock(utc, at)) timeService.fromPhone(utc, at);
  if (api.takeRestart(now)) {
    Serial.println("Asked to restart.");
    restartSoon();
  }
  if (vocSave.state.usable && timeService.keeper().quality() >= TimeQuality::Clock) {
    if (vocSave.fresh(timeService.keeper(), now)) sensors.restoreVoc(vocSave.state);
    vocSave.state.usable = false;
  }
  if (now - lastStuffy >= stuffyEveryMs) {
    lastStuffy = now;
    const Reading co2 = store.snapshot().co2;
    stuffyNow = stuffy.tick(co2.quality == Quality::Good, co2.value, now);
  }

  BoardReport report;
  report.time = timeService.keeper();
  report.voc = sensors.vocState();
  report.night = nightReason(now);
  report.stuffy = stuffyNow;
  report.supplyMillivolts = supply.millivolts();
  report.capPercent = supply.capPercent();
  report.wifiSignal = network.signal();
  network.address(report.address);
  report.id = network.id();
  report.resetReason = health.resetReason();
  report.slowestLoopMicros = health.slowestLoopMicros();
  store.setBoard(report);
  web.tick(now, report.address);

  // Shown once, when it's certain that no family uses this Clover.
  if (!codeShown && care.state() != CareLog::State::Loading) {
    codeShown = true;
    char code[Access::codeDigits + 1];
    if (phones.setupCode(api.hasEntries(), code)) Serial.printf("New Clover. Setup code for the first phone: %s\n", code);
  }
}

// The store task has done what `storage format` asked for.
void formatDone() {
  CareLog::Erased erased;
  if (!storeTask.takeFormatted(erased)) return;
  switch (erased) {
    case CareLog::Erased::Yes: Serial.println("Storage erased. Restarting."); break;
    case CareLog::Erased::Readable: Serial.println("It can be read again, so nothing was erased. Restarting."); break;
    case CareLog::Erased::No:
      Serial.println("The storage couldn't be erased. The flash chip may be faulty.");
      return;
  }
  restartSoon();
}

void restartWhenSaved(uint32_t now) {
  if (updates.restartDue(now) && !restarting) {
    Serial.println("Restarting into the new firmware.");
    restartSoon();
  }
  if (!restarting || (!storeTask.saved() && now - restartFrom < restartWaitMs)) return;
  Serial.flush();
  ESP.restart();
}

}  // namespace

// The core marks a new image good at boot unless this says the sketch will decide. Updates does,
// after its trial.
extern "C" bool verifyRollbackLater() { return true; }

void setup() {
  Serial.setRxBufferSize(1024);  // A program sends a whole line at once.
  Serial.begin(115200);          // USB CDC: never waits for a computer.
  board::begin();
  health.begin();
  const uint32_t now = millis();
  supply.begin(health.afterBrownout(), now);
  supply.sample(board::supplyPinMillivolts(), now, false);
  lastSupplySample = now;
  fittings.begin(Serial);
  if (!flowers.begin(pins::ledData, fittings.values().lights)) Serial.println("The LED output didn't start. The flowers stay dark.");
  bus.begin(Serial);
  sensors.begin(Serial);
  timeService.begin(Serial);
  network.begin(Serial, fittings.values());
  fittings.makePassword(Serial, esp_random);
  updates.begin(Serial, now);
  settings.begin();
  applySettings();
  vocSave.load();
  files.begin();
  care.begin(esp_random);
  roomHistory.begin(now);
  phones.begin();
  if (care.state() == CareLog::State::Erasing) phones.keepOnly(care.keptPhone());  // The power went while starting over.
  storeTask.onStartOver([](uint32_t phone) { return phones.keepOnly(phone); });
  if (web.begin()) {
    updates.serve(web.server(), [](httpd_req_t* request) { return web.meant(request); });
    web.serve();
  } else {
    Serial.println("The web server didn't start.");
  }
  if (!storeTask.start()) Serial.println("The store task didn't start. Records stay closed.");
  enableLoopWDT();  // A loop stuck for 5 s restarts the board.
  Serial.printf("Clover %s started after %s. Type help.\n", version, health.resetReason());
}

void loop() {
  // Held for the whole turn: another task's write to flash waits for its end. Nothing in the loop may
  // take the record log's or the file system's lock.
  std::lock_guard<std::mutex> gate(flashGate());
  const uint32_t started = micros();
  const uint32_t now = millis();

  if (now - lastSupplySample >= supplyEveryMs) {
    lastSupplySample = now;
    supply.sample(board::supplyPinMillivolts(), now, flowers.lit());
  }
  network.tick(now);
  if (api.takeKeep()) updates.vouch();
  updates.tick(now, !network.saved() || network.connected());
  if (!updates.onTrial()) storeTask.firmwareKept();
  if (network.joined()) timeService.ntp().start();
  timeService.tick(now);

  bus.tick(now);  // One sensor part's turn, at most one short transaction.
  sensors.tick();
  handleButton(now);
  handleEvents(now);

  flowers.scenes().keepNight(nightLight && timeService.quiet(now));
  flowers.tick(now, {supply.capPercent(), nightReason(now) != nullptr,
                     feedingGlow ? storeTask.feeding() : uint8_t(0), statusLight.glow(currentInputs(), now)});
  sensors.setFlowerLevel(flowers.levelPercent());

  console.tick();
  webTurn(now);
  formatDone();
  restartWhenSaved(now);
  health.loopTook(micros() - started);
}
