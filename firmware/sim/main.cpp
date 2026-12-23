// Runs the real Clover sketch against the simulated board.
//
// Interactive: type console commands as on the device, plus `!` commands for the hardware.
// Scenario:    --script file runs commands in order and stops at the first failed !expect.
//
// Simulated time advances one millisecond per pass of the loop. Interactive runs keep pace
// with the wall clock, except that !wait and !press jump ahead.

#include "../Clover/Clover.ino"

#include <chrono>
#include <deque>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <map>
#include <mutex>
#include <regex>
#include <sstream>
#include <string>
#include <thread>
#include "Sim.h"

namespace runner {

using Clock = std::chrono::steady_clock;
using sim::world;

constexpr int restartExit = 75;
const Clock::time_point started = Clock::now();
std::atomic<long long> lastPass {0};
long lineNumber = 0;
bool dataWarned = false;
sim::Led printedStrip[sim::stripLength];
sim::Led lastStrip[sim::stripLength];
uint32_t stripChangedAt = 0;
constexpr uint32_t settleMs = 250;
// Fades aren't printed step by step: only where they settle.
constexpr uint32_t crashAtMs = 5000;  // A "crash" image crashes this long after boot.
std::string lastUpload;  // The status line of the last !upload
std::string lastStatus;  // The status line of the last !http, and its body
std::string lastBody;
std::string lastHead;
bool atHotspot = false;  // Where the phone that asks is
std::string askedHost;

long long realMs() {
  return std::chrono::duration_cast<std::chrono::milliseconds>(Clock::now() - started).count();
}

void note(const std::string& text) { printf("[sim %9.3f s] %s\n", world().nowMs / 1000.0, text.c_str()); }

[[noreturn]] void fail(const std::string& why) {
  fflush(stdout);
  fprintf(stderr, "[sim] FAILED at line %ld: %s\n", lineNumber, why.c_str());
  std::_Exit(1);
}

// The status the flowers show: a colour with nothing else in it, "one" of them if only the first
// flower is lit, "off", or "a scene".
std::string statusNow() {
  const sim::Led* strip = world().strip;
  uint8_t half = 0;
  for (uint8_t p = 0; p < (clover::device::plateCount + 1) / 2; ++p) half += clover::device::ledsOnPlate[p];
  const sim::Led first = strip[0], last = strip[clover::device::ledCount - 1];
  for (uint8_t i = 0; i < clover::device::ledCount; ++i) {
    if (strip[i] != (i < half ? first : last)) return "a scene";
  }
  if (first == sim::Led() && last == first) return "off";
  if (first.w || (last != first && last != sim::Led())) return "a scene";
  const char* const names[] = {"a scene", "blue", "green", "a scene", "red", "purple", "amber", "a scene"};
  const char* name = names[(first.r ? 4 : 0) | (first.g ? 2 : 0) | (first.b ? 1 : 0)];
  return (last == first ? "" : "one ") + std::string(name);
}

std::string describeLed(const sim::Led& led) {
  if (led == sim::Led()) return "off";
  char text[40];
  snprintf(text, sizeof text, "rgbw(%u, %u, %u, %u)", led.r, led.g, led.b, led.w);
  return text;
}

std::string describeFlowers() {
  std::string text;
  uint8_t led = 0;
  for (uint8_t p = 0; p < clover::device::plateCount; ++p) {
    std::string plate = describeLed(world().strip[led]);
    for (uint8_t n = 1; n < clover::device::ledsOnPlate[p]; ++n) {
      if (world().strip[led + n] != world().strip[led]) plate = "mixed";
    }
    led += clover::device::ledsOnPlate[p];
    text += (p ? ", plate " : "plate ") + std::to_string(p + 1) + " " + plate;
  }
  char mA[32];
  snprintf(mA, sizeof mA, " (%.0f mA)", sim::stripMilliamps());
  return text + mA;
}

bool shownHotspot = false;
bool shownJoined = false;

void observe() {
  if (!world().stripFault.empty()) fail("LED strip: " + world().stripFault);
  if (sim::hotspotOn() != shownHotspot) {
    shownHotspot = sim::hotspotOn();
    note(shownHotspot ? "hotspot on" : "hotspot off");
  }
  if (sim::wifiJoined() != shownJoined) {
    shownJoined = sim::wifiJoined();
    note(shownJoined ? "joined Wi-Fi" : "left Wi-Fi");
  }
  bool changed = false;
  for (int i = 0; i < sim::stripLength; ++i) {
    if (world().strip[i] != lastStrip[i]) changed = true;
    lastStrip[i] = world().strip[i];
  }
  if (changed) stripChangedAt = world().nowMs;
  bool unprinted = false;
  for (int i = 0; i < sim::stripLength; ++i) unprinted |= world().strip[i] != printedStrip[i];
  if (unprinted && world().nowMs - stripChangedAt >= settleMs) {
    for (int i = 0; i < sim::stripLength; ++i) printedStrip[i] = world().strip[i];
    note("flowers: " + describeFlowers());
  }

  const sim::World& w = world();
  if (!dataWarned && w.mode[D7] == OUTPUT && w.level[D7] == HIGH) {
    dataWarned = true;
    note("WARNING: the LED data line went high");
  }
}

void step() {
  if (sim::runningKind() == "crash" && world().nowMs == crashAtMs) {
    printf("[sim] the crash image crashes\n");
    sim::restart("crash");
  }
  loop();
  observe();
  sim::serveHttp();
  sim::runTasks();
  world().nowMs += 1;
  lastPass = realMs();
}

void run(double seconds) {
  for (long i = 0, n = long(seconds * 1000 + 0.5); i < n; ++i) step();
}

void help() {
  puts("Simulator commands:\n"
       "  !supply <volts>|unmeasured     the charger's voltage at the 5V pin, such as !supply 4.5; or as if\n"
       "                                 the divider that measures it weren't connected\n"
       "  !press [seconds]               press the Boot button, 0.3 s by default\n"
       "  !down / !up                    hold or release the button\n"
       "  !wait <seconds>                jump ahead in simulated time\n"
       "  !reset power|brownout|crash|watchdog   reboot as if that happened\n"
       "  !cut <n>                       cut the power at the nth change to the settings from now, before\n"
       "                                 it takes effect\n"
       "  !unplug <part>, !plug <part>   pod (both pod boards), co2, voc, light or clock\n"
       "  !coincell dead|good            the clock's coin cell; a dead one loses the time at the next power cut\n"
       "  !jam [stuck]                   a part holds SDA low: freed by clocking, or for good with stuck\n"
       "  !unjam                         the bus is free again\n"
       "  !pressure refused|taken        the CO2 sensor won't be told the air pressure, or will again\n"
       "  !ntp [YYYY-MM-DDTHH:MM:SSZ]    deliver internet time, once SNTP has started; with a time,\n"
       "                                 the world's time jumps to it first\n"
       "  !clockdrift <seconds>          put the DS3231 that far ahead (or behind, if negative)\n"
       "  !network <name> <password> [dBm] [2.4|5|<channel>] [hidden|noaddress|refuses|overlaps]\n"
       "                                 a Wi-Fi network in range; quote names with spaces, write odd bytes as\n"
       "                                 \\xNN, and use - for no password\n"
       "  !network <name> gone           it goes out of range\n"
       "  !lookup <name>                 look up a name as a phone on the setup hotspot does\n"
       "  !packet <address>              send a packet there from a phone on the setup hotspot\n"
       "  !router down|up                every network goes out of range, or comes back\n"
       "  !rssi <dBm>                    every network's signal strength\n"
       "  !wipe                          erase the flash, as on a new board\n"
       "  !garble                        damage the storage, so that it can't be read after the next !reset\n"
       "  !upload good|crash|nowifi|corrupt [wrongkey|badsha|stall]   send an image over Wi-Fi, as\n"
       "                                 tools/v2.py upload --wifi does, signed with the stored key\n"
       "  !http GET|POST <path> [body]   ask the board's API as a phone does. It keeps the token a join\n"
       "                                 gives it, even over a restart. $CODE stands for the setup code, or\n"
       "                                 the last code a parent made; $REQUEST and $SECRET for the last\n"
       "                                 request to join, $TOKEN for the one that starts over, and\n"
       "                                 $LONG for the longest text a letter may have\n"
       "  !http as <name>                be another phone from here on, with a token of its own\n"
       "  !http forget                   the phone loses its token\n"
       "  !http at hotspot|home [host]   ask over the setup hotspot or home Wi-Fi from here on,\n"
       "                                 perhaps for another host. A restart brings it back home\n"
       "  !room <what> <value>           co2 (ppm), temperature (C), humidity (%), voc and nox (raw\n"
       "                                 SGP41 signals: VOC about 30000 in clean air, lower is worse), lux\n"
       "  !expect light <colour>         stop unless both flowers show that status: green, red, blue, amber,\n"
       "                                 purple or off; one red or one blue for a single flower\n"
       "  !expect said <text>            stop unless the console printed that since the last command\n"
       "  !expect pressure <Pa>|none     what the CO2 sensor was last told the air pressure is\n"
       "  !expect flower <plate> <r> <g> <b> <w>   stop unless that plate's LEDs show those PWM steps\n"
       "  !expect flowers off            stop unless every LED is dark\n"
       "  !expect current below|above <mA>   the strip's draw now, from its PWM steps\n"
       "  !expect peak below <mA>        the most it drew since the last peak check\n"
       "  !expect step below <mA>        its biggest rise in one frame since the last step check\n"
       "  !expect status <text>          the last !http's status line starts with that, such as 200\n"
       "  !expect body <text>            its body contains that\n"
       "  !expect nobody <text>          its body doesn't\n"
       "  !expect head <text>            its headers contain that\n"
       "  !quit                          leave\n"
       "Anything else goes to the device console. Try help.");
}

// Where the simulated phones keep their tokens, and which phone is asking. No firmware namespace is
// called this.
const char* const phoneNow = "phone/now";

std::string phoneToken() {
  const auto chosen = world().nvs.find(phoneNow);
  return "phone/token-" + (chosen == world().nvs.end() ? std::string("first") : std::string(chosen->second));
}

// What the last reply that had them said, for the next request to use
std::map<std::string, std::string> kept;

void keep(const char* word, const char* pattern) {
  std::smatch found;
  if (std::regex_search(lastBody, found, std::regex(pattern))) kept[word] = found[1];
}

void askApi(std::istringstream& words) {
  std::string method, path, body, reply, head;
  words >> method >> path;
  if (method == "forget") {
    world().nvs.erase(phoneToken());
    sim::nvsChanged();
    return;
  }
  if (method == "as") {
    if (path.empty()) fail("use !http as <name>");
    world().nvs[phoneNow] = path;
    sim::nvsChanged();
    return;
  }
  if (method == "at") {
    if (path != "hotspot" && path != "home") fail("use !http at hotspot|home [host]");
    atHotspot = path == "hotspot";
    askedHost.clear();
    words >> askedHost;
    return;
  }
  if ((method != "GET" && method != "POST") || path.empty()) fail("use !http GET|POST <path> [body], !http as <name>, !http at hotspot|home or !http forget");
  std::getline(words >> std::ws, body);
  // $CODE is the setup code, which a parent would read from the console.
  char code[clover::Access::codeDigits + 1] = "";
  if (phones.setupCode(api.hasEntries(), code)) kept["$CODE"] = code;
  kept["$LONG"] = std::string(8000, 'x');
  for (const auto& [word, value] : kept) {
    const size_t marked = body.find(word);
    if (marked != std::string::npos) body.replace(marked, word.size(), value);
  }
  std::map<std::string, std::string> headers;
  if (!world().nvs[phoneToken()].empty()) headers["Cookie"] = "clover=" + world().nvs[phoneToken()];
  if (method == "POST") {
    headers["Origin"] = "http://" + (!askedHost.empty() ? askedHost : atHotspot ? sim::hotspotHost() : "clover.local");
    headers["Content-Type"] = "application/json";
    headers["X-Clover"] = "1";
  }
  if (!askedHost.empty()) headers["Host"] = askedHost;
  lastBody.clear();
  lastStatus = sim::http(method, path, headers, body, lastBody, SIZE_MAX, &head, atHotspot);
  lastHead = head;
  const size_t at = head.find("Set-Cookie: clover=");
  if (at != std::string::npos) {
    world().nvs[phoneToken()] = head.substr(at + 19, 32);
    sim::nvsChanged();
  }
  keep("$CODE", "\"code\":\"([0-9]{8})\"");
  keep("$TOKEN", "\"token\":\"([0-9a-f]{32})\"");
  keep("$REQUEST", "\"request\":([0-9]+)");
  keep("$SECRET", "\"secret\":\"([0-9a-f]{32})\"");
  note(method + " " + path + ": " + lastStatus + (lastBody.empty() ? "" : ", " + lastBody));
}

// \xNN is one byte, for names that aren't text.
std::string unescaped(const std::string& text) {
  std::string out;
  for (size_t i = 0; i < text.size(); ++i) {
    if (text.compare(i, 2, "\\x") == 0 && i + 3 < text.size()) {
      out += char(strtoul(text.substr(i + 2, 2).c_str(), nullptr, 16));
      i += 3;
    } else {
      out += text[i];
    }
  }
  return out;
}

// Asks the hotspot's name server for an IPv4 address, and says what came back.
void lookUp(const std::string& name) {
  world().said.clear();
  std::string packet("\x12\x34\x01\x00\x00\x01\x00\x00\x00\x00\x00\x00", 12);
  std::istringstream labels(name);
  std::string label;
  while (std::getline(labels, label, '.')) packet += char(label.size()) + label;
  packet += std::string("\0\0\x01\0\x01", 5);
  std::string answer = "no answer";
  if (sim::askName(packet)) {
    run(0.01);
    const std::string reply = sim::nameAnswer();
    if (reply.size() > 16) {
      answer.clear();
      for (size_t i = reply.size() - 4; i < reply.size(); ++i) answer += (answer.empty() ? "" : ".") + std::to_string(uint8_t(reply[i]));
    }
  }
  world().said += name + " is " + answer + "\n";
  note(name + " is " + answer);
}

// Returns false to leave.
bool handle(const std::string& raw) {
  std::string line = raw;
  while (!line.empty() && (line.back() == '\r' || line.back() == ' ')) line.pop_back();
  if (line.empty() || line[0] == '#') return true;

  if (line[0] != '!') {
    world().said.clear();
    world().input += line + "\n";
    run(0.05);  // Let the console read and answer.
    if (restarting) run(restartWaitMs / 1000.0 + 1);  // Ends when the board restarts
    return true;
  }

  std::istringstream words(line.substr(1));
  std::string command;
  words >> command;
  if (command == "help") {
    help();
  } else if (command == "quit") {
    return false;
  } else if (command == "supply") {
    std::string what;
    words >> what;
    const double volts = atof(what.c_str());
    world().divider = what != "unmeasured";
    if (world().divider && (volts < 4 || volts > 6)) fail("use !supply <volts between 4 and 6>, or !supply unmeasured");
    if (world().divider) world().supplyVolts = volts;
    note("supply " + what + (world().divider ? " V" : ""));
  } else if (command == "press") {
    double seconds = 0.3;
    words >> seconds;
    world().said.clear();
    world().buttonDown = true;
    run(seconds);
    world().buttonDown = false;
    run(0.7);  // The flowers have faded to the status.
  } else if (command == "down") {
    world().buttonDown = true;
  } else if (command == "up") {
    world().buttonDown = false;
  } else if (command == "wait") {
    double seconds;
    if (!(words >> seconds) || seconds < 0) fail("use !wait <seconds>");
    run(seconds);
  } else if (command == "reset") {
    std::string reason;
    words >> reason;
    if (reason != "power" && reason != "brownout" && reason != "crash" && reason != "watchdog") {
      fail("use !reset power|brownout|crash|watchdog");
    }
    sim::restart(reason.c_str());
  } else if (command == "unplug" || command == "plug") {
    std::string what;
    words >> what;
    const bool in = command == "plug";
    if (what == "pod") {
      sim::plug(sim::Co2Part, in);
      sim::plug(sim::VocPart, in);
    } else if (what == "co2") {
      sim::plug(sim::Co2Part, in);
    } else if (what == "voc") {
      sim::plug(sim::VocPart, in);
    } else if (what == "light") {
      sim::plug(sim::LightPart, in);
    } else if (what == "clock") {
      sim::plug(sim::ClockPart, in);
    } else {
      fail("use !" + command + " pod|co2|voc|light|clock");
    }
    note(what + (in ? " plugged in" : " unplugged"));
  } else if (command == "coincell") {
    std::string state;
    words >> state;
    if (state != "dead" && state != "good") fail("use !coincell dead|good");
    world().coinCell = state == "good";
    note("coin cell " + state);
  } else if (command == "jam") {
    std::string how;
    words >> how;
    world().jam = how == "stuck" ? -1 : 3;
    note(how == "stuck" ? "SDA held low for good" : "a part holds SDA low until clocked");
  } else if (command == "unjam") {
    world().jam = 0;
    note("SDA released");
  } else if (command == "pressure") {
    std::string how;
    words >> how;
    if (how != "refused" && how != "taken") fail("use !pressure refused|taken");
    world().pressureRefused = how == "refused";
    note(how == "refused" ? "the CO2 sensor won't be told the air pressure" : "the CO2 sensor can be told the air pressure");
  } else if (command == "ntp") {
    std::string when;
    sim::World& w = world();
    if (words >> when) {
      unsigned y, mo, d, h, mi, s;
      if (sscanf(when.c_str(), "%4u-%2u-%2uT%2u:%2u:%2uZ", &y, &mo, &d, &h, &mi, &s) != 6) {
        fail("use !ntp [YYYY-MM-DDTHH:MM:SSZ]");
      }
      const uint32_t utc = clover::utcFromCivil({uint16_t(y), uint8_t(mo), uint8_t(d), uint8_t(h), uint8_t(mi), uint8_t(s)});
      w.trueUtcAtBoot = utc - w.nowMs / 1000.0;
    }
    if (!sim::deliverNtp(w.trueUtcAtBoot + w.nowMs / 1000.0)) {
      fail("the firmware hasn't started internet time: it starts once Wi-Fi joins");
    }
    note("internet time delivered");
  } else if (command == "clockdrift") {
    double seconds;
    if (!(words >> seconds)) fail("use !clockdrift <seconds>");
    world().clockUtcAtBoot += seconds;
    note("the DS3231 moved " + std::to_string(int(seconds)) + " s");
  } else if (command == "network") {
    sim::AccessPoint ap;
    std::string band;
    // A backslash is only ever \xNN here.
    if (!(words >> std::quoted(ap.ssid, '"', '\0') >> std::quoted(ap.password, '"', '\0'))) {
      fail("use !network <name> <password> [dBm] [2.4|5|<channel>] [hidden|noaddress|refuses|overlaps]");
    }
    const std::string typed = ap.ssid;
    ap.ssid = unescaped(ap.ssid);
    ap.password = ap.password == "-" ? "" : unescaped(ap.password);
    const bool gone = ap.password == "gone";
    words >> ap.rssi >> band >> ap.fault;
    ap.fiveGHz = band != "2.4";
    ap.channel = !ap.fiveGHz ? 6 : atoi(band.c_str()) > 14 ? atoi(band.c_str()) : 36;
    auto& list = world().networks;
    for (auto it = list.begin(); it != list.end();) it = it->ssid == ap.ssid ? list.erase(it) : std::next(it);
    if (!gone) list.push_back(ap);
    note("network " + typed + (gone ? " gone" : " in range"));
  } else if (command == "cut") {
    if (!(words >> world().cutAtWrite) || world().cutAtWrite < 1) fail("use !cut <n>");
  } else if (command == "lookup") {
    std::string name;
    words >> name;
    lookUp(name);
  } else if (command == "packet") {
    std::string address;
    words >> address;
    unsigned to[4];
    if (sscanf(address.c_str(), "%u.%u.%u.%u", &to[0], &to[1], &to[2], &to[3]) != 4) fail("use !packet <address>");
    const bool taken = sim::sendOverHotspot({uint8_t(to[0]), uint8_t(to[1]), uint8_t(to[2]), uint8_t(to[3])});
    const std::string result = "a packet to " + address + (taken ? " came in" : " went nowhere");
    world().said += result + "\n";
    note(result);
  } else if (command == "router") {
    std::string state;
    words >> state;
    if (state != "down" && state != "up") fail("use !router down|up");
    world().routerUp = state == "up";
    note("router " + state);
  } else if (command == "rssi") {
    int dbm;
    if (!(words >> dbm)) fail("use !rssi <dBm>");
    for (sim::AccessPoint& ap : world().networks) ap.rssi = dbm;
    note("signal " + std::to_string(dbm) + " dBm");
  } else if (command == "wipe") {
    // The phones' own stay, since they aren't the board's.
    for (auto it = world().nvs.begin(); it != world().nvs.end();) {
      it = it->first.rfind("phone/", 0) == 0 ? std::next(it) : world().nvs.erase(it);
    }
    sim::nvsChanged();
    sim::eraseFlash();
    note("flash erased");
  } else if (command == "garble") {
    sim::garbleFlash();
    note("storage damaged");
  } else if (command == "http") {
    askApi(words);
  } else if (command == "upload") {
    std::string kind, twist;
    words >> kind >> twist;
    if (kind != "good" && kind != "crash" && kind != "nowifi" && kind != "corrupt") {
      fail("use !upload good|crash|nowifi|corrupt [wrongkey|badsha|stall]");
    }
    // A simulated image: the ESP32 image magic, then its kind, then filler.
    std::string image = std::string(kind == "corrupt" ? "\x00" : "\xE9") + "CLOVER-SIM:" +
                        (kind == "corrupt" ? "good" : kind) + "\n";
    for (size_t i = 0; image.size() < 70000; ++i) image += char('a' + i % 26);
    std::string reply;
    const std::string challenge = sim::http("GET", "/api/update", {}, "", reply);
    const size_t at = reply.find("\"nonce\":\"");
    if (challenge != "200 OK" || at == std::string::npos) fail("the board gave no nonce: " + challenge);
    uint8_t nonce[16], key[32] = {}, sha[32], proof[32];
    for (int i = 0; i < 16; ++i) nonce[i] = uint8_t(strtoul(reply.substr(at + 9 + 2 * i, 2).c_str(), nullptr, 16));
    const auto stored = world().nvs.find("update/key");
    if (stored != world().nvs.end()) {
      for (int i = 0; i < 32; ++i) key[i] = uint8_t(strtoul(stored->second.substr(2 * i, 2).c_str(), nullptr, 16));
    }
    if (twist == "wrongkey") key[0] ^= 0xFF;
    clover::Sha256 hash;
    const std::string promised = twist == "badsha" ? image + "x" : image;
    hash.update(reinterpret_cast<const uint8_t*>(promised.data()), promised.size());
    hash.finish(sha);
    clover::UpdateEngine::proof(key, nonce, sha, uint32_t(image.size()), proof);
    auto hex = [](const uint8_t* data, size_t n) {
      std::string out;
      char pair[3];
      for (size_t i = 0; i < n; ++i) {
        snprintf(pair, sizeof pair, "%02x", data[i]);
        out += pair;
      }
      return out;
    };
    const std::map<std::string, std::string> headers {{"X-Update-Size", std::to_string(image.size())},
                                                      {"X-Update-SHA256", hex(sha, 32)},
                                                      {"X-Update-Proof", hex(proof, 32)}};
    lastUpload = sim::http("POST", "/api/update", headers, image, reply, twist == "stall" ? 30000 : SIZE_MAX);
    note("upload " + kind + (twist.empty() ? "" : " " + twist) + ": " + lastUpload + ", " + reply);
  } else if (command == "room") {
    std::string what;
    double value;
    if (!(words >> what >> value)) fail("use !room co2|temperature|humidity|voc|nox|lux <value>");
    sim::Room& room = world().room;
    if (what == "co2") room.co2 = value;
    else if (what == "temperature") room.temperature = value;
    else if (what == "humidity") room.humidity = value;
    else if (what == "voc") room.voc = value;
    else if (what == "nox") room.nox = value;
    else if (what == "lux") room.lux = value;
    else fail("use !room co2|temperature|humidity|voc|nox|lux <value>");
    std::ostringstream text;
    text << "room " << what << " " << value;
    note(text.str());
  } else if (command == "expect") {
    std::string what;
    words >> what;
    std::string rest;
    std::getline(words >> std::ws, rest);
    if (what == "light") {
      const std::string seen = statusNow();
      if (seen != rest) fail("expected the flowers to show " + rest + ", saw " + seen + ": " + describeFlowers());
    } else if (what == "said") {
      if (world().said.find(rest) == std::string::npos) fail("expected the console to say \"" + rest + "\"");
    } else if (what == "flower") {
      std::istringstream values(rest);
      int plate, r, g, b, w;
      if (!(values >> plate >> r >> g >> b >> w) || plate < 1 || plate > clover::device::plateCount) {
        fail("use !expect flower <plate> <r> <g> <b> <w>");
      }
      uint8_t first = 0;
      for (int p = 1; p < plate; ++p) first += clover::device::ledsOnPlate[p - 1];
      const sim::Led want {uint8_t(r), uint8_t(g), uint8_t(b), uint8_t(w)};
      for (uint8_t n = 0; n < clover::device::ledsOnPlate[plate - 1]; ++n) {
        if (world().strip[first + n] != want) {
          fail("expected plate " + std::to_string(plate) + " " + describeLed(want) + ", saw " + describeFlowers());
        }
      }
    } else if (what == "pressure") {
      const std::string told = sim::pressureTold() ? std::to_string(sim::pressureTold()) : "none";
      if (told != rest) fail("expected the CO2 sensor to be told a pressure of " + rest + ", it has " + told);
    } else if (what == "flowers") {
      for (const sim::Led& led : world().strip) {
        if (led != sim::Led()) fail("expected the flowers off, saw " + describeFlowers());
      }
    } else if (what == "upload") {
      if (lastUpload.rfind(rest, 0) != 0) fail("expected the upload to get " + rest + ", it got " + lastUpload);
    } else if (what == "status") {
      if (lastStatus.rfind(rest, 0) != 0) fail("expected the API to answer " + rest + ", it answered " + lastStatus);
    } else if (what == "body" || what == "nobody") {
      const bool found = lastBody.find(rest) != std::string::npos;
      if (found != (what == "body")) fail("expected " + rest + (found ? " not" : "") + " in the body " + lastBody);
    } else if (what == "head") {
      if (lastHead.find(rest) == std::string::npos) fail("expected " + rest + " in the headers " + lastHead);
    } else if (what == "step") {
      std::istringstream values(rest);
      std::string direction;
      double limit;
      if (!(values >> direction >> limit) || direction != "below") fail("use !expect step below <mA>");
      const double seen = world().stripStepMilliamps;
      world().stripStepMilliamps = 0;
      if (seen >= limit) {
        fail("expected no rise of " + std::to_string(int(limit)) + " mA or more in one frame, saw " +
             std::to_string(int(seen + 0.5)) + " mA");
      }
    } else if (what == "current" || what == "peak") {
      std::istringstream values(rest);
      std::string direction;
      double limit;
      if (!(values >> direction >> limit) || (direction != "below" && direction != "above") ||
          (what == "peak" && direction != "below")) {
        fail("use !expect current below|above <mA> or !expect peak below <mA>");
      }
      const double seen = what == "peak" ? world().stripPeakMilliamps : sim::stripMilliamps();
      if (what == "peak") world().stripPeakMilliamps = sim::stripMilliamps();
      if (direction == "below" ? seen >= limit : seen <= limit) {
        fail("expected the strip's " + what + " " + direction + " " + rest.substr(rest.find(' ') + 1) +
             " mA, saw " + std::to_string(int(seen + 0.5)) + " mA");
      }
    } else {
      fail("use !expect light, said, pressure, flower, flowers, current, peak, step, upload, status, body, nobody or head");
    }
  } else {
    printf("Unknown simulator command !%s\n", command.c_str());
    help();
  }
  return true;
}

void startWatchdog() {
  std::thread([] {
    for (;;) {
      std::this_thread::sleep_for(std::chrono::milliseconds(250));
      if (sim::httpBusy()) lastPass = realMs();  // The board's server has its own task.
      if (world().watchdog && realMs() - lastPass > 5000) {
        printf("[sim] the loop was stuck for 5 s; the watchdog restarts the board\n");
        sim::restart("watchdog");
      }
    }
  }).detach();
}

int runScript(const std::string& path, long fromLine) {
  std::ifstream file(path);
  if (!file) {
    fprintf(stderr, "[sim] cannot open %s\n", path.c_str());
    return 2;
  }
  std::string line;
  while (std::getline(file, line)) {
    ++lineNumber;
    if (lineNumber < fromLine) continue;
    if (!handle(line)) break;
  }
  fflush(stdout);
  return 0;
}

int runInteractive() {
  std::mutex lock;
  std::deque<std::string> typed;
  std::thread([&] {
    std::string line;
    while (std::getline(std::cin, line)) {
      std::lock_guard<std::mutex> guard(lock);
      typed.push_back(line);
    }
    std::lock_guard<std::mutex> guard(lock);
    typed.push_back("!quit");
  }).detach();

  long long jumped = 0;  // Simulated milliseconds skipped by !wait and !press.
  for (;;) {
    for (;;) {
      std::string line;
      {
        std::lock_guard<std::mutex> guard(lock);
        if (typed.empty()) break;
        line = typed.front();
        typed.pop_front();
      }
      ++lineNumber;
      const uint32_t before = world().nowMs;
      if (!handle(line)) return 0;
      jumped += world().nowMs - before;
    }
    step();
    fflush(stdout);  // Windows has no line buffering, so what the board says would wait unseen.
    const long long ahead = (long long)world().nowMs - jumped - realMs();
    if (ahead > 0) std::this_thread::sleep_for(std::chrono::milliseconds(ahead));
  }
}

}  // namespace runner

