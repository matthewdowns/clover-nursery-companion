#include <DHT.h>
#include <ESP8266WebServer.h>
#include <ESP8266mDNS.h>
#include <Updater.h>
#include <bearssl/bearssl_hmac.h>
#include <ESP8266WiFi.h>
#include <LittleFS.h>
#include <math.h>
#include <strings.h>

#include "CareCsv.h"
#include "CareBackup.h"
#include "ClimateArchive.h"
#include "DashboardGzip.h"
#include "DashboardQr.h"
#include "DashboardIcon.h"
#include "FamilyJournal.h"
#include "Garden.h"
#include "Flowers.h"
#include "JsonText.h"
#include "Keepsakes.h"
#include "Timeline.h"

namespace {

// Set this to DHT11 if that is the model printed on the sensor.
constexpr uint8_t sensorType = DHT22;
constexpr uint8_t sensorPin = D5;

constexpr uint32_t sampleIntervalMs = 10000;
constexpr uint32_t trendIntervalMs = 600000;
ClimatePoint climateTrend[climateCapacity];
ClimateArchive climateArchive;
size_t trendCount;
size_t trendNext;
uint32_t lastTrend;
uint32_t trendSession;
uint32_t trendEpochOffset;
constexpr char passwordPath[] = "/web-ap.key";
constexpr char networkPath[] = "/web-wifi.v1";
constexpr char tempPath[] = "/web.tmp";
constexpr char dataResetMarker[] = "/data-reset.pending";
constexpr char dataGenerationPath[] = "/data-generation.v1";
uint32_t dataGeneration;
constexpr char clientHeader[] = "X-Nursery-Client";
constexpr char restoreHeader[] = "X-Nursery-Restore";
constexpr uint32_t joinTimeoutMs = 15000;
constexpr uint32_t reconnectIntervalMs = 30000;

struct HomeNetwork {
  char ssid[33];
  char password[65];
};

DHT sensor(sensorPin, sensorType);
ESP8266WebServer server(80);
Timeline timeline;
uint32_t sharedTimerId;
uint32_t sharedTimerStart;
uint32_t sharedTimerSeen;
uint8_t sharedTimerBy;
enum class RestoreStatus { Idle, Receiving, Ready, Invalid, Unavailable, NotEmpty };
RestoreStatus restoreStatus = RestoreStatus::Idle;
CareBackup restoreFrame;
uint32_t restoreNonce;
bool storageReady;
bool timelineReady;
bool sampled;
bool sensorError;
float temperature = NAN;
float humidity = NAN;
uint32_t lastSample;
uint32_t lastGoodSample;
uint32_t historyVersion;
uint32_t familyVersion;
// Changes when hearts, lines, growth or signatures change, so phones know to reload them.
uint32_t keepsakeVersion;
char accessPointName[28];
char accessPointPassword[17];
bool homeMode;
bool savedHomeNetwork;
bool homeJoinFailed;
uint32_t homeSeenAt;
uint32_t homeRetryAt;
bool serverReady;
bool mdnsRunning;
bool localNameReady;
IPAddress advertisedAddress;
uint32_t lastNameAttempt;
bool restarting;
uint32_t restartAt;
enum class ResetKind { None, Data, Factory };
ResetKind resetKind = ResetKind::None;
uint32_t resetToken;
uint32_t resetPreparedAt;
IPAddress resetClient;
bool resetRebootPending;

constexpr char lightPath[]="/flowers.v1";
Flowers::Engine lights;
uint32_t lightVersion;
bool lightClock;
uint32_t midnightOffset;

unsigned long secondsUp() { return static_cast<uint32_t>(micros64()/1000000ULL); }
int localMinute() {
  return lightClock ? int(((secondsUp()%86400+midnightOffset)%86400)/60) : -1;
}

void updateLights(bool force=false) {
  static uint32_t last;
  static Flowers::Pair previous{};
  uint32_t now=millis();
  if (!force && now-last<Flowers::frameMs) return;
  last=now;
  if (sharedTimerId && now-sharedTimerSeen>=7200000UL) sharedTimerId=sharedTimerStart=0;
  Flowers::Pair value=lights.update(now,localMinute(),sharedTimerId!=0);
  if (previous.left!=value.left) analogWrite(D7,value.left);
  if (previous.right!=value.right) analogWrite(D6,value.right);
  previous=value;
}

void lightCue(Flowers::Cue cue) {
  lights.trigger(cue,millis(),localMinute());
}
void lightingState(char* buf,size_t n) {
  const auto& c=lights.cfg;
  snprintf(buf,n,"[%lu,%u,%u,%u,%u,%u,%u,%d]",(unsigned long)lightVersion,
    unsigned(c.level),unsigned(c.mode),unsigned(c.flags),unsigned(c.start),unsigned(c.end),unsigned(c.night),localMinute());
}

bool readFile(const char* path, void* value, size_t length) {
  File file = LittleFS.open(path, "r");
  return file && file.size() == length &&
         file.read(static_cast<uint8_t*>(value), length) == length;
}

bool saveFile(const char* path, const void* value, size_t length) {
  uint8_t check[sizeof(HomeNetwork)];
  if (length > sizeof(check)) {
    return false;
  }
  File file = LittleFS.open(tempPath, "w");
  if (!file) {
    return false;
  }
  const size_t bytes = file.write(static_cast<const uint8_t*>(value), length);
  file.close();
  return bytes == length && readFile(tempPath, check, length) &&
         memcmp(check, value, length) == 0 && LittleFS.rename(tempPath, path);
}

void getPassword(char (&password)[17], bool configReady) {
  if (configReady && readFile(passwordPath, password, 16) &&
      strspn(password, "0123456789abcdef") == 16) {
    return;
  }
  const auto first = static_cast<unsigned long>(ESP.random());
  const auto second = static_cast<unsigned long>(ESP.random());
  snprintf(password, sizeof(password), "%08lx%08lx", first, second);
  if (!configReady || !saveFile(passwordPath, password, 16)) {
    Serial.println(F("Wi-Fi password will change at the next reset."));
  }
}

void printConnection() {
  if (homeMode) {
    if (WiFi.status() == WL_CONNECTED) {
      Serial.print(F("\nDashboard: http://"));
      Serial.println(WiFi.localIP());
      if (localNameReady) {
        Serial.print(F("Local name: "));
        Serial.println(dashboardAddress);
      }
    } else {
      Serial.println(F("Waiting to reconnect to home Wi-Fi."));
    }
  }
  Serial.printf("\nHotspot Wi-Fi network: %s\nHotspot Wi-Fi password: %s\n", accessPointName, accessPointPassword);
  if (!homeMode) {
    Serial.println(F("Open http://192.168.4.1 on a phone connected to this network."));
  }
  Serial.println(F("Send ? for connection details or ! to forget home Wi-Fi."));
}

void updateLocalName() {
  const IPAddress address = WiFi.localIP();
  const bool connected = homeMode && WiFi.status() == WL_CONNECTED && address != IPAddress();
  if (mdnsRunning && (!connected || advertisedAddress != address)) {
    localNameReady = mdnsRunning = false;
    MDNS.end();
    lastNameAttempt = 0;
  }
  if (!connected) return;
  const uint32_t now = millis();
  if (!mdnsRunning && (!lastNameAttempt || now - lastNameAttempt >= 5000)) {
    lastNameAttempt = now;
    MDNS.setHostProbeResultCallback([](String, bool available) { localNameReady = available; });
    mdnsRunning = MDNS.begin(dashboardHostname);
    if (mdnsRunning) {
      advertisedAddress = address;
      MDNS.addService("http", "tcp", 80);
    }
  }
  if (mdnsRunning) MDNS.update();
}

bool homeLinkReady() {
  return WiFi.status() == WL_CONNECTED && WiFi.localIP() != IPAddress();
}

bool startNetwork(bool configReady) {
  HomeNetwork network{};
  savedHomeNetwork = configReady && readFile(networkPath, &network, sizeof(network)) &&
      network.ssid[0] && network.ssid[32] == '\0' && network.password[64] == '\0';
  if (savedHomeNetwork) {
    Serial.println(F("Joining saved home Wi-Fi..."));
    WiFi.hostname(accessPointName);
    WiFi.setAutoReconnect(true);
    WiFi.begin(network.ssid, network.password);
    const uint32_t started = millis();
    while (!homeLinkReady() && millis() - started < joinTimeoutMs) {
      delay(50);
    }
    if (homeLinkReady()) {
      homeSeenAt = millis();
      homeMode = true;
      return true;
    }
    homeJoinFailed = true;
    homeRetryAt = millis();
    Serial.println(F("Could not join home Wi-Fi. Starting the hotspot and continuing to retry."));
    return WiFi.softAP(accessPointName, accessPointPassword);
  }
  WiFi.setAutoReconnect(false);
  WiFi.disconnect();
  WiFi.mode(WIFI_AP);
  return WiFi.softAP(accessPointName, accessPointPassword);
}

void updateNetwork() {
  if (!savedHomeNetwork || restarting) return;
  const uint32_t now = millis();
  if (homeLinkReady()) {
    homeSeenAt = now;
    if (!homeMode && WiFi.enableAP(false)) {
      homeMode = true;
      homeJoinFailed = false;
      Serial.print(F("\nHome Wi-Fi restored. Dashboard: http://"));
      Serial.println(WiFi.localIP());
    }
    return;
  }
  if (homeMode && now - homeSeenAt >= joinTimeoutMs) {
    homeSeenAt = now;
    if (WiFi.softAP(accessPointName, accessPointPassword)) {
      homeMode = false;
      homeJoinFailed = true;
      homeRetryAt = now;
      Serial.println(F("\nHome Wi-Fi unavailable. Starting the hotspot and continuing to retry."));
    }
  }
  if (!homeMode && now - homeRetryAt >= reconnectIntervalMs) {
    homeRetryAt = now;
    WiFi.reconnect();
  }
}

void saveNetwork() {
  if (homeMode || server.client().localIP() != WiFi.softAPIP()) {
    server.send(404, F("text/plain"), F("Wi-Fi setup is available on the Nursery hotspot."));
    return;
  }
  if (server.header(clientHeader) != "1") {
    server.send(403, F("text/plain"), F("Open the setup form on the Nursery hotspot."));
    return;
  }
  if (restarting) {
    server.send(409, F("text/plain"), F("The NodeMCU is restarting."));
    return;
  }
  const String ssid = server.arg("ssid");
  const String password = server.arg("password");
  const size_t passwordLength = password.length();
  const bool hexKey = passwordLength == 64 &&
      strspn(password.c_str(), "0123456789abcdefABCDEF") == 64;
  if (ssid.length() == 0 || ssid.length() > 32 || strlen(ssid.c_str()) != ssid.length() ||
      passwordLength < 8 || (passwordLength > 63 && !hexKey) ||
      strlen(password.c_str()) != passwordLength) {
    server.send(400, F("text/plain"), F("Enter a Wi-Fi name and a valid WPA password."));
    return;
  }
  HomeNetwork network{};
  ssid.toCharArray(network.ssid, sizeof(network.ssid));
  password.toCharArray(network.password, sizeof(network.password));
  if (!storageReady || !saveFile(networkPath, &network, sizeof(network))) {
    server.send(503, F("text/plain"), F("Could not save Wi-Fi settings."));
    return;
  }
  server.sendHeader(F("Cache-Control"), F("no-store"));
  server.send(202, F("application/json"), F("{\"saved\":true}"));
  restartAt = millis();
  restarting = true;
}

void sampleClimate() {
  const uint32_t now = millis();
  if ((!sampled && now < 2000) || (sampled && now - lastSample < sampleIntervalMs)) {
    return;
  }
  sampled = true;
  lastSample = now;
  const float degrees = sensor.readTemperature();
  const float relativeHumidity = sensor.readHumidity();
  sensorError = !isfinite(degrees) || !isfinite(relativeHumidity) ||
                degrees < -40 || degrees > 85 || relativeHumidity < 0 || relativeHumidity > 100;
  if (!sensorError) {
    temperature = degrees;
    humidity = relativeHumidity;
    lastGoodSample = now;
  }
  if (!trendCount || now - lastTrend >= trendIntervalMs) {
    lastTrend = now;
    const auto uptime = static_cast<uint32_t>(micros64() / 1000000ULL);
    const ClimatePoint point{uptime, sensorError ? noClimateReading : static_cast<int16_t>(lroundf(degrees * 10)),
        sensorError ? noClimateReading : static_cast<int16_t>(lroundf(relativeHumidity * 10))};
    climateTrend[trendNext] = point;
    trendNext = (trendNext + 1) % climateCapacity;
    if (trendCount < climateCapacity) ++trendCount;
    if (trendEpochOffset && climateArchive.add({trendEpochOffset + uptime, point.temperature, point.humidity})) {
      climateArchive.checkpoint();
    }
  }
}

void sendTrend() {
  const auto detail = server.arg("details");
  const bool archived = detail == "2";
  const bool timestamped = archived || detail == "1";
  const auto uptime = static_cast<unsigned long>(micros64() / 1000000ULL);
  server.sendHeader(F("Cache-Control"), F("no-store"));
  if (!server.chunkedResponseModeStart(200, "application/json")) {
    server.send(505, F("text/plain"), F("This endpoint requires HTTP/1.1."));
    return;
  }
  char chunk[150];
  if (archived) {
    snprintf(chunk, sizeof(chunk), "{\"stepSeconds\":%lu,\"nowEpoch\":%lu,\"session\":%lu,\"persistent\":%s,\"samples\":[",
             static_cast<unsigned long>(trendIntervalMs / 1000), trendEpochOffset ? trendEpochOffset + uptime : 0UL,
             static_cast<unsigned long>(trendSession), climateArchive.healthy() ? "true" : "false");
  } else if (timestamped) {
    snprintf(chunk, sizeof(chunk), "{\"stepSeconds\":%lu,\"uptimeSeconds\":%lu,\"session\":%lu,\"samples\":[",
             static_cast<unsigned long>(trendIntervalMs / 1000), uptime, static_cast<unsigned long>(trendSession));
  } else {
    snprintf(chunk, sizeof(chunk), "{\"stepMinutes\":10,\"ageMinutes\":%lu,\"points\":[",
             trendCount ? static_cast<unsigned long>((millis() - lastTrend) / 60000) : 0UL);
  }
  server.sendContent(chunk);
  const size_t count = archived ? climateArchive.size() : trendCount;
  for (size_t i = 0; i < count; ++i) {
    const auto& point = archived ? climateArchive.at(i) : climateTrend[(trendNext + climateCapacity - trendCount + i) % climateCapacity];
    const bool valid = point.temperature != noClimateReading;
    if (timestamped && valid) {
      snprintf(chunk, sizeof(chunk), "%s[%lu,%d,%d]", i ? "," : "", static_cast<unsigned long>(point.seconds),
               point.temperature, point.humidity);
    } else if (timestamped) {
      snprintf(chunk, sizeof(chunk), "%s[%lu,null,null]", i ? "," : "", static_cast<unsigned long>(point.seconds));
    } else if (!valid) {
      snprintf(chunk, sizeof(chunk), "%snull", i ? "," : "");
    } else {
      snprintf(chunk, sizeof(chunk), "%s[%d,%d]", i ? "," : "", point.temperature, point.humidity);
    }
    server.sendContent(chunk);
    if (i % 16 == 0) yield();
  }
  server.sendContent("]}");
  server.chunkedResponseFinalize();
}

// The timer's fields, without braces, for the status poll and the timer's own reply.
void sharedTimerFields(char* out, size_t size) {
  constexpr unsigned long timerLifetime = 2UL * 60 * 60 * 1000;
  const bool timerFresh = sharedTimerId && millis() - sharedTimerSeen < timerLifetime;
  snprintf(out, size, "\"timerId\":%lu,\"timerSince\":%lu,\"timerBy\":%u",
      timerFresh ? static_cast<unsigned long>(sharedTimerId) : 0UL,
      timerFresh ? static_cast<unsigned long>(sharedTimerStart) : 0UL,
      timerFresh ? static_cast<unsigned>(sharedTimerBy) : 0U);
}

// Writes a reading to one decimal place, like 21.5 or -0.5. Builds leave out printf's decimal
// support to save flash, so this works in whole tenths.
void formatTenths(char* out, size_t size, float value) {
  const long scaled = lroundf(value * 10);
  const unsigned long magnitude = static_cast<unsigned long>(scaled < 0 ? -scaled : scaled);
  snprintf(out, size, "%s%lu.%lu", scaled < 0 ? "-" : "", magnitude / 10, magnitude % 10);
}

void sendStatus(uint32_t savedId = 0) {
  char degrees[12] = "null";
  char relativeHumidity[12] = "null";
  char sampleAge[12] = "null";
  if (isfinite(temperature)) {
    formatTenths(degrees, sizeof(degrees), temperature);
    formatTenths(relativeHumidity, sizeof(relativeHumidity), humidity);
    snprintf(sampleAge, sizeof(sampleAge), "%lu", static_cast<unsigned long>((millis() - lastGoodSample) / 1000));
  }
  // Each compact recent row is at most 39 bytes, plus the separators.
  char recent[128] = "[";
  size_t length = 1;
  for (const auto& entry : timeline.recentCare()) {
    if (!entry.id) break;
    length += snprintf(recent + length, sizeof(recent) - length, "%s[%lu,%lu,%u,%u,%u,%u]",
        length == 1 ? "" : ",", static_cast<unsigned long>(entry.id),
        static_cast<unsigned long>(entry.epoch), static_cast<unsigned>(entry.kind),
        static_cast<unsigned>(entry.subtype), static_cast<unsigned>(entry.amount),
        static_cast<unsigned>(entry.caregiver));
  }
  strcpy(recent + length, "]");
  char response[900], lightData[96], timerData[70];
  lightingState(lightData,sizeof(lightData));
  sharedTimerFields(timerData, sizeof(timerData));
  const auto& bottle = timeline.latestBottle();
  const auto& feed = timeline.latestRecord(EventKind::Feed);
  const auto& diaper = timeline.latestRecord(EventKind::Diaper);
  snprintf(response, sizeof(response),
           "{\"temperatureC\":%s,\"humidity\":%s,\"sensorError\":%s,\"sampleAgeSeconds\":%s,"
           "\"storageReady\":%s,\"lastFeed\":%lu,\"lastDiaper\":%lu,"
           "\"setupMode\":%s,\"homeJoinFailed\":%s,\"historyVersion\":%lu,\"familyVersion\":%lu,\"keepsakeVersion\":%lu,"
           "\"feedDetails\":[%u,%u,%u,%u],\"nursing\":[%lu,%u],\"bottleDetails\":[%u,%u],\"diaperDetails\":[%u,%u,%u],\"savedId\":%lu,\"trendClockReady\":%s,\"dataGeneration\":%lu,\"recentCare\":%s,\"lights\":%s,%s}",
           degrees, relativeHumidity, sensorError ? "true" : "false", sampleAge,
           timelineReady ? "true" : "false", static_cast<unsigned long>(timeline.latest(EventKind::Feed)),
           static_cast<unsigned long>(timeline.latest(EventKind::Diaper)), homeMode ? "false" : "true",
           homeJoinFailed ? "true" : "false", static_cast<unsigned long>(historyVersion), static_cast<unsigned long>(familyVersion), static_cast<unsigned long>(keepsakeVersion),
           static_cast<unsigned>(feed.subtype), static_cast<unsigned>(feed.quantity), static_cast<unsigned>(feed.caregiver()),
           static_cast<unsigned>(feed.side()), static_cast<unsigned long>(timeline.latestNursing().epoch),
           static_cast<unsigned>(timeline.latestNursing().side),
           static_cast<unsigned>(bottle.subtype), static_cast<unsigned>(bottle.quantity),
           static_cast<unsigned>(diaper.subtype), static_cast<unsigned>(diaper.fullness), static_cast<unsigned>(diaper.caregiver()), static_cast<unsigned long>(savedId),
           trendEpochOffset ? "true" : "false", static_cast<unsigned long>(dataGeneration), recent, lightData, timerData);
  server.sendHeader(F("Cache-Control"), F("no-store"));
  server.send(200, F("application/json"), response);
}

bool parseNumber(const String& value, uint32_t& number) {
  if (value.isEmpty()) {
    number = 0;
    return true;
  }
  const char* digits = value.c_str();
  if (value.length() > 10 || strspn(digits, "0123456789") != value.length()) return false;
  const auto parsed = strtoull(digits, nullptr, 10);
  if (parsed > UINT32_MAX) return false;
  number = static_cast<uint32_t>(parsed);
  return true;
}

void syncTrendClock() {
  if (server.header(clientHeader) != "1") {
    server.send(403, F("text/plain"), F("This request must come from the Clover Nursery Companion page or app."));
    return;
  }
  uint32_t epoch;
  const auto uptime = static_cast<uint32_t>(micros64() / 1000000ULL);
  if (!parseNumber(server.arg("epoch"), epoch) || epoch < minimumTimestamp || epoch > maximumTimestamp ||
      epoch <= uptime || (!trendEpochOffset && climateArchive.latest() > epoch + 60)) {
    server.send(400, F("text/plain"), F("Check your phone's date and time."));
    return;
  }
  if (!trendEpochOffset) {
    trendEpochOffset = epoch - uptime;
    for (size_t i = 0; i < trendCount; ++i) {
      const auto& point = climateTrend[(trendNext + climateCapacity - trendCount + i) % climateCapacity];
      climateArchive.add({trendEpochOffset + point.seconds, point.temperature, point.humidity});
    }
    climateArchive.checkpoint();
  }
  server.sendHeader(F("Cache-Control"), F("no-store"));
  server.send(200, F("application/json"), F("{\"clockReady\":true}"));
}

void sendJsonString(const char* value) {
  char chunk[128];
  size_t used = 0;
  chunk[used++] = '"';
  for (const auto* character = reinterpret_cast<const uint8_t*>(value); *character; ++character) {
    if (sizeof(chunk) - used < 6) {
      server.sendContent(chunk, used);
      used = 0;
    }
    char escaped[6];
    const size_t length = escapeJsonByte(*character, escaped);
    memcpy(chunk + used, escaped, length);
    used += length;
  }
  if (used == sizeof(chunk)) {
    server.sendContent(chunk, used);
    used = 0;
  }
  chunk[used++] = '"';
  server.sendContent(chunk, used);
}

bool familyResponse() {
  server.sendHeader(F("Cache-Control"), F("no-store"));
  if (server.chunkedResponseModeStart(200, "application/json")) return true;
  server.send(505, F("text/plain"), F("This endpoint requires HTTP/1.1."));
  return false;
}

bool requireDashboardClient() {
  if (server.header(clientHeader) == "1") return true;
  server.send(403, F("text/plain"), F("Open the Clover Nursery Companion dashboard to make changes."));
  return false;
}

bool requireCurrentDataGeneration() {
  uint32_t generation;
  if (parseNumber(server.arg("generation"), generation) && generation == dataGeneration) return true;
  server.send(412, F("text/plain"), F("This entry predates a data reset. Refresh the dashboard."));
  return false;
}

void changeLights() {
  if (!requireDashboardClient()) return;
  if (!server.arg("generation").length()) {server.send(400,F("text/plain"),F("Missing generation."));return;}
  if (!requireCurrentDataGeneration()) return;
  const String action=server.arg("action");
  bool played=false;
  if (action=="clock" || action=="save") {
    uint32_t seconds;
    if (!server.arg("seconds").length() || !parseNumber(server.arg("seconds"),seconds) || seconds>=86400) {
      server.send(400,F("text/plain"),F("Check the local time.")); return;
    }
    if (action=="save") {
      uint32_t revision;
      if (!server.arg("revision").length() || !parseNumber(server.arg("revision"),revision) || revision!=lightVersion) {
        server.send(409,F("text/plain"),F("Lighting changed on another device. Refreshing settings."));return;
      }
      constexpr const char* keys[]={"level","mode","flags","start","end","night"};
      constexpr uint32_t maxVal[]={100,4,15,1439,1439,100};
      uint32_t v[6];
      for (unsigned i=0;i<6;i++) {
        const auto arg=server.arg(keys[i]);
        if (arg.isEmpty() || !parseNumber(arg,v[i]) || v[i]>maxVal[i]) {
          server.send(400,F("text/plain"),F("Invalid lighting settings.")); return;
        }
      }
      Flowers::Settings c;
      c.level=v[0]; c.mode=v[1]; c.flags=v[2]; c.start=v[3]; c.end=v[4]; c.night=v[5];
      if (!c.valid()) {server.send(400,F("text/plain"),F("Choose different start and end times."));return;}
      if (memcmp(&lights.cfg,&c,sizeof(c))) {
        if (!storageReady || !saveFile(lightPath,&c,sizeof(c))) {
          if (!c.level) { lights.cfg.level=0; lights.cue=Flowers::Idle; ++lightVersion; updateLights(true); }
          server.send(503,F("text/plain"),F("Could not store lighting settings."));return;
        }
        lights.cfg=c;
        lights.cue=Flowers::Idle;
        ++lightVersion;
      }
    }
    midnightOffset=(86400+seconds-secondsUp()%86400)%86400;
    lightClock=true;
    updateLights(true);
  } else if (action=="cue") {
    uint32_t id;
    if (!parseNumber(server.arg("id"),id) || id<Flowers::Letter || id>Flowers::Preview) {
      server.send(400,F("text/plain"),F("Unknown light effect."));return;
    }
    played=lights.trigger(static_cast<Flowers::Cue>(id),millis(),localMinute());
  } else { server.send(400,F("text/plain"),F("Unknown lighting action."));return; }
  char data[96],body[140];
  lightingState(data,sizeof(data));
  snprintf(body,sizeof(body),"{\"lights\":%s,\"played\":%s}",data,played?"true":"false");
  server.send(200,F("application/json"),body);
}

void sendSharedTimer() {
  char response[72] = "{";
  sharedTimerFields(response + 1, sizeof(response) - 2);
  strcat(response, "}");
  server.sendHeader(F("Cache-Control"), F("no-store"));
  server.send(200, F("application/json"), response);
}

void updateSharedTimer() {
  if (!requireDashboardClient() || !requireCurrentDataGeneration()) return;
  uint32_t id, epoch, by;
  if (!parseNumber(server.arg("id"), id) || !id || !parseNumber(server.arg("epoch"), epoch) ||
      !parseNumber(server.arg("caregiver"), by) || by > caregiverLimit ||
      (epoch && (epoch < minimumTimestamp || epoch > maximumTimestamp))) {
    server.send(400, F("text/plain"), F("Invalid timer."));
    return;
  }
  if (!epoch) {
    if (sharedTimerId == id) sharedTimerId = sharedTimerStart = 0;
  } else if (!sharedTimerId || sharedTimerId == id || epoch > sharedTimerStart ||
      millis() - sharedTimerSeen >= 2UL * 60 * 60 * 1000) {
    // A refresh from the same phone keeps the person who started the feed.
    if (sharedTimerId != id || by) sharedTimerBy = by;
    sharedTimerId = id;
    sharedTimerStart = epoch;
    sharedTimerSeen = millis();
  }
  sendSharedTimer();
}

void sendFirsts() {
  uint32_t before;
  if (!parseNumber(server.arg("before"), before) || before > firstsLimit) {
    server.send(400, F("text/plain"), F("Invalid firsts page."));
    return;
  }
  File file;
  size_t count;
  if (!storageReady || !countFirsts(file, count)) {
    server.send(503, F("text/plain"), F("Could not read the firsts book."));
    return;
  }
  if (!familyResponse()) return;
  server.sendContent("{\"firsts\":[");
  size_t cursor = before && before < count ? before : count;
  const size_t end = cursor > 12 ? cursor - 12 : 0;
  char chunk[72];
  bool comma = false;
  for (; cursor > end; --cursor) {
    First memory{};
    if (!file.seek((cursor - 1) * sizeof(memory)) || !readFirst(file, memory)) {
      server.client().stop();
      return;
    }
    snprintf(chunk, sizeof(chunk), "%s[%lu,%lu,%u,", comma ? "," : "", static_cast<unsigned long>(memory.id),
        static_cast<unsigned long>(memory.epoch), static_cast<unsigned>(memory.author));
    server.sendContent(chunk);
    sendJsonString(memory.text);
    server.sendContent("]");
    comma = true;
  }
  snprintf(chunk, sizeof(chunk), "],\"before\":%u,\"count\":%u}", static_cast<unsigned>(end), static_cast<unsigned>(count));
  server.sendContent(chunk);
  server.chunkedResponseFinalize();
}

void saveFirst() {
  if (!requireDashboardClient() || !requireCurrentDataGeneration()) return;
  First memory{};
  uint32_t author;
  String text = server.arg("text");
  text.trim();
  if (!parseNumber(server.arg("author"), author) || author < 1 || author > 2 ||
      !parseNumber(server.arg("id"), memory.id) || !memory.id ||
      !parseNumber(server.arg("epoch"), memory.epoch) || memory.epoch < minimumTimestamp ||
      memory.epoch > maximumTimestamp || !text.length() || text.length() > familyTextLimit ||
      strlen(text.c_str()) != text.length()) {
    server.send(400, F("text/plain"), F("Choose an author and enter a short memory."));
    return;
  }
  memory.author = author;
  text.toCharArray(memory.text, sizeof(memory.text));
  const auto saved = storageReady ? appendFirst(memory) : FirstSave::Failed;
  if (saved == FirstSave::Conflict) server.send(409, F("text/plain"), F("That memory identifier already exists."));
  else if (saved == FirstSave::Full) server.send(409, F("text/plain"), F("The firsts book is full. You can still download it."));
  else if (saved == FirstSave::Failed) server.send(503, F("text/plain"), F("Could not save the memory."));
  else {
    if (saved == FirstSave::Saved) { ++historyVersion; lightCue(Flowers::First); }
    sendFirsts();
  }
}

// Only the compressed page is stored. Every browser accepts gzip, and keeping one copy leaves
// flash for features. Phones keep the page and download it again only after a firmware update.
// Adding Clover to a phone's home screen opens it full screen, with this name and icon.
void sendAppIcon() {
  server.sendHeader(F("Cache-Control"), F("max-age=604800"));
  server.send_P(200, PSTR("image/png"), reinterpret_cast<PGM_P>(appIcon), sizeof(appIcon));
}

void sendAppManifest() {
  server.sendHeader(F("Cache-Control"), F("no-cache"));
  server.send_P(200, PSTR("application/manifest+json"), appManifest);
}

void sendDashboard() {
  server.sendHeader(F("Cache-Control"), F("no-cache"));
  server.sendHeader(F("ETag"), dashboardTag);
  if (server.header(F("If-None-Match")) == dashboardTag) {
    server.send(304);
    return;
  }
  server.sendHeader(F("Content-Encoding"), F("gzip"));
  server.send_P(200, PSTR("text/html; charset=utf-8"), reinterpret_cast<PGM_P>(dashboardGzip), sizeof(dashboardGzip));
}

void sendDeviceInfo() {
  FSInfo filesystem{};
  const bool usable = storageReady && LittleFS.info(filesystem) && filesystem.totalBytes &&
      filesystem.usedBytes <= filesystem.totalBytes;
  const bool joined = homeMode && WiFi.status() == WL_CONNECTED;
  const IPAddress address = homeMode ? WiFi.localIP() : WiFi.softAPIP();
  const String network = homeMode ? (joined ? WiFi.SSID() : String{}) : String(accessPointName);
  const char* sensorModel = sensorType == DHT11 ? "DHT11" : sensorType == DHT21 ? "DHT21" : "DHT22";
  const char* climateState = sensorError ? "unavailable" : isfinite(temperature) ? "ready" : "waiting";
  char signal[12] = "null";
  if (joined) snprintf(signal, sizeof(signal), "%ld", static_cast<long>(WiFi.RSSI()));

  server.sendHeader(F("Cache-Control"), F("no-store"));
  if (!server.chunkedResponseModeStart(200, "application/json")) {
    server.send(505, F("text/plain"), F("This endpoint requires HTTP/1.1."));
    return;
  }
  char chunk[420];
  snprintf(chunk, sizeof(chunk),
           "{\"mode\":\"%s\",\"address\":\"%s\",\"rssi\":%s,\"sensor\":\"%s\",\"sensorStatus\":\"%s\","
           "\"uptimeSeconds\":%lu,\"flashBytes\":%lu,\"heapBytes\":%lu,\"storageTotalBytes\":%lu,"
           "\"storageFreeBytes\":%lu,\"logging\":%s,\"dashboardUrl\":\"%s\",\"ssid\":",
           homeMode ? (joined ? "home" : "disconnected") : "hotspot", address.toString().c_str(), signal,
           sensorModel, climateState, static_cast<unsigned long>(micros64() / 1000000ULL),
           static_cast<unsigned long>(ESP.getFlashChipRealSize()), static_cast<unsigned long>(ESP.getFreeHeap()),
           usable ? static_cast<unsigned long>(filesystem.totalBytes) : 0UL,
           usable ? static_cast<unsigned long>(filesystem.totalBytes - filesystem.usedBytes) : 0UL,
           timelineReady ? "true" : "false", joined && localNameReady ? dashboardAddress : "");
  server.sendContent(chunk);
  sendJsonString(network.c_str());
  char slots[12] = "null";
  if (timelineReady) snprintf(slots, sizeof(slots), "%u", static_cast<unsigned>(timeline.size()));
  snprintf(chunk, sizeof(chunk), ",\"careSlotsUsed\":%s,\"careSlotLimit\":%u,\"careEvictBatch\":%u}",
           slots, static_cast<unsigned>(Timeline::capacity()), static_cast<unsigned>(Timeline::evictionBatch()));
  server.sendContent(chunk);
  server.chunkedResponseFinalize();
}

void sendCareRow(const CareEvent& event, bool comma) {
  char chunk[100];
  snprintf(chunk, sizeof(chunk), "%s[%lu,%lu,%u,%u,%u,%u,", comma ? "," : "",
           static_cast<unsigned long>(event.id), static_cast<unsigned long>(event.epoch),
           static_cast<unsigned>(event.kind), static_cast<unsigned>(event.subtype),
           static_cast<unsigned>(event.quantity), static_cast<unsigned>(event.fullness));
  server.sendContent(chunk);
  sendJsonString(event.notes);
  snprintf(chunk, sizeof(chunk), ",%u,%u,%u,%lu,%u]", static_cast<unsigned>(event.stoolColor()),
           static_cast<unsigned>(event.stoolTexture()), static_cast<unsigned>(event.seediness()),
           static_cast<unsigned long>(event.requestId), static_cast<unsigned>(event.caregiver()));
  server.sendContent(chunk);
}

struct CarePosition {
  uint32_t epoch;
  uint32_t id;
  uint32_t index;
  bool newerThan(const CarePosition& other) const {
    return epoch > other.epoch || (epoch == other.epoch && id > other.id);
  }
};

bool noteMatches(const char* note, const char* query, size_t length) {
  if (!length) return true;
  for (const char* at = note; *at; ++at) {
    if (strncasecmp(at, query, length) == 0) return true;
  }
  return false;
}

void sendChronologicalPage(uint32_t start, uint32_t end, CarePosition cursor, int filterKind,
                          const char* query = "", size_t queryLength = 0) {
  constexpr size_t pageSize = 12;
  CarePosition positions[pageSize + 1]{};
  unsigned totals[2]{}, people[4]{};
  Timeline::Reader reader(timeline);
  for (size_t index = 0; index < timeline.size(); ++index) {
    CareEvent event{};
    // Notes are read only to search them.
    if (!reader.next(event, queryLength > 0)) { server.chunkedResponseFinalize(); return; }
    if (index % 32 == 0) yield();
    const CarePosition point{event.epoch, event.id, index};
    if (event.removed() || event.epoch < start || event.epoch >= end || !noteMatches(event.notes, query, queryLength)) continue;
    ++totals[static_cast<size_t>(event.kind)];
    if (filterKind >= 0 && static_cast<int>(event.kind) != filterKind) continue;
    ++people[event.caregiver()];
    if ((cursor.id && !cursor.newerThan(point)) || !point.newerThan(positions[pageSize])) continue;
    size_t place = pageSize;
    while (place > 0 && point.newerThan(positions[place - 1])) {
      positions[place] = positions[place - 1];
      --place;
    }
    positions[place] = point;
  }
  server.sendContent("{\"events\":[");
  for (size_t i = 0; i < pageSize && positions[i].id; ++i) {
    CareEvent event{};
    if (!reader.at(positions[i].index, event, true)) { server.chunkedResponseFinalize(); return; }
    sendCareRow(event, i != 0);
  }
  const auto next = positions[pageSize].id ? positions[pageSize - 1] : CarePosition{};
  char chunk[128];
  snprintf(chunk, sizeof(chunk), "],\"before\":%lu,\"beforeEpoch\":%lu,\"totals\":[%u,%u],\"people\":[%u,%u,%u]}",
           static_cast<unsigned long>(next.id), static_cast<unsigned long>(next.epoch), totals[0], totals[1],
           people[0], people[1], people[2]);
  server.sendContent(chunk);
  server.chunkedResponseFinalize();
}

// Detailed views cover about a day. Compact rows can cover a month, for monthly chapters.
bool parseCareRange(uint32_t& start, uint32_t& end, uint32_t maxHours = 26) {
  return parseNumber(server.arg("start"), start) && parseNumber(server.arg("end"), end) &&
      start >= minimumTimestamp && end <= maximumTimestamp + 1 && end > start && end - start <= maxHours * 3600UL;
}

bool parseCareKind(int& filterKind) {
  const auto kind = server.arg("kind");
  filterKind = kind == "feed" ? 0 : kind == "diaper" ? 1 : -1;
  if (kind.isEmpty() || filterKind >= 0) return true;
  server.send(400, F("text/plain"), F("Invalid care entry type."));
  return false;
}

void sendFamily() {
  uint32_t birth = 0;
  if (!storageReady || (LittleFS.exists(Garden::birthPath) &&
      (!readFile(Garden::birthPath, &birth, sizeof(birth)) || !Garden::validDate(birth)))) {
    server.send(503, F("text/plain"), F("Family storage unavailable."));
    return;
  }
  if (!familyResponse()) return;
  char part[120];
  snprintf(part,sizeof(part),"{\"birth\":%lu,\"revision\":%lu,\"generation\":%lu,\"letters\":[",
    (unsigned long)birth, (unsigned long)familyVersion, (unsigned long)dataGeneration);
  server.sendContent(part);
  bool comma = false;
  for (unsigned slot = 1; slot <= Garden::slots; ++slot) {
    const String path = Garden::path(slot);
    if (!LittleFS.exists(path)) continue;
    Garden::Letter letter{};
    if (!readFile(path.c_str(), &letter, sizeof(letter)) || !letter.id || letter.text[Garden::limit]) {
      server.client().stop();
      return;
    }
    snprintf(part,sizeof(part),"%s[%u,%lu,%lu,%u,", comma ? "," : "", slot,
      (unsigned long)letter.id, (unsigned long)letter.when, (unsigned)letter.delivery());
    server.sendContent(part);
    sendJsonString(letter.text);
    snprintf(part,sizeof(part),",%u,%u]",(unsigned)letter.from(),(unsigned)letter.to());
    server.sendContent(part);
    comma = true;
  }
  server.sendContent("]}");
  server.chunkedResponseFinalize();
}

void saveFamily() {
  if (!requireDashboardClient() || !requireCurrentDataGeneration()) return;
  uint32_t revision, slot;
  if (!storageReady) { server.send(503, F("text/plain"), F("Storage unavailable.")); return; }
  if (!parseNumber(server.arg("revision"),revision) || revision != familyVersion) {
    server.send(409,F("text/plain"),F("Family settings changed. Reload before editing."));
    return;
  }
  bool ok = false;
  if (parseNumber(server.arg("slot"),slot) && slot <= Garden::slots) {
    if (!slot) {
      uint32_t birth;
      if (parseNumber(server.arg("birth"), birth) && Garden::validDate(birth))
        ok = saveFile(Garden::birthPath, &birth, sizeof(birth));
      else { server.send(400,F("text/plain"),F("Check the date.")); return; }
    } else {
      Garden::Letter letter{};
      if (server.arg("remove") != "1") {
        String text = server.arg("text");
        text.trim();
        uint32_t trigger, from, to;
        if (!parseNumber(server.arg("when"),letter.when) || letter.when < minimumTimestamp ||
            letter.when > maximumTimestamp || !parseNumber(server.arg("trigger"),trigger) || trigger > 2 ||
            !parseNumber(server.arg("from"),from) || from > caregiverLimit ||
            !parseNumber(server.arg("to"),to) || to > caregiverLimit ||
            !text.length() || text.length() > Garden::limit || strlen(text.c_str()) != text.length()) {
          server.send(400,F("text/plain"),F("Check the letter and delivery time."));
          return;
        }
        letter.trigger = static_cast<uint8_t>(trigger | from << 4 | to << 6);
        do { letter.id = ESP.random(); } while (!letter.id);
        text.toCharArray(letter.text,sizeof(letter.text));
      }
      ok = Garden::put(slot, letter);
    }
  } else { server.send(400,F("text/plain"),F("Invalid slot.")); return; }
  if (!ok) { server.send(503,F("text/plain"),F("Could not save. Try again.")); return; }
  ++familyVersion;
  server.send(200,F("application/json"),F("{\"saved\":true}"));
}

bool countGarden(Garden::Summary& day, Garden::Medals& awards, uint32_t midnight) {
  unsigned& feeds=day.allFeeds;
  unsigned& changes=day.allChanges;
  unsigned authors=0;
  Timeline::Reader reader(timeline);
  for (size_t i=0; i<timeline.size(); ++i) {
    if (i%32 == 0) yield();
    CareEvent event{};
    if (!reader.next(event)) return false;
    if (event.removed()) continue;
    ++day.entries;
    const bool feed = event.kind == EventKind::Feed;
    // Records are in acquisition order. Keep the recorded event time, even for offline saves.
    if (day.entries == 100) awards.earn(Garden::Hundred,event.epoch);
    if (day.entries == 250) awards.earn(Garden::Care250,event.epoch);
    if (day.entries == 500) awards.earn(Garden::Care500,event.epoch);
    if (feed) {
      awards.earn(Garden::FirstFeed,event.epoch);
      if (++feeds == 25) awards.earn(Garden::Feeds25,event.epoch);
      if (event.subtype >= 2) awards.earn(Garden::Bottle,event.epoch);
      if (event.epoch == midnight) awards.earn(Garden::Midnight,event.epoch);
    } else {
      awards.earn(Garden::FirstChange,event.epoch);
      if (++changes == 50) awards.earn(Garden::Changes50,event.epoch);
      if (event.subtype == 3) awards.earn(Garden::Double,event.epoch);
    }
    if (feed && event.subtype >= 2) day.bottle = true;
    if (!feed && event.subtype == 3) day.doubleChange = true;
    if (event.epoch < day.start || event.epoch >= day.end) continue;
    const uint8_t who = event.caregiver() <= caregiverLimit ? event.caregiver() : 0;
    if (feed) {
      ++day.feeds;
      ++day.feedsBy[who];
      if (event.epoch < day.night) {
        day.early = true;
        // Both parents feeding between midnight and five makes a shared night.
        if (who && !(day.nightBy & 1U << who)) {
          day.nightBy |= 1U << who;
          if ((day.nightBy & 6) == 6) day.sharedNightAt = event.epoch;
        }
      }
    } else {
      ++day.diapers;
      ++day.diapersBy[who];
    }
  }
  File file;
  size_t count;
  if (!countFirsts(file,count)) return false;
  day.firsts = count;
  for (size_t i=0; i<count; ++i) {
    if (i%16 == 0) yield();
    First memory{};
    if (!readFirst(file,memory)) return false;
    awards.earn(Garden::Chapter,memory.epoch);
    if (memory.author==1 || memory.author==2) authors |= 1U << memory.author;
    if ((authors & 6) == 6) awards.earn(Garden::TwoVoices,memory.epoch);
    if (i == 9) awards.earn(Garden::TenPages,memory.epoch);
    if (memory.epoch >= day.start && memory.epoch < day.end) ++day.memories;
  }
  return true;
}

void sendGarden() {
  const bool sync = server.method() == HTTP_POST;
  if (sync && (!requireDashboardClient() || !requireCurrentDataGeneration())) return;
  static Garden::Summary cached{};
  static Garden::Medals candidates{};
  static uint32_t cachedGeneration;
  uint32_t midnight=0;
  if (sync) parseNumber(server.arg("midnight"),midnight);
  Garden::Summary day{};
  if (!parseCareRange(day.start,day.end) || !parseNumber(server.arg("night"), day.night) ||
      day.night < day.start || day.night >= day.end) {
    server.send(400,F("text/plain"),F("Invalid garden day."));
    return;
  }
  day.version = historyVersion;
  Garden::Medals saved{};
  if (LittleFS.exists(Garden::medalPath) && !readFile(Garden::medalPath,&saved,sizeof(saved))) {
    server.send(503,F("text/plain"),F("Cannot read medals."));
    return;
  }
  if (midnight || cachedGeneration != dataGeneration || cached.start != day.start || cached.end != day.end || cached.night != day.night || cached.version != day.version) {
    Garden::Medals fresh{};
    if (!timelineReady || !countGarden(day,fresh,midnight)) {
      server.send(503,F("text/plain"),F("Garden unavailable."));
      return;
    }
    cached = day;
    candidates = fresh;
    cachedGeneration = dataGeneration;
  }
  bool changed=false;
  if (sync && cached.sharedNightAt && saved.lastSharedNight != cached.start) {
    saved.lastSharedNight = cached.start;
    candidates.earn(Garden::TagTeam, cached.sharedNightAt);
    if (++saved.sharedNights == 7) candidates.earn(Garden::NightOwls, cached.sharedNightAt);
    changed = true;
  }
  for (unsigned i=0;i<Garden::MedalCount;++i) {
    if (!saved.dates[i] && candidates.dates[i]) {
      saved.dates[i]=candidates.dates[i];
      changed=true;
    }
  }
  if (sync && changed && !saveFile(Garden::medalPath,&saved,sizeof(saved))) {
    server.send(503,F("text/plain"),F("Cannot save medals."));
    return;
  }
  char json[400];
  snprintf(json,sizeof(json),"{\"feeds\":%u,\"diapers\":%u,\"allFeeds\":%u,\"allChanges\":%u,\"feedsBy\":[%u,%u,%u],\"diapersBy\":[%u,%u,%u],\"sharedNights\":%lu,\"memories\":%u,\"firsts\":%u,\"entries\":%u,\"bottle\":%u,\"both\":%u,\"early\":%u,\"generation\":%lu,\"version\":%lu}",
    cached.feeds,cached.diapers,cached.allFeeds,cached.allChanges,cached.feedsBy[0],cached.feedsBy[1],cached.feedsBy[2],
    cached.diapersBy[0],cached.diapersBy[1],cached.diapersBy[2],(unsigned long)saved.sharedNights,
    cached.memories,cached.firsts,cached.entries,
    (unsigned)cached.bottle,(unsigned)cached.doubleChange,(unsigned)cached.early,
    (unsigned long)dataGeneration,(unsigned long)cached.version);
  server.sendHeader(F("Cache-Control"), F("no-store"));
  if (!sync) { server.send(200,F("application/json"),json); return; }
  // The phone knows the historical local timezone, including DST. Send only times,
  // never notes or amounts, and stop scanning once the first night feed is found.
  json[strlen(json)-1]=0;
  server.setContentLength(CONTENT_LENGTH_UNKNOWN);
  server.send(200,F("application/json"),"");
  server.sendContent(json);
  server.sendContent(",\"medals\":[");
  for (unsigned i=0;i<Garden::MedalCount;++i) {
    snprintf(json,sizeof(json),"%s%lu",i?",":"",(unsigned long)saved.dates[i]);
    server.sendContent(json);
  }
  server.sendContent("],\"feedTimes\":[");
  if (!saved.dates[Garden::Midnight] && saved.dates[Garden::FirstFeed]) {
    Timeline::Reader reader(timeline);
    size_t used=0;
    bool comma=false;
    for (size_t i=0;i<timeline.size();++i) {
      if (i%32==0) yield();
      CareEvent event{};
      if (!reader.next(event)) { server.sendContent(""); return; }
      if (event.removed() || event.kind!=EventKind::Feed) continue;
      used+=snprintf(json+used,sizeof(json)-used,"%s%lu",comma?",":"",(unsigned long)event.epoch);
      comma=true;
      if (used>sizeof(json)-12) { server.sendContent(json); used=0; }
    }
    if (used) server.sendContent(json);
  }
  server.sendContent("]}");
  server.sendContent("");

}

// Keepsakes: hearts, one line a day, growth and signatures -------------------------------------

bool keepsakeRequest() {
  if (!requireDashboardClient() || !requireCurrentDataGeneration()) return false;
  if (storageReady) return true;
  server.send(503, F("text/plain"), F("Storage unavailable."));
  return false;
}

void keepsakeSaved(bool ok) {
  if (!ok) {
    server.send(503, F("text/plain"), F("Could not save. Try again."));
    return;
  }
  ++keepsakeVersion;
  server.send(200, F("application/json"), F("{\"saved\":true}"));
}

bool parseAuthor(const char* name, uint32_t& author) {
  return parseNumber(server.arg(name), author) && author >= 1 && author <= caregiverLimit;
}

// The phone supplies its local calendar day as YYYYMMDD.
bool parseDay(const String& value, uint32_t& day) {
  return parseNumber(value, day) && day && Garden::validDate(day);
}

bool parseText(const char* name, String& text, size_t limit) {
  text = server.arg(name);
  text.trim();
  return text.length() <= limit && strlen(text.c_str()) == text.length();
}

template <typename T, typename Row>
void sendKeepsakes(const char* path, const __FlashStringHelper* name, Row row) {
  if (!familyResponse()) return;
  server.sendContent(F("{\""));
  server.sendContent(name);
  server.sendContent(F("\":["));
  bool comma = false;
  const bool read = Keepsakes::each<T>(path, [&](const T& record) {
    if (row(record, comma)) comma = true;
    return true;
  });
  // An unfinished response tells the phone the read failed.
  if (!read) { server.client().stop(); return; }
  server.sendContent(F("]}"));
  server.chunkedResponseFinalize();
}

void sendHearts() {
  sendKeepsakes<Keepsakes::Heart>(Keepsakes::heartPath, F("hearts"), [](const Keepsakes::Heart& heart, bool comma) {
    char row[64];
    snprintf(row, sizeof(row), "%s[%u,%lu,%u,%lu,%lu]", comma ? "," : "", heart.kind, (unsigned long)heart.id,
             heart.from, (unsigned long)heart.epoch, (unsigned long)heart.at);
    server.sendContent(row);
    return true;
  });
}

void saveHeart() {
  if (!keepsakeRequest()) return;
  Keepsakes::Heart heart{};
  uint32_t kind, from;
  if (!parseNumber(server.arg("kind"), kind) || kind > 2 || !parseNumber(server.arg("id"), heart.id) || !heart.id ||
      !parseAuthor("from", from) || !parseNumber(server.arg("epoch"), heart.epoch) ||
      heart.epoch < minimumTimestamp || heart.epoch > maximumTimestamp || !parseNumber(server.arg("at"), heart.at) ||
      heart.at < minimumTimestamp || heart.at > maximumTimestamp) {
    server.send(400, F("text/plain"), F("Invalid heart."));
    return;
  }
  heart.kind = kind;
  heart.from = from;
  keepsakeSaved(Keepsakes::put(Keepsakes::heartPath, Keepsakes::heartLimit, heart, [&](const Keepsakes::Heart& row) {
    return row.kind == heart.kind && row.id == heart.id && row.from == heart.from;
  }, server.arg("remove") == "1"));
}

// GET /api/lines?from=YYYYMMDD&to=YYYYMMDD, or ?days=YYYYMMDD,... for up to 16 days.
void sendLines() {
  uint32_t from = 0, to = 0, days[16]{};
  size_t wanted = 0;
  const String list = server.arg("days");
  bool valid = true;
  if (list.length()) {
    for (int start = 0; valid && start <= static_cast<int>(list.length());) {
      const int comma = list.indexOf(',', start);
      const int end = comma < 0 ? list.length() : comma;
      valid = wanted < 16 && parseDay(list.substring(start, end), days[wanted++]);
      start = end + 1;
    }
  } else {
    valid = parseDay(server.arg("from"), from) && parseDay(server.arg("to"), to) && to >= from;
  }
  if (!valid) {
    server.send(400, F("text/plain"), F("Invalid days."));
    return;
  }
  sendKeepsakes<Keepsakes::Line>(Keepsakes::linePath, F("lines"), [&](const Keepsakes::Line& line, bool comma) {
    bool match = !wanted && line.day >= from && line.day <= to;
    for (size_t i = 0; i < wanted && !match; ++i) match = line.day == days[i];
    if (!match) return false;
    char row[40];
    snprintf(row, sizeof(row), "%s[%lu,%u,%lu,", comma ? "," : "", (unsigned long)line.day, line.author,
             (unsigned long)line.epoch);
    server.sendContent(row);
    sendJsonString(line.text);
    server.sendContent("]");
    return true;
  });
}

// An empty line removes that parent's line for the day.
void saveLine() {
  if (!keepsakeRequest()) return;
  Keepsakes::Line line{};
  uint32_t author;
  String text;
  if (!parseDay(server.arg("day"), line.day) || !parseAuthor("author", author) ||
      !parseNumber(server.arg("epoch"), line.epoch) || line.epoch < minimumTimestamp ||
      line.epoch > maximumTimestamp || !parseText("text", text, Keepsakes::lineLimit)) {
    server.send(400, F("text/plain"), F("Keep the line within 140 bytes."));
    return;
  }
  line.author = author;
  text.toCharArray(line.text, sizeof(line.text));
  keepsakeSaved(Keepsakes::put(Keepsakes::linePath, Keepsakes::linesLimit, line, [&](const Keepsakes::Line& row) {
    return row.day == line.day && row.author == line.author;
  }, !text.length()));
}

void sendGrowth() {
  sendKeepsakes<Keepsakes::Growth>(Keepsakes::growthPath, F("growth"), [](const Keepsakes::Growth& growth, bool comma) {
    char row[72];
    snprintf(row, sizeof(row), "%s[%lu,%lu,%u,%u,%u,%u]", comma ? "," : "", (unsigned long)growth.id,
             (unsigned long)growth.day, growth.grams, growth.lengthMm, growth.headMm, growth.author);
    server.sendContent(row);
    return true;
  });
}

// Weight in grams, length and head circumference in millimetres. Zero means not measured.
void saveGrowth() {
  if (!keepsakeRequest()) return;
  Keepsakes::Growth growth{};
  uint32_t grams, length, head, author;
  const bool remove = server.arg("remove") == "1";
  if (!parseNumber(server.arg("id"), growth.id) || (remove && !growth.id) ||
      (!remove && (!parseDay(server.arg("day"), growth.day) || !parseNumber(server.arg("grams"), grams) ||
        !parseNumber(server.arg("length"), length) || !parseNumber(server.arg("head"), head) ||
        !parseNumber(server.arg("author"), author) || author > caregiverLimit ||
        grams > 30000 || length > 1500 || head > 700 || !(grams || length || head)))) {
    server.send(400, F("text/plain"), F("Check the measurement."));
    return;
  }
  if (!remove) {
    growth.grams = grams;
    growth.lengthMm = length;
    growth.headMm = head;
    growth.author = author;
    while (!growth.id) growth.id = ESP.random();
  }
  keepsakeSaved(Keepsakes::put(Keepsakes::growthPath, Keepsakes::growthLimit, growth,
      [&](const Keepsakes::Growth& row) { return row.id == growth.id; }, remove));
}

// A hand-drawn signature as SVG path data in a 300 x 100 box, one text file per author. Kept out of
// fixed records because a few copies on the stack would not fit the board's 4 KB stack.
constexpr size_t signatureLimit = 1800;
String signaturePath(unsigned author) {
  return String(F("/signature-")) + author + F(".v1");
}

String readText(const String& path, size_t limit) {
  File file = LittleFS.exists(path) ? LittleFS.open(path, "r") : File{};
  if (!file || file.size() > limit) return String();
  return file.readString();
}

// Empty text removes the file.
bool writeText(const String& path, const String& text) {
  if (!text.length()) return !LittleFS.exists(path) || LittleFS.remove(path);
  File out = LittleFS.open(Keepsakes::staged, "w");
  if (!out) return false;
  const size_t written = out.print(text);
  out.close();
  File check = LittleFS.open(Keepsakes::staged, "r");
  if (written != text.length() || !check || check.readString() != text) return false;
  check.close();
  return LittleFS.rename(Keepsakes::staged, path.c_str());
}

void sendSignatures() {
  if (!familyResponse()) return;
  server.sendContent(F("{\"signatures\":["));
  for (unsigned author = 1; author <= 2; ++author) {
    if (author > 1) server.sendContent(",");
    sendJsonString(readText(signaturePath(author), signatureLimit).c_str());
  }
  server.sendContent(F("]}"));
  server.chunkedResponseFinalize();
}

// SVG path data only, so a signature can never carry markup. An empty path removes it.
void saveSignature() {
  if (!keepsakeRequest()) return;
  uint32_t author;
  String path;
  if (!parseAuthor("author", author) || !parseText("path", path, signatureLimit) ||
      strspn(path.c_str(), "MLQCZmlqcz0123456789 .,-") != path.length()) {
    server.send(400, F("text/plain"), F("Invalid signature."));
    return;
  }
  keepsakeSaved(writeText(signaturePath(author), path));
}

void sendToday() {
  uint32_t start, end, before, beforeEpoch;
  const bool details = server.arg("details") == "1";
  if (!parseCareRange(start, end, details ? 26 : 32 * 24) || !parseNumber(server.arg("before"), before) ||
      !parseNumber(server.arg("beforeEpoch"), beforeEpoch)) {
    server.send(400, F("text/plain"), F("Invalid day range."));
    return;
  }
  int filterKind;
  if (!parseCareKind(filterKind)) return;
  if (!timelineReady) {
    server.send(503, F("text/plain"), F("Could not read the care history."));
    return;
  }
  server.sendHeader(F("Cache-Control"), F("no-store"));
  if (!server.chunkedResponseModeStart(200, "application/json")) {
    server.send(505, F("text/plain"), F("This endpoint requires HTTP/1.1."));
    return;
  }
  if (details && server.arg("order") == "time") {
    sendChronologicalPage(start, end, {beforeEpoch, before, 0}, filterKind);
    return;
  }
  server.sendContent(details ? "{\"events\":[" : "[");
  char chunk[100];
  size_t sent = 0;
  const size_t count = timeline.size();
  uint32_t lastId = 0;
  bool more = false;
  Timeline::Reader reader(timeline);
  for (size_t index = 0; index < count; ++index) {
    CareEvent event{};
    if (!(details ? reader.at(count - index - 1, event) : reader.next(event))) {
      server.chunkedResponseFinalize();  // An incomplete array tells the client the read failed.
      return;
    }
    if (index % 32 == 0) yield();
    if (event.removed() || event.epoch < start || event.epoch >= end || (before && event.id >= before) ||
        (filterKind >= 0 && static_cast<int>(event.kind) != filterKind)) {
      continue;
    }
    if (details && sent == 12) {
      more = true;
      break;
    }
    if (details) {
      if (!reader.note(event)) {
        server.chunkedResponseFinalize();
        return;
      }
      sendCareRow(event, sent != 0);
    } else {
      snprintf(chunk, sizeof(chunk), "%s[%lu,%u,%u,%u,%u]", sent ? "," : "",
               static_cast<unsigned long>(event.epoch), static_cast<unsigned>(event.kind),
               static_cast<unsigned>(event.subtype),
               static_cast<unsigned>(event.kind == EventKind::Feed ? event.quantity : event.fullness),
               static_cast<unsigned>(event.caregiver()));
      server.sendContent(chunk);
    }
    lastId = event.id;
    ++sent;
  }
  if (details) {
    snprintf(chunk, sizeof(chunk), "],\"before\":%lu}", more ? static_cast<unsigned long>(lastId) : 0UL);
    server.sendContent(chunk);
  } else {
    server.sendContent("]");
  }
  server.chunkedResponseFinalize();
}

void searchCareNotes() {
  String query = server.arg("q");
  query.trim();
  uint32_t before, beforeEpoch;
  if (!query.length() || query.length() > 64 || strlen(query.c_str()) != query.length() ||
      !parseNumber(server.arg("before"), before) || !parseNumber(server.arg("beforeEpoch"), beforeEpoch) ||
      (before && (beforeEpoch < minimumTimestamp || beforeEpoch > maximumTimestamp))) {
    server.send(400, F("text/plain"), F("Enter 1 to 64 bytes of search text."));
    return;
  }
  if (!timelineReady) {
    server.send(503, F("text/plain"), F("Could not read the care history."));
    return;
  }
  server.sendHeader(F("Cache-Control"), F("no-store"));
  if (!server.chunkedResponseModeStart(200, "application/json")) {
    server.send(505, F("text/plain"), F("This endpoint requires HTTP/1.1."));
    return;
  }
  sendChronologicalPage(minimumTimestamp, maximumTimestamp + 1, {beforeEpoch, before, 0}, -1,
                        query.c_str(), query.length());
}

void exportCsv() {
  uint32_t start = minimumTimestamp, end = maximumTimestamp + 1;
  const bool scoped = server.hasArg("start") || server.hasArg("end");
  if (scoped && !parseCareRange(start, end)) {
    server.send(400, F("text/plain"), F("Invalid export range."));
    return;
  }
  int filterKind;
  if (!parseCareKind(filterKind)) return;
  if (!timelineReady) {
    server.send(503, F("text/plain"), F("Could not read the care log."));
    return;
  }
  server.sendHeader(F("Cache-Control"), F("no-store"));
  const char* filename = filterKind == 0 ? "nursery-companion-feeds.csv" :
      filterKind == 1 ? "nursery-companion-diapers.csv" :
      scoped ? "nursery-companion-journal-view.csv" : "nursery-companion-care-log.csv";
  char disposition[80];
  snprintf(disposition, sizeof(disposition), "attachment; filename=\"%s\"", filename);
  server.sendHeader(F("Content-Disposition"), disposition);
  if (!server.chunkedResponseModeStart(200, "text/csv; charset=utf-8")) {
    server.send(505, F("text/plain"), F("CSV export requires HTTP/1.1."));
    return;
  }
  CareCsv csv([](const char* data, size_t bytes) { server.sendContent(data, bytes); }, caregiverNames);
  csv.header();
  Timeline::Reader reader(timeline);
  for (size_t index = 0; index < timeline.size(); ++index) {
    CareEvent event{};
    if (!reader.next(event, true)) {
      server.client().stop();  // An interrupted download must not look like a complete export.
      return;
    }
    if (index % 32 == 0) yield();
    if (event.removed() || event.epoch < start || event.epoch >= end ||
        (filterKind >= 0 && static_cast<int>(event.kind) != filterKind)) continue;
    if (!csv.row(event)) {
      server.client().stop();
      return;
    }
  }
  csv.flush();
  server.chunkedResponseFinalize();
}

void exportCareBackup() {
  if (!timelineReady) {
    server.send(503, F("text/plain"), F("Could not read the care log."));
    return;
  }
  uint8_t header[CareBackup::headerSize];
  const size_t body = timeline.backupBytes();
  memcpy(header, CareBackup::signature, CareBackup::signatureSize);
  CareBackup::putWord(header + CareBackup::signatureSize, timeline.size());
  CareBackup::putWord(header + CareBackup::signatureSize + 4, body);
  server.sendHeader(F("Cache-Control"), F("no-store"));
  server.sendHeader(F("Content-Disposition"), F("attachment; filename=\"nursery-care-backup.nursery\""));
  server.setContentLength(CareBackup::headerSize + body + CareBackup::footerSize);
  server.send(200, F("application/octet-stream"), "");
  server.sendContent(reinterpret_cast<const char*>(header), CareBackup::headerSize);
  // Each record, with no note offset, then its note. Gathered so each send fills a packet.
  uint8_t buffer[640];
  size_t used = 0, sent = 0;
  uint32_t checksum = CareBackup::initialHash;
  const auto flush = [&] {
    checksum = CareBackup::hash(checksum, buffer, used);
    server.sendContent(reinterpret_cast<const char*>(buffer), used);
    sent += used;
    used = 0;
  };
  Timeline::Reader reader(timeline);
  for (size_t index = 0; index < timeline.size(); ++index) {
    CareEvent event{};
    if (!reader.next(event, true)) {
      server.client().stop();
      return;
    }
    event.noteAt = 0;
    if (used + sizeof(CareRecord) + event.noteLength > sizeof(buffer)) flush();
    memcpy(buffer + used, static_cast<const CareRecord*>(&event), sizeof(CareRecord));
    memcpy(buffer + used + sizeof(CareRecord), event.notes, event.noteLength);
    used += sizeof(CareRecord) + event.noteLength;
    if (index % 32 == 0) yield();
  }
  if (used) flush();
  if (sent != body) {
    server.client().stop();
    return;
  }
  CareBackup::putWord(header, checksum);
  server.sendContent(reinterpret_cast<const char*>(header), CareBackup::footerSize);
}

// Ends any restore in progress. One that did not finish leaves the log empty, as it was.
void clearRestore() {
  if (timeline.restoring()) timeline.abortRestore();
  restoreStatus = RestoreStatus::Idle;
  restoreNonce = 0;
}

void receiveCareBackup() {
  HTTPUpload& upload = server.upload();
  if (upload.status == UPLOAD_FILE_START) {
    uint32_t nonce = 0;
    parseNumber(server.header(restoreHeader), nonce);
    if (nonce && nonce == restoreNonce) { restoreStatus = RestoreStatus::Invalid; return; }
    clearRestore();
    if (server.header(clientHeader) != "1" || !nonce) return;
    restoreNonce = nonce;
    if (!timelineReady) { restoreStatus = RestoreStatus::Unavailable; return; }
    if (!timeline.emptyForRestore()) { restoreStatus = RestoreStatus::NotEmpty; return; }
    if (upload.name != "backup") { restoreStatus = RestoreStatus::Invalid; return; }
    restoreFrame = CareBackup{};
    restoreStatus = timeline.beginRestore() ? RestoreStatus::Receiving : RestoreStatus::Unavailable;
  } else if (upload.status == UPLOAD_FILE_WRITE && restoreStatus == RestoreStatus::Receiving) {
    if (!restoreFrame.consume(upload.buf, upload.currentSize, sizeof(CareRecord), noteLimit, Timeline::capacity(),
        [](const uint8_t* bytes, size_t length) { return timeline.restoreBytes(bytes, length); })) {
      restoreStatus = RestoreStatus::Invalid;
    }
  } else if (upload.status == UPLOAD_FILE_END && restoreStatus == RestoreStatus::Receiving) {
    restoreStatus = restoreFrame.complete() ? RestoreStatus::Ready : RestoreStatus::Invalid;
  } else if (upload.status == UPLOAD_FILE_ABORTED) {
    clearRestore();
  }
}

void finishCareRestore() {
  const RestoreStatus result = restoreStatus;
  uint32_t nonce = 0;
  parseNumber(server.header(restoreHeader), nonce);
  if (server.header(clientHeader) != "1") {
    server.send(403, F("text/plain"), F("Open the restore form on the Clover Nursery Companion dashboard."));
  } else if (!nonce || nonce != restoreNonce) {
    server.send(400, F("text/plain"), F("No backup file was received."));
  } else if (result == RestoreStatus::NotEmpty) {
    server.send(409, F("text/plain"), F("Restoring requires an empty care log."));
  } else if (result == RestoreStatus::Unavailable) {
    server.send(503, F("text/plain"), F("Storage is unavailable or has insufficient space."));
  } else if (result != RestoreStatus::Ready) {
    server.send(400, F("text/plain"), F("The backup is incomplete or invalid."));
  } else if (!timeline.finishRestore(restoreFrame.records)) {
    server.send(422, F("text/plain"), F("The backup records could not be restored."));
  } else {
    ++historyVersion;
    sendStatus();
  }
  clearRestore();
}

// Wireless updates -------------------------------------------------------------------------------
// The build tool keeps a random key on the computer that builds the firmware and compiles it in.
// Each update proves it holds the key with an HMAC of a one-time challenge, the image's MD5 and
// its size, so the key never crosses the network and a recorded update cannot be replayed.
#ifdef CLOVER_UPDATE_KEY
constexpr uint32_t updateKeyWords[] = {CLOVER_UPDATE_KEY};
static_assert(sizeof(updateKeyWords) == 32, "The update key is 32 bytes.");
constexpr bool updatesEnabled = true;
#else
constexpr uint32_t updateKeyWords[8] = {};
constexpr bool updatesEnabled = false;
#endif
constexpr char updateDigestHeader[] = "X-Update-MD5";
constexpr char updateSizeHeader[] = "X-Update-Size";
constexpr char updateProofHeader[] = "X-Update-Proof";
uint8_t updateNonce[16];
bool updateNonceReady;
uint32_t updateNonceAt;
enum class UpdateStatus { Idle, Receiving, Ready, Refused, HomeOnly, Busy, Invalid, Failed };
UpdateStatus updateStatus = UpdateStatus::Idle;

bool parseHex(const String& text, uint8_t* out, size_t bytes) {
  if (text.length() != bytes * 2) return false;
  for (size_t i = 0; i < bytes * 2; ++i) {
    const char c = text[i];
    const int value = c >= '0' && c <= '9' ? c - '0' : c >= 'a' && c <= 'f' ? c - 'a' + 10 :
        c >= 'A' && c <= 'F' ? c - 'A' + 10 : -1;
    if (value < 0) return false;
    out[i / 2] = static_cast<uint8_t>(i % 2 ? out[i / 2] | value : value << 4);
  }
  return true;
}

void writeHex(const uint8_t* bytes, size_t count, char* out) {
  static constexpr char digits[] = "0123456789abcdef";
  for (size_t i = 0; i < count; ++i) {
    out[i * 2] = digits[bytes[i] >> 4];
    out[i * 2 + 1] = digits[bytes[i] & 15];
  }
  out[count * 2] = '\0';
}

bool timerRunning() {
  return sharedTimerId && millis() - sharedTimerSeen < 2UL * 60 * 60 * 1000;
}

// Discards a partly received image. The current firmware keeps running.
void abortUpdate() {
  if (!Update.isRunning()) return;
  // A finished image with a checksum that cannot match is discarded too.
  Update.setMD5("00000000000000000000000000000000");
  Update.end();
}

void sendUpdateChallenge() {
  server.sendHeader(F("Cache-Control"), F("no-store"));
  if (!updatesEnabled) {
    server.send(404, F("text/plain"), F("This firmware has no wireless updates. Update it once over USB."));
    return;
  }
  for (size_t i = 0; i < sizeof(updateNonce); i += 4) {
    const uint32_t random = ESP.random();
    memcpy(updateNonce + i, &random, 4);
  }
  updateNonceReady = true;
  updateNonceAt = millis();
  char nonce[sizeof(updateNonce) * 2 + 1], response[96];
  writeHex(updateNonce, sizeof(updateNonce), nonce);
  snprintf(response, sizeof(response), "{\"nonce\":\"%s\",\"space\":%lu}", nonce,
           static_cast<unsigned long>(ESP.getFreeSketchSpace()));
  server.send(200, F("application/json"), response);
}

UpdateStatus startUpdate(const HTTPUpload& upload) {
  // Each challenge allows one attempt and lasts two minutes.
  const bool fresh = updateNonceReady && millis() - updateNonceAt < 120000;
  uint8_t nonce[sizeof(updateNonce)];
  memcpy(nonce, updateNonce, sizeof(nonce));
  updateNonceReady = false;
  if (!updatesEnabled || server.header(clientHeader) != "1") return UpdateStatus::Refused;
  if (!homeMode || !homeLinkReady() || server.client().localIP() != WiFi.localIP()) return UpdateStatus::HomeOnly;
  if (restarting || resetRebootPending || timeline.restoring() || timerRunning()) return UpdateStatus::Busy;
  uint8_t digest[16], proof[32], expected[32];
  uint32_t size;
  if (!parseHex(server.header(updateDigestHeader), digest, sizeof(digest)) ||
      !parseHex(server.header(updateProofHeader), proof, sizeof(proof)) ||
      !parseNumber(server.header(updateSizeHeader), size) || !size || upload.name != "firmware") {
    return UpdateStatus::Invalid;
  }
  if (!fresh) return UpdateStatus::Refused;
  uint8_t key[32], sizeBytes[4];
  for (size_t i = 0; i < 32; ++i) key[i] = static_cast<uint8_t>(updateKeyWords[i / 4] >> (24 - 8 * (i % 4)));
  CareBackup::putWord(sizeBytes, size);
  br_hmac_key_context keyContext;
  br_hmac_context hmac;
  br_hmac_key_init(&keyContext, &br_sha256_vtable, key, sizeof(key));
  br_hmac_init(&hmac, &keyContext, 0);
  br_hmac_update(&hmac, nonce, sizeof(nonce));
  br_hmac_update(&hmac, digest, sizeof(digest));
  br_hmac_update(&hmac, sizeBytes, sizeof(sizeBytes));
  br_hmac_out(&hmac, expected);
  uint8_t difference = 0;
  for (size_t i = 0; i < sizeof(expected); ++i) difference |= expected[i] ^ proof[i];
  if (difference) return UpdateStatus::Refused;
  char md5[33];
  writeHex(digest, sizeof(digest), md5);
  Update.clearError();
  if (!Update.begin(size) || !Update.setMD5(md5)) {
    abortUpdate();
    return UpdateStatus::Failed;
  }
  return UpdateStatus::Receiving;
}

void receiveUpdate() {
  HTTPUpload& upload = server.upload();
  if (upload.status == UPLOAD_FILE_START) {
    abortUpdate();
    updateStatus = startUpdate(upload);
  } else if (upload.status == UPLOAD_FILE_WRITE && updateStatus == UpdateStatus::Receiving) {
    if (Update.write(upload.buf, upload.currentSize) != upload.currentSize) {
      abortUpdate();
      updateStatus = UpdateStatus::Failed;
    }
  } else if (upload.status == UPLOAD_FILE_END && updateStatus == UpdateStatus::Receiving) {
    // end() checks the size and the MD5 before the new image is allowed to boot.
    updateStatus = Update.end() ? UpdateStatus::Ready : UpdateStatus::Failed;
  } else if (upload.status == UPLOAD_FILE_ABORTED) {
    abortUpdate();
    updateStatus = UpdateStatus::Failed;
  }
}

void finishUpdate() {
  const UpdateStatus result = updateStatus;
  updateStatus = UpdateStatus::Idle;
  server.sendHeader(F("Cache-Control"), F("no-store"));
  if (result == UpdateStatus::Ready) {
    server.send(200, F("application/json"), F("{\"updated\":true}"));
    Serial.println(F("\nFirmware updated over Wi-Fi. Restarting."));
    restartAt = millis();
    restarting = true;
    return;
  }
  abortUpdate();
  if (result == UpdateStatus::Refused) {
    server.send(403, F("text/plain"), F("The update key or challenge did not match. Nothing was changed."));
  } else if (result == UpdateStatus::HomeOnly) {
    server.send(409, F("text/plain"), F("Wireless updates work only on home Wi-Fi."));
  } else if (result == UpdateStatus::Busy) {
    server.send(409, F("text/plain"), F("The board is busy. Finish the feed timer or restore and try again."));
  } else if (result == UpdateStatus::Failed) {
    server.send(503, F("text/plain"), F("The update did not finish. The current firmware keeps running."));
  } else {
    server.send(400, F("text/plain"), F("Send the firmware as a file named firmware with its MD5, size and proof."));
  }
}

void recordEvent(EventKind kind) {
  if (server.header(clientHeader) != "1") {
    server.send(403, F("text/plain"), F("This request must come from the Clover Nursery Companion page or app."));
    return;
  }
  if (!requireCurrentDataGeneration()) return;
  CareEvent event{};
  event.kind = kind;
  uint32_t revision;
  if (!parseNumber(server.arg("id"), event.id) || !parseNumber(server.arg("revision"), revision)) {
    server.send(400, F("text/plain"), F("Invalid record identifier."));
    return;
  }
  if (!parseNumber(server.arg("epoch"), event.epoch) || event.epoch < minimumTimestamp || event.epoch > maximumTimestamp) {
    server.send(400, F("text/plain"), F("Check your phone's date and time."));
    return;
  }
  uint32_t subtype, quantity, fullness, stoolColor, stoolTexture, seediness, caregiver, side = 0;
  const String notes = server.arg("notes");
  // A breastfeed may record its side. The field is optional.
  if (server.hasArg("side") && !parseNumber(server.arg("side"), side)) side = 4;
  if (!parseNumber(server.arg("subtype"), subtype) || !parseNumber(server.arg("quantity"), quantity) ||
      !parseNumber(server.arg("fullness"), fullness) || !parseNumber(server.arg("requestId"), event.requestId) ||
      !parseNumber(server.arg("stoolColor"), stoolColor) || !parseNumber(server.arg("stoolTexture"), stoolTexture) ||
      !parseNumber(server.arg("seediness"), seediness) || !parseNumber(server.arg("caregiver"), caregiver) ||
      stoolColor > stoolColorLimit || caregiver > caregiverLimit ||
      stoolTexture > stoolTextureLimit || seediness > seedinessLimit ||
      subtype > 3 || fullness > 3 || side > 3 || (side && (kind != EventKind::Feed || subtype != 1)) ||
      (kind == EventKind::Feed && (fullness || quantity > (subtype == 1 ? 1440u : 999u) || (quantity && !subtype))) ||
      (kind == EventKind::Diaper && quantity) || notes.length() > noteLimit ||
      strlen(notes.c_str()) != notes.length()) {
    server.send(400, F("text/plain"), F("Check the details and keep notes within 160 bytes."));
    return;
  }
  if ((stoolColor || stoolTexture || seediness) && (kind != EventKind::Diaper || subtype < 2)) {
    server.send(400, F("text/plain"), F("Poo details are available for dirty diapers."));
    return;
  }
  event.subtype = subtype;
  event.quantity = quantity;
  event.fullness = kind == EventKind::Feed ? side : fullness;
  event.colorAndCaregiver = static_cast<uint8_t>(stoolColor | (caregiver << 6));
  event.stoolDetails = static_cast<uint8_t>(stoolTexture | (seediness << 4));
  notes.toCharArray(event.notes, sizeof(event.notes));
  if (event.id && (!server.hasArg("revision") || !event.requestId)) {
    server.send(400, F("text/plain"), F("An entry revision is required to edit."));
    return;
  }
  const bool editing = event.id != 0;
  const SaveResult result = !timelineReady ? SaveResult::Failed :
      editing ? timeline.update(event, revision, false) : timeline.append(event);
  if (result == SaveResult::Conflict) {
    server.send(409, F("text/plain"), editing ? F("This entry changed. Close the form and reopen it from History.") :
        F("This entry was already saved. Close this form and check History."));
    return;
  }
  if (result == SaveResult::Missing) {
    server.send(404, F("text/plain"), F("This entry is no longer in History."));
    return;
  }
  if (result == SaveResult::Failed) {
    server.send(503, F("text/plain"), F("Could not save to the NodeMCU."));
    return;
  }
  if (result == SaveResult::Saved) {
    ++historyVersion;
    if (!editing && server.arg("silent")!="1")
      lightCue(kind==EventKind::Feed ? Flowers::Feed : Flowers::Diaper);
  }
  sendStatus(event.id);
}

void removeEntry() {
  if (server.header(clientHeader) != "1") {
    server.send(403, F("text/plain"), F("This request must come from the Clover Nursery Companion page or app."));
    return;
  }
  CareEvent event{};
  uint32_t revision;
  if (!parseNumber(server.arg("id"), event.id) || !event.id || !server.hasArg("revision") ||
      !parseNumber(server.arg("revision"), revision) ||
      !parseNumber(server.arg("requestId"), event.requestId) || !event.requestId) {
    server.send(400, F("text/plain"), F("Invalid entry identifier or revision."));
    return;
  }
  const auto result = timelineReady ? timeline.update(event, revision, true) : SaveResult::Failed;
  if (result == SaveResult::Conflict || result == SaveResult::Missing) {
    server.send(409, F("text/plain"), F("The entry has changed or is no longer in the journal."));
    return;
  }
  if (result == SaveResult::Failed) {
    server.send(503, F("text/plain"), F("Could not remove the entry. Try again."));
    return;
  }
  if (result == SaveResult::Saved) ++historyVersion;
  sendStatus();
}

uint32_t newDataGeneration() {
  uint32_t generation;
  do { generation = ESP.random(); } while (!generation || generation == dataGeneration);
  return generation;
}

bool eraseDeviceData(uint32_t generation) {
  if (!Timeline::eraseStored() || !ClimateArchive::eraseStored() || !Garden::erase() || !Keepsakes::erase()) return false;
  for (const char* file : {firstsPath, firstsStaged, tempPath}) {
    if (LittleFS.exists(file) && !LittleFS.remove(file)) return false;
  }
  if (!LittleFS.rename(dataResetMarker, dataGenerationPath)) return false;
  dataGeneration = generation;
  return true;
}

bool openDeviceData() {
  if (LittleFS.exists(dataGenerationPath) &&
      !readFile(dataGenerationPath, &dataGeneration, sizeof(dataGeneration))) return false;
  if (!LittleFS.exists(dataResetMarker)) return true;
  uint32_t pending;
  return readFile(dataResetMarker, &pending, sizeof(pending)) && pending && eraseDeviceData(pending);
}

ResetKind requestedReset() {
  const String mode = server.arg("kind");
  return mode == "data" ? ResetKind::Data : mode == "factory" ? ResetKind::Factory : ResetKind::None;
}

void prepareDeviceReset() {
  if (!requireDashboardClient()) return;
  const auto kind = requestedReset();
  if (kind == ResetKind::None) { server.send(400, F("text/plain"), F("Choose a reset type.")); return; }
  if (restarting) { server.send(409, F("text/plain"), F("The NodeMCU is restarting.")); return; }
  resetKind = kind;
  resetToken = ESP.random();
  if (!resetToken) resetToken = 1;
  resetClient = server.client().remoteIP();
  resetPreparedAt = millis();
  char response[32];
  snprintf(response, sizeof(response), "{\"token\":%lu}", static_cast<unsigned long>(resetToken));
  server.sendHeader(F("Cache-Control"), F("no-store"));
  server.send(200, F("application/json"), response);
}

void finishDeviceReset() {
  if (!requireDashboardClient()) return;
  const auto kind = requestedReset();
  uint32_t token;
  if (restarting || kind == ResetKind::None || kind != resetKind || !resetToken ||
      millis() - resetPreparedAt >= 60000 || server.client().remoteIP() != resetClient ||
      !parseNumber(server.arg("token"), token) || token != resetToken) {
    server.send(409, F("text/plain"), F("The confirmation expired. Start the reset again."));
    return;
  }
  resetToken = 0;
  resetKind = ResetKind::None;
  bool erased;
  if (kind == ResetKind::Data) {
    const uint32_t pending = newDataGeneration();
    if (!storageReady || !saveFile(dataResetMarker, &pending, sizeof(pending))) {
      server.send(503, F("text/plain"), F("Could not start the data reset."));
      return;
    }
    erased = eraseDeviceData(pending);
  } else {
    LittleFS.end();
    erased = LittleFS.format();
  }
  if (erased) {
    server.sendHeader(F("Cache-Control"), F("no-store"));
    char response[52];
    snprintf(response, sizeof(response), "{\"reset\":true,\"dataGeneration\":%lu}",
        kind == ResetKind::Data ? static_cast<unsigned long>(dataGeneration) : 0UL);
    server.send(200, F("application/json"), response);
  } else {
    server.send(503, F("text/plain"), F("Could not finish erasing storage. The unit is restarting."));
  }
  lights.cfg.level=0; updateLights(true);
  resetRebootPending = restarting = true;
  restartAt = millis();
}

void checkSerial() {
  while (Serial.available()) {
    const int command = Serial.read();
    if (command == '?') {
      printConnection();
    } else if (command == '!') {
      if (storageReady && LittleFS.exists(networkPath)) {
        if (LittleFS.remove(networkPath)) {
          Serial.println(F("Forgot home Wi-Fi. Restarting in hotspot mode."));
          restartAt = millis();
          restarting = true;
        } else {
          Serial.println(F("Could not remove Wi-Fi settings."));
        }
      }
    }
  }
}

}  // namespace

