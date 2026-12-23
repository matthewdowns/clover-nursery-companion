// The simulated board: pin levels, the supply, the button, the clock,
// and the room and sensor parts on the I²C bus.
#pragma once
#include <array>
#include <atomic>
#include <map>
#include <vector>
#include <stddef.h>
#include <stdint.h>
#include <string>
#include "esp_system.h"

namespace sim {

// What the simulated sensors sense.
struct Room {
  double co2 = 600;          // ppm
  double temperature = 21.5; // °C
  double humidity = 45;      // %RH
  double voc = 30000;        // SGP41 raw VOC signal: about 30000 in clean air, lower with more VOC
  double nox = 15000;        // SGP41 raw NOx signal
  double lux = 120;
};

// One LED as the strip shows it: PWM steps per channel.
struct Led {
  uint8_t r = 0, g = 0, b = 0, w = 0;
  bool operator==(const Led& o) const { return r == o.r && g == o.g && b == o.b && w == o.w; }
  bool operator!=(const Led& o) const { return !(*this == o); }
};
// What's soldered to the simulated board, whatever its firmware was told: two flowers, each a plate with one LED
// and a plate with six, of the kind with a white LED
constexpr int stripPlates = 4;
constexpr int stripLedsOn[stripPlates] = {1, 6, 1, 6};
constexpr int stripLength = 14;
constexpr char stripOrder[] = "GRBW";
constexpr double stripMilliampsPerChannel = 18;  // One channel at full

// A Wi-Fi network in range.
struct AccessPoint {
  std::string ssid;
  std::string password;
  int rssi = -55;
  bool fiveGHz = true;
  int channel = 36;
  std::string fault;  // Or "hidden", "noaddress", "refuses" or "overlaps"
};

// What the CO2 sensor was last told the air pressure is, in Pa, or 0 if nobody has since its power came on
uint32_t pressureTold();

// Parts that can be unplugged. The pod is the CO2 board and the VOC board together.
enum PartId { Co2Part, VocPart, LightPart, ClockPart, partCount };

struct World {
  uint32_t nowMs = 0;  // Simulated time: one millisecond per pass of the loop.
  double supplyVolts = 5.0;
  bool divider = true;  // The supply-sense resistors are connected.
  bool buttonDown = false;
  uint8_t mode[64] = {};
  uint8_t level[64] = {};
  esp_reset_reason_t reason = ESP_RST_POWERON;
  std::atomic<bool> watchdog {false};
  Room room;
  bool plugged[partCount] = {true, true, true, true};
  bool coinCell = true;
  double trueUtcAtBoot = 1767268800;   // The world's real time when this boot started: 2026-01-01 12:00 UTC.
  double clockUtcAtBoot = 1767268800;  // The DS3231's time then. It starts right.
  bool sntpStarted = false;
  bool clockStopped = false;           // The DS3231's oscillator-stop flag.
  bool pressureRefused = false;        // The CO2 sensor won't be told the air pressure.
  int jam = 0;                         // SDA held low: > 0 until that many SCL clocks, < 0 for good.
  bool wireStarted = false;
  bool rmtStarted = false;
  uint32_t rmtHz = 0;
  Led strip[stripLength];
  double stripPeakMilliamps = 0;  // The most the strip drew since the last !expect peak
  double stripStepMilliamps = 0;  // The biggest rise from one frame to the next since the last !expect step
  std::string stripFault;         // A frame the firmware should never have sent
  // Wi-Fi: a set-up home network by default, saved in flash and in range.
  std::vector<AccessPoint> networks {{"Home", "home-password", -55, true, 36, ""}};
  bool routerUp = true;
  std::map<std::string, std::string> nvs {{"wifi/ssid", "Home"}, {"wifi/pass", "home-password"}};
  // Two app slots. Each holds an image of a kind: good, crash (crashes 5 s after boot) or nowifi
  // (never joins Wi-Fi). Slot 0 starts with the good image that was flashed over USB.
  int otaRunning = 0;
  int otaNext = 0;
  std::string slotKind[2] = {"good", "empty"};
  int slotState[2] = {2, 0};  // esp_ota_img_states_t: 2 is valid
  int cutAtWrite = 0;  // The power is cut just before that many more settings are written. 0 for never
  std::string said;   // Console output since the last check.
  std::string input;  // Typed text waiting for the firmware console.
};

World& world();

// The sensor parts, in Parts.cpp.
uint8_t i2cWrite(uint8_t address, const uint8_t* data, size_t length);  // Wire's codes: 0 ok, 2 NACK, 5 timeout
size_t i2cRead(uint8_t address, uint8_t* data, size_t length);          // Bytes sent; 0 is a NACK.
void sclRose();  // A recovery clock on SCL
void plug(PartId part, bool in);
// Power to the parts was cut and restored: they start fresh, and the clock needs its coin cell.
void powerCycleParts();
// Wi-Fi, in Network.cpp.
std::string saveNetworks();
void loadNetworks(const std::string& hex);
std::string saveFlash();
void loadFlash(const std::string& hex);
bool hotspotOn();
bool wifiJoined();
// The board's own address on its hotspot or on home Wi-Fi, and the hotspot's as text
std::array<uint8_t, 4> boardAddress(bool hotspot);
std::string hotspotHost();
// Whether an IPv4 packet that a phone on the hotspot sends to this address reaches lwIP, which would pass
// it on to home Wi-Fi if it isn't Clover's own
bool sendOverHotspot(const std::array<uint8_t, 4>& to);
// A name lookup from a phone on the hotspot. False if nothing listens there. The answer comes a few
// passes later, or stays empty.
bool askName(const std::string& packet);
std::string nameAnswer();

// Updates, in Ota.cpp.
void bootloader();  // Picks the slot to run, and rolls back a trial that rebooted.
const std::string& runningKind();
std::string saveOta();
void loadOta(const std::string& saved);
// Sends an HTTP request to the firmware's handlers. Returns the status line; the body goes in `reply`.
// With stallAt, the sender goes quiet after that many bytes of the body.
// The same server also answers this computer's browsers once listenOn() has opened a port. serveHttp()
// takes one turn of the server's task and is called between passes of the loop. In Http.cpp.
// everyone: phones on this network too, not only this computer. hotspot: this port is the setup
// hotspot's side of the board, and only answers while the hotspot is on.
bool listenOn(int port, bool everyone, bool hotspot = false);
void serveHttp();
bool httpBusy();  // A request is being handled, perhaps waiting on a slow sender
std::string http(const std::string& method, const std::string& uri,
                 const std::map<std::string, std::string>& headers, const std::string& body, std::string& reply,
                 size_t stallAt = SIZE_MAX, std::string* head = nullptr, bool hotspot = false);

// The storage partition, in Flash.cpp, kept in a file if one is named.
bool openFlash(const std::string& path);
void nvsChanged();  // Keeps the settings beside it, as <path>.nvs
void eraseFlash();
void garbleFlash();  // Its first two blocks hold nonsense, so nothing can mount it.
uint32_t flashErases();

// The firmware's own tasks, in Tasks.cpp. One turn each, for those whose delay is over.
void runTasks();

// The LED strip, in Strip.cpp.
double stripMilliamps();
void stripDark();  // The power was cut: the LEDs forget their colours.

// The hardware state that outlives a simulated restart, as one word, and back.
std::string saveHardware();
void loadHardware(const std::string& saved);

// Internet time, in Sim.cpp: false if the firmware isn't listening.
bool deliverNtp(double utc);

// Ends this simulated boot. The launcher (tools/v2.py sim) starts the next one with the reason.
[[noreturn]] void restart(const char* reason);

}  // namespace sim
