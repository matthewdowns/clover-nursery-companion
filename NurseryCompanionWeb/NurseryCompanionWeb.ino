#include <DHT.h>
#include <ESP8266WebServer.h>
#include <ESP8266mDNS.h>
#include <ESP8266WiFi.h>
#include <LittleFS.h>
#include <math.h>
#include <strings.h>

#include "CareCsv.h"
#include "CareBackup.h"
#include "ClimateArchive.h"
#include "Dashboard.h"
#include "DashboardGzip.h"
#include "DashboardQr.h"
#include "FamilyJournal.h"
#include "Garden.h"
#include "Flowers.h"
#include "JsonText.h"
#include "Timeline.h"

namespace {
constexpr char encodingHeader[] = "Accept-Encoding";

constexpr uint32_t dashboardChecksum() {
  uint32_t checksum = 2166136261U;
  // Stay below GCC's constexpr iteration limit as the story library grows.
  constexpr size_t bytes = sizeof(dashboardHtml) - 1;
  for (size_t start = 0; start < bytes; start += 1024) {
    const size_t end = start + 1024 < bytes ? start + 1024 : bytes;
    for (size_t i = start; i < end; ++i) {
      checksum = (checksum ^ static_cast<uint8_t>(dashboardHtml[i])) * 16777619U;
    }
  }
  return checksum;
}

static_assert(dashboardChecksum() == dashboardGzipSourceHash,
              "Dashboard changed. Run generate_dashboard_gzip.py to refresh DashboardGzip.h.");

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
File restoreFile;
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

void sendStatus(uint32_t savedId = 0) {
  char degrees[12] = "null";
  char relativeHumidity[12] = "null";
  char sampleAge[12] = "null";
  if (isfinite(temperature)) {
    snprintf(degrees, sizeof(degrees), "%.1f", temperature);
    snprintf(relativeHumidity, sizeof(relativeHumidity), "%.1f", humidity);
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
  char response[800], lightData[96];
  lightingState(lightData,sizeof(lightData));
  const auto& bottle = timeline.latestBottle();
  const auto& feed = timeline.latestRecord(EventKind::Feed);
  const auto& diaper = timeline.latestRecord(EventKind::Diaper);
  snprintf(response, sizeof(response),
           "{\"temperatureC\":%s,\"humidity\":%s,\"sensorError\":%s,\"sampleAgeSeconds\":%s,"
           "\"storageReady\":%s,\"lastFeed\":%lu,\"lastDiaper\":%lu,"
           "\"setupMode\":%s,\"homeJoinFailed\":%s,\"historyVersion\":%lu,\"familyVersion\":%lu,"
           "\"feedDetails\":[%u,%u,%u],\"bottleDetails\":[%u,%u],\"diaperDetails\":[%u,%u,%u],\"savedId\":%lu,\"trendClockReady\":%s,\"dataGeneration\":%lu,\"recentCare\":%s,\"lights\":%s}",
           degrees, relativeHumidity, sensorError ? "true" : "false", sampleAge,
           timelineReady ? "true" : "false", static_cast<unsigned long>(timeline.latest(EventKind::Feed)),
           static_cast<unsigned long>(timeline.latest(EventKind::Diaper)), homeMode ? "false" : "true",
           homeJoinFailed ? "true" : "false", static_cast<unsigned long>(historyVersion), static_cast<unsigned long>(familyVersion),
           static_cast<unsigned>(feed.subtype), static_cast<unsigned>(feed.quantity), static_cast<unsigned>(feed.caregiver()),
           static_cast<unsigned>(bottle.subtype), static_cast<unsigned>(bottle.quantity),
           static_cast<unsigned>(diaper.subtype), static_cast<unsigned>(diaper.fullness), static_cast<unsigned>(diaper.caregiver()), static_cast<unsigned long>(savedId),
           trendEpochOffset ? "true" : "false", static_cast<unsigned long>(dataGeneration), recent,lightData);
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
  constexpr unsigned long timerLifetime = 2UL * 60 * 60 * 1000;
  const bool timerFresh = sharedTimerId && millis() - sharedTimerSeen < timerLifetime;
  char response[72];
  snprintf(response, sizeof(response), "{\"timerId\":%lu,\"timerSince\":%lu,\"timerBy\":%u}",
      timerFresh ? static_cast<unsigned long>(sharedTimerId) : 0UL,
      timerFresh ? static_cast<unsigned long>(sharedTimerStart) : 0UL,
      timerFresh ? static_cast<unsigned>(sharedTimerBy) : 0U);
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

void sendDashboard() {
  String offered = server.header(encodingHeader);
  offered.toLowerCase();
  float gzip = -1, identity = -1, wildcard = -1;
  for (unsigned start = 0; start < offered.length();) {
    const int comma = offered.indexOf(',', start);
    const unsigned end = comma < 0 ? offered.length() : static_cast<unsigned>(comma);
    String entry = offered.substring(start, end);
    start = end + 1;
    const int separator = entry.indexOf(';');
    String coding = separator < 0 ? entry : entry.substring(0, separator);
    coding.trim();
    float quality = 1;
    if (separator >= 0) {
      String parameter = entry.substring(separator + 1);
      parameter.trim();
      quality = parameter.startsWith("q=") ? parameter.substring(2).toFloat() : 0;
      if (quality < 0 || quality > 1 || !isfinite(quality)) quality = 0;
    }
    if (coding == "gzip") gzip = quality;
    else if (coding == "identity") identity = quality;
    else if (coding == "*") wildcard = quality;
  }
  if (gzip < 0) gzip = wildcard;
  server.sendHeader(F("Cache-Control"), F("no-store"));
  server.sendHeader(F("Vary"), F("Accept-Encoding"));
  if (gzip > 0 && gzip >= identity) {
    server.sendHeader(F("Content-Encoding"), F("gzip"));
    server.send_P(200, PSTR("text/html; charset=utf-8"), reinterpret_cast<PGM_P>(dashboardGzip), sizeof(dashboardGzip));
  } else if (identity == 0 || (identity < 0 && wildcard == 0)) {
    server.send(406, F("text/plain"), F("No supported dashboard encoding is acceptable."));
  } else {
    server.send_P(200, PSTR("text/html; charset=utf-8"), dashboardHtml, sizeof(dashboardHtml) - 1);
  }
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

void sendChronologicalPage(File& file, uint32_t start, uint32_t end, CarePosition cursor, int filterKind,
                          const char* query = "", size_t queryLength = 0) {
  constexpr size_t pageSize = 12;
  CarePosition positions[pageSize + 1]{};
  unsigned totals[2]{}, people[4]{};
  for (size_t index = 0; index < timeline.size(); ++index) {
    CareEvent event{};
    if (!Timeline::read(file, event)) { server.chunkedResponseFinalize(); return; }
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
    if (!Timeline::readAt(file, positions[i].index, event)) { server.chunkedResponseFinalize(); return; }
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

bool parseCareRange(uint32_t& start, uint32_t& end) {
  return parseNumber(server.arg("start"), start) && parseNumber(server.arg("end"), end) &&
      start >= minimumTimestamp && end <= maximumTimestamp + 1 && end > start && end - start <= 26UL * 3600;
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
  unsigned feeds=0, changes=0, authors=0;
  File file = timeline.open();
  if (!file) return false;
  for (size_t i=0; i<timeline.size(); ++i) {
    if (i%32 == 0) yield();
    CareEvent event{};
    if (!Timeline::read(file,event)) return false;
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
    if (feed) {
      ++day.feeds;
      if (event.epoch < day.night) day.early = true;
    } else ++day.diapers;
  }
  file.close();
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
  char json[256];
  snprintf(json,sizeof(json),"{\"feeds\":%u,\"diapers\":%u,\"memories\":%u,\"firsts\":%u,\"entries\":%u,\"bottle\":%u,\"both\":%u,\"early\":%u,\"generation\":%lu,\"version\":%lu}",
    cached.feeds,cached.diapers,cached.memories,cached.firsts,cached.entries,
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
    File file=timeline.open();
    size_t used=0;
    bool comma=false;
    for (size_t i=0;i<timeline.size();++i) {
      if (i%32==0) yield();
      CareEvent event{};
      if (!Timeline::read(file,event)) { server.sendContent(""); return; }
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

void sendToday() {
  uint32_t start, end, before, beforeEpoch;
  if (!parseCareRange(start, end) || !parseNumber(server.arg("before"), before) ||
      !parseNumber(server.arg("beforeEpoch"), beforeEpoch)) {
    server.send(400, F("text/plain"), F("Invalid day range."));
    return;
  }
  int filterKind;
  if (!parseCareKind(filterKind)) return;
  File file = timelineReady ? timeline.open() : File{};
  if (!file) {
    server.send(503, F("text/plain"), F("Could not read the care history."));
    return;
  }
  server.sendHeader(F("Cache-Control"), F("no-store"));
  if (!server.chunkedResponseModeStart(200, "application/json")) {
    server.send(505, F("text/plain"), F("This endpoint requires HTTP/1.1."));
    return;
  }
  const bool details = server.arg("details") == "1";
  if (details && server.arg("order") == "time") {
    sendChronologicalPage(file, start, end, {beforeEpoch, before, 0}, filterKind);
    return;
  }
  server.sendContent(details ? "{\"events\":[" : "[");
  char chunk[100];
  size_t sent = 0;
  const size_t count = timeline.size();
  uint32_t lastId = 0;
  bool more = false;
  for (size_t index = 0; index < count; ++index) {
    CareEvent event{};
    if (!(details ? Timeline::readAt(file, count - index - 1, event) : Timeline::read(file, event))) {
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
      sendCareRow(event, sent != 0);
    } else {
      snprintf(chunk, sizeof(chunk), "%s[%lu,%u]", sent ? "," : "",
               static_cast<unsigned long>(event.epoch), static_cast<unsigned>(event.kind));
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
  File file = timelineReady ? timeline.open() : File{};
  if (!file) {
    server.send(503, F("text/plain"), F("Could not read the care history."));
    return;
  }
  server.sendHeader(F("Cache-Control"), F("no-store"));
  if (!server.chunkedResponseModeStart(200, "application/json")) {
    server.send(505, F("text/plain"), F("This endpoint requires HTTP/1.1."));
    return;
  }
  sendChronologicalPage(file, minimumTimestamp, maximumTimestamp + 1, {beforeEpoch, before, 0}, -1,
                        query.c_str(), query.length());
}

void sendCareWeek() {
  constexpr size_t days = 7;
  uint32_t edges[days + 1]{};
  const String requested = server.arg("edges");
  int start = 0;
  bool valid = requested.length() <= 87;
  for (size_t i = 0; valid && i <= days; ++i) {
    const int comma = requested.indexOf(',', start);
    valid = (i == days ? comma < 0 : comma >= 0) &&
        parseNumber(comma < 0 ? requested.substring(start) : requested.substring(start, comma), edges[i]) &&
        edges[i] >= minimumTimestamp && edges[i] <= maximumTimestamp + 1 &&
        (!i || (edges[i] > edges[i - 1] &&
          edges[i] - edges[i - 1] >= 22UL * 3600 && edges[i] - edges[i - 1] <= 26UL * 3600));
    start = comma + 1;
  }
  if (!valid) {
    server.send(400, F("text/plain"), F("Invalid seven-day journal range."));
    return;
  }
  File file = timelineReady ? timeline.open() : File{};
  if (!file) {
    server.send(503, F("text/plain"), F("Could not read the care history."));
    return;
  }
  unsigned counts[days][2]{};
  for (size_t index = 0; index < timeline.size(); ++index) {
    CareEvent event{};
    if (!Timeline::read(file, event)) {
      server.send(503, F("text/plain"), F("Could not read the care history."));
      return;
    }
    if (index % 32 == 0) yield();
    if (event.removed() || event.epoch < edges[0] || event.epoch >= edges[days]) continue;
    size_t day = 0;
    while (event.epoch >= edges[day + 1]) ++day;
    ++counts[day][static_cast<size_t>(event.kind)];
  }
  char json[128];
  size_t used = snprintf(json, sizeof(json), "[");
  for (size_t day = 0; day < days; ++day) {
    used += snprintf(json + used, sizeof(json) - used, "%s[%u,%u]", day ? "," : "", counts[day][0], counts[day][1]);
  }
  snprintf(json + used, sizeof(json) - used, "]");
  server.sendHeader(F("Cache-Control"), F("no-store"));
  server.send(200, F("application/json"), json);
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
  File file = timelineReady ? timeline.open() : File{};
  if (!file) {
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
  for (size_t index = 0; index < timeline.size(); ++index) {
    CareEvent event{};
    if (!Timeline::read(file, event)) {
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
  File file = timelineReady ? timeline.open() : File{};
  if (!file || file.size() != timeline.size() * sizeof(CareEvent)) {
    server.send(503, F("text/plain"), F("Could not read the care log."));
    return;
  }
  uint8_t buffer[768];
  memcpy(buffer, CareBackup::signature, CareBackup::signatureSize);
  CareBackup::putWord(buffer + CareBackup::signatureSize, timeline.size());
  size_t remaining = file.size();
  server.sendHeader(F("Cache-Control"), F("no-store"));
  server.sendHeader(F("Content-Disposition"), F("attachment; filename=\"nursery-care-backup.nursery\""));
  server.setContentLength(CareBackup::headerSize + remaining + CareBackup::footerSize);
  server.send(200, F("application/octet-stream"), "");
  server.sendContent(reinterpret_cast<const char*>(buffer), CareBackup::headerSize);
  uint32_t checksum = CareBackup::initialHash;
  while (remaining) {
    const size_t count = remaining < sizeof(buffer) ? remaining : sizeof(buffer);
    if (file.read(buffer, count) != count) {
      server.client().stop();
      return;
    }
    checksum = CareBackup::hash(checksum, buffer, count);
    server.sendContent(reinterpret_cast<const char*>(buffer), count);
    remaining -= count;
    yield();
  }
  CareBackup::putWord(buffer, checksum);
  server.sendContent(reinterpret_cast<const char*>(buffer), CareBackup::footerSize);
}

void clearRestore() {
  restoreFile.close();
  if (storageReady && LittleFS.exists(Timeline::restorePath())) LittleFS.remove(Timeline::restorePath());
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
    restoreFile = LittleFS.open(Timeline::restorePath(), "w");
    restoreFrame = CareBackup{};
    restoreStatus = restoreFile ? RestoreStatus::Receiving : RestoreStatus::Unavailable;
  } else if (upload.status == UPLOAD_FILE_WRITE && restoreStatus == RestoreStatus::Receiving) {
    bool writeFailed = false;
    if (!restoreFrame.consume(upload.buf, upload.currentSize, sizeof(CareEvent), Timeline::capacity(),
        [&writeFailed](const uint8_t* bytes, size_t length) {
          writeFailed = restoreFile.write(bytes, length) != length;
          return !writeFailed;
        })) {
      restoreStatus = writeFailed ? RestoreStatus::Unavailable : RestoreStatus::Invalid;
    }
  } else if (upload.status == UPLOAD_FILE_END && restoreStatus == RestoreStatus::Receiving) {
    restoreFile.close();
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
  } else if (result == RestoreStatus::NotEmpty || (result == RestoreStatus::Ready && !timeline.emptyForRestore())) {
    server.send(409, F("text/plain"), F("Restoring requires an empty care log."));
  } else if (result == RestoreStatus::Unavailable) {
    server.send(503, F("text/plain"), F("Storage is unavailable or has insufficient space."));
  } else if (result != RestoreStatus::Ready) {
    server.send(400, F("text/plain"), F("The backup is incomplete or invalid."));
  } else if (!timeline.restoreEmpty(restoreFrame.records)) {
    server.send(422, F("text/plain"), F("The backup records could not be restored."));
  } else {
    ++historyVersion;
    sendStatus();
  }
  clearRestore();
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
  uint32_t subtype, quantity, fullness, stoolColor, stoolTexture, seediness, caregiver;
  const String notes = server.arg("notes");
  if (!parseNumber(server.arg("subtype"), subtype) || !parseNumber(server.arg("quantity"), quantity) ||
      !parseNumber(server.arg("fullness"), fullness) || !parseNumber(server.arg("requestId"), event.requestId) ||
      !parseNumber(server.arg("stoolColor"), stoolColor) || !parseNumber(server.arg("stoolTexture"), stoolTexture) ||
      !parseNumber(server.arg("seediness"), seediness) || !parseNumber(server.arg("caregiver"), caregiver) ||
      stoolColor > stoolColorLimit || caregiver > caregiverLimit ||
      stoolTexture > stoolTextureLimit || seediness > seedinessLimit ||
      subtype > 3 || fullness > 3 ||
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
  event.fullness = fullness;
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
  if (!Timeline::eraseStored() || !ClimateArchive::eraseStored() || !Garden::erase()) return false;
  for (const char* file : {legacyHandoffPath, firstsPath, firstsStaged, tempPath}) {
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
  if (!readFile(dataResetMarker, &pending, sizeof(pending))) {
    char legacy;
    if (!readFile(dataResetMarker, &legacy, sizeof(legacy)) || legacy != '1') return false;
    pending = newDataGeneration();
    if (!saveFile(dataResetMarker, &pending, sizeof(pending))) return false;
  }
  return pending && eraseDeviceData(pending);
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

  server.collectHeaders(clientHeader, encodingHeader, restoreHeader);
  server.on(F("/"), HTTP_GET, sendDashboard);
  server.on(F("/api/lights"), HTTP_POST, changeLights);
  server.on(F("/api/status"), HTTP_GET, [] { sendStatus(); });
  server.on(F("/api/reset/prepare"), HTTP_POST, prepareDeviceReset);
  server.on(F("/api/reset/commit"), HTTP_POST, finishDeviceReset);
  server.on(F("/api/feed-timer"), HTTP_GET, sendSharedTimer);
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
  server.on(F("/api/week"), HTTP_GET, sendCareWeek);
  server.on(F("/api/search"), HTTP_GET, searchCareNotes);
  server.on(F("/api/export.csv"), HTTP_GET, exportCsv);
  server.on(F("/api/backup"), HTTP_GET, exportCareBackup);
  server.on(F("/api/restore"), HTTP_POST, finishCareRestore, receiveCareBackup);
  server.on(F("/api/wifi"), HTTP_POST, saveNetwork);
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
