// A stand-in for Arduino-ESP32's WiFi, answered by the simulated router in Network.cpp.
// Same calls, types and status codes as the core, for what the firmware uses.
#pragma once
#include <Arduino.h>
#include <esp_netif_net_stack.h>
#include <functional>

typedef enum {
  WL_IDLE_STATUS = 0,
  WL_NO_SSID_AVAIL = 1,
  WL_SCAN_COMPLETED = 2,
  WL_CONNECTED = 3,
  WL_CONNECT_FAILED = 4,
  WL_CONNECTION_LOST = 5,
  WL_DISCONNECTED = 6
} wl_status_t;
typedef enum { WIFI_MODE_NULL = 0, WIFI_MODE_STA, WIFI_MODE_AP, WIFI_MODE_APSTA } wifi_mode_t;
#define WIFI_OFF WIFI_MODE_NULL
#define WIFI_STA WIFI_MODE_STA
#define WIFI_AP WIFI_MODE_AP
#define WIFI_AP_STA WIFI_MODE_APSTA
typedef enum { WIFI_BAND_MODE_2G_ONLY = 1, WIFI_BAND_MODE_5G_ONLY = 2, WIFI_BAND_MODE_AUTO = 3 } wifi_band_mode_t;
typedef enum { WIFI_BAND_2G = 1, WIFI_BAND_5G = 2 } wifi_band_t;
typedef enum { WIFI_AUTH_OPEN = 0, WIFI_AUTH_WPA2_PSK = 3 } wifi_auth_mode_t;
typedef enum { ARDUINO_EVENT_WIFI_STA_DISCONNECTED = 113 } arduino_event_id_t;
typedef union {
  struct {
    uint8_t reason;
  } wifi_sta_disconnected;
} arduino_event_info_t;
typedef std::function<void(arduino_event_id_t event, arduino_event_info_t info)> WiFiEventFuncCb;
#define WIFI_SCAN_RUNNING (-1)
#define WIFI_SCAN_FAILED (-2)

class IPAddress {
 public:
  IPAddress(uint8_t a = 0, uint8_t b = 0, uint8_t c = 0, uint8_t d = 0) : bytes_ {a, b, c, d} {}
  uint8_t operator[](int index) const { return bytes_[index & 3]; }

 private:
  uint8_t bytes_[4];
};

class APClass {
 public:
  esp_netif_t* netif();
};

class WiFiClass {
 public:
  APClass AP;
  void persistent(bool persistent);
  static bool setHostname(const char* hostname);
  static bool mode(wifi_mode_t mode);
  static wifi_mode_t getMode();
  bool setAutoReconnect(bool autoReconnect);
  bool setBandMode(wifi_band_mode_t mode);
  wifi_band_t getBand();
  wl_status_t begin(const char* ssid, const char* passphrase = nullptr, int32_t channel = 0,
                    const uint8_t* bssid = nullptr, bool connect = true);
  bool disconnect(bool wifioff = false, bool eraseap = false, unsigned long timeoutLength = 100);
  wl_status_t status();
  int8_t RSSI();
  uint8_t channel();
  String macAddress();
  IPAddress localIP();
  IPAddress subnetMask();
  bool softAP(const char* ssid, const char* passphrase = nullptr, int channel = 1, int ssid_hidden = 0,
              int max_connection = 4, bool ftm_responder = false);
  bool softAPConfig(IPAddress local_ip, IPAddress gateway, IPAddress subnet);
  uint8_t softAPgetStationNum();
  int16_t scanNetworks(bool async = false, bool show_hidden = false, bool passive = false,
                       uint32_t max_ms_per_chan = 300, uint8_t channel = 0, const char* ssid = nullptr,
                       const uint8_t* bssid = nullptr);
  int16_t scanComplete();
  void scanDelete();
  String SSID(uint8_t index);
  int32_t RSSI(uint8_t index);
  int32_t channel(uint8_t index);
  wifi_auth_mode_t encryptionType(uint8_t index);
  size_t onEvent(WiFiEventFuncCb run, arduino_event_id_t event);
};
extern WiFiClass WiFi;