namespace sim {
[[noreturn]] void restart(const char* reason) {
  fflush(stdout);
  fprintf(stderr, "@restart %s %ld %s\n", reason, runner::lineNumber + 1, saveHardware().c_str());
  fflush(stderr);
  std::_Exit(runner::restartExit);
}
}  // namespace sim

int main(int argc, char** argv) {
  std::string script;
  long fromLine = 0;
  std::string reason = "power";
  std::string hardware;
  std::string flash;
  int web = 0, lan = 0, hotspot = 0;
  for (int i = 1; i + 1 < argc; i += 2) {
    const std::string key = argv[i];
    const std::string value = argv[i + 1];
    if (key == "--script") script = value;
    else if (key == "--from-line") fromLine = atol(value.c_str());
    else if (key == "--reset-reason") reason = value;
    else if (key == "--hardware") hardware = value;
    else if (key == "--flash") flash = value;
    else if (key == "--web") web = atoi(value.c_str());
    else if (key == "--lan") lan = atoi(value.c_str());
    else if (key == "--hotspot") hotspot = atoi(value.c_str());
  }
  sim::World& w = sim::world();
  w.reason = reason == "brownout"  ? ESP_RST_BROWNOUT
             : reason == "crash"    ? ESP_RST_PANIC
             : reason == "watchdog" ? ESP_RST_TASK_WDT
             : reason == "restart"  ? ESP_RST_SW
                                    : ESP_RST_POWERON;
  if (!hardware.empty()) {
    sim::loadHardware(hardware);
    // A power cut or a brownout restarts the parts too. A restart of the board alone doesn't.
    if (reason == "power" || reason == "brownout") sim::powerCycleParts();
  }
  // After the hardware: settings kept beside the flash file are the newer ones.
  if (!flash.empty() && !sim::openFlash(flash)) {
    fprintf(stderr, "[sim] %s isn't a simulated flash\n", flash.c_str());
    return 2;
  }
  sim::bootloader();
  setvbuf(stdout, nullptr, _IOLBF, 0);
  printf("[sim] Clover boots on a simulated XIAO ESP32-C5 (%s). Type !help for the simulator.\n", reason.c_str());
  setup();
  if (web || lan) {
    const int port = web ? web : lan;
    if (!sim::listenOn(port, lan != 0)) {
      fprintf(stderr, "[sim] port %d is in use\n", port);
      return 2;
    }
    printf("[sim] serving on port %d\n", port);
  }
  if (hotspot) {
    if (!sim::listenOn(hotspot, false, true)) {
      fprintf(stderr, "[sim] port %d is in use\n", hotspot);
      return 2;
    }
    printf("[sim] the setup hotspot is on port %d\n", hotspot);
  }
  runner::startWatchdog();
  if (script.empty()) return runner::runInteractive();
  runner::lineNumber = 0;
  return runner::runScript(script, fromLine);
}