void setup() {
  Serial.begin(115200);
  for (auto pin : {D7,D6}) { pinMode(pin,OUTPUT); digitalWrite(pin,LOW); }
  analogWriteRange(Flowers::pwmRange);
  analogWriteFreq(500);  // Longer low-end pulses for the ESP8266 software PWM.
  sensor.begin();
  const bool configReady = LittleFS.begin();
  storageReady = configReady && openDeviceData();
  Flowers::Settings prefs;
  if (storageReady && readFile(lightPath,&prefs,sizeof(prefs)) && prefs.valid()) lights.cfg=prefs;
  lightVersion=ESP.random();
  climateArchive.begin(storageReady);
  if (storageReady) timelineReady = timeline.begin();
  if (!timelineReady) {
    Serial.println(F("Could not open the care history. Logging is unavailable."));
  }

  snprintf(accessPointName, sizeof(accessPointName), "Nursery-%06lX",
           static_cast<unsigned long>(ESP.getChipId()));
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  getPassword(accessPointPassword, configReady);
  if (!startNetwork(configReady)) {
    Serial.println(F("Could not start the Wi-Fi network. Press RST to retry."));
    return;
  }
  historyVersion = trendSession = ESP.random();
  familyVersion = ESP.random();
  keepsakeVersion = ESP.random();

  server.collectHeaders(clientHeader, restoreHeader, "If-None-Match", updateDigestHeader, updateSizeHeader,
                        updateProofHeader);
  server.on(F("/"), HTTP_GET, sendDashboard);
  server.on(F("/icon.png"), HTTP_GET, sendAppIcon);
  server.on(F("/apple-touch-icon.png"), HTTP_GET, sendAppIcon);
  server.on(F("/app.webmanifest"), HTTP_GET, sendAppManifest);
  server.on(F("/api/lights"), HTTP_POST, changeLights);
  server.on(F("/api/status"), HTTP_GET, [] { sendStatus(); });
  server.on(F("/api/reset/prepare"), HTTP_POST, prepareDeviceReset);
  server.on(F("/api/reset/commit"), HTTP_POST, finishDeviceReset);
  server.on(F("/api/feed-timer"), HTTP_POST, updateSharedTimer);
  server.on(F("/api/garden"), HTTP_GET, sendGarden);
  server.on(F("/api/garden"), HTTP_POST, sendGarden);
  server.on(F("/api/family"), HTTP_GET, sendFamily);
  server.on(F("/api/family"), HTTP_POST, saveFamily);
  server.on(F("/api/firsts"), HTTP_GET, sendFirsts);
  server.on(F("/api/firsts"), HTTP_POST, saveFirst);
  server.on(F("/api/device"), HTTP_GET, sendDeviceInfo);
  server.on(F("/dashboard-qr.svg"), HTTP_GET, [] {
    server.sendHeader(F("Cache-Control"), F("no-store"));
    if (!localNameReady) {
      server.send(503, F("text/plain"), F("The local dashboard name is unavailable."));
      return;
    }
    server.sendHeader(F("Content-Disposition"), F("inline; filename=\"nursery-companion-qr.svg\""));
    server.send_P(200, PSTR("image/svg+xml; charset=utf-8"), dashboardQrSvg);
  });
  server.on(F("/api/trend"), HTTP_GET, sendTrend);
  server.on(F("/api/trend/clock"), HTTP_POST, syncTrendClock);
  server.on(F("/api/feed"), HTTP_POST, [] { recordEvent(EventKind::Feed); });
  server.on(F("/api/diaper"), HTTP_POST, [] { recordEvent(EventKind::Diaper); });
  server.on(F("/api/undo"), HTTP_POST, removeEntry);
  server.on(F("/api/delete"), HTTP_POST, removeEntry);
  server.on(F("/api/today"), HTTP_GET, sendToday);
  server.on(F("/api/hearts"), HTTP_GET, sendHearts);
  server.on(F("/api/hearts"), HTTP_POST, saveHeart);
  server.on(F("/api/lines"), HTTP_GET, sendLines);
  server.on(F("/api/lines"), HTTP_POST, saveLine);
  server.on(F("/api/growth"), HTTP_GET, sendGrowth);
  server.on(F("/api/growth"), HTTP_POST, saveGrowth);
  server.on(F("/api/signatures"), HTTP_GET, sendSignatures);
  server.on(F("/api/signatures"), HTTP_POST, saveSignature);
  server.on(F("/api/search"), HTTP_GET, searchCareNotes);
  server.on(F("/api/export.csv"), HTTP_GET, exportCsv);
  server.on(F("/api/backup"), HTTP_GET, exportCareBackup);
  server.on(F("/api/restore"), HTTP_POST, finishCareRestore, receiveCareBackup);
  server.on(F("/api/wifi"), HTTP_POST, saveNetwork);
  server.on(F("/api/update"), HTTP_GET, sendUpdateChallenge);
  server.on(F("/api/update"), HTTP_POST, finishUpdate, receiveUpdate);
  server.begin();
  serverReady = true;
  printConnection();
}

void loop() {
  if (resetRebootPending) {
    if (millis() - restartAt >= 1000) ESP.restart();
    delay(2);
    return;
  }
  sampleClimate();
  if (serverReady) updateNetwork();
  updateLights();
  if (serverReady) {
    updateLocalName();
    server.handleClient();
  }
  checkSerial();
  if (restarting && millis() - restartAt >= 1000) {
    ESP.restart();
  }
  delay(2);
}
