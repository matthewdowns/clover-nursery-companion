// The one HTTP server: the app's files, the API and the live streams. ESP-IDF's server runs every
// handler on its own task, one at a time. The main loop sends to the open streams and never waits on
// one.
#pragma once
#include <Arduino.h>
#include <esp_http_server.h>
#include <atomic>
#include <mutex>
#include "Api.h"
#include "Idle.h"
#include "Patience.h"

namespace clover {

class Web {
 public:
  static constexpr uint8_t maxStreams = 4;        // Of maxSockets. The server spins if streams take them all.
  static constexpr uint8_t maxSockets = 10;
  static constexpr uint32_t pingEveryMs = 15000;
  static constexpr uint32_t roomEveryMs = 15000;
  static constexpr uint32_t peekEveryMs = 1000;
  static constexpr uint32_t countEveryMs = 50;
  static constexpr size_t changesMax = 65536;     // Of a body with changes or a backup's entries in it
  static constexpr size_t bodyMax = 4096;         // Of any other

  Web(Api& api, Access& access, CareLog& log, Settings& settings, StateStore& state, lights::Scenes& scenes,
      const Fittings& fittings)
      : api_(api), access_(access), log_(log), settings_(settings), state_(state), scenes_(scenes),
        fittings_(fittings) {}

  // Starts the server. Other modules register their routes on server() before serve().
  bool begin();
  httpd_handle_t server() const { return server_; }
  void serve();
  // For another module's route: false if the request came under a name that isn't this board's, and has its answer.
  bool meant(httpd_req_t* request);
  // address: this board's own on home Wi-Fi, such as "192.168.1.50", or "".
  void tick(uint32_t now, const char* address);
  uint8_t streams() const;

 private:
  // What a page that follows Clover has been told of, to tell it only what's new.
  struct Hints {
    uint32_t seq = 0;
    CareLog::State store = CareLog::State::Loading;
    uint32_t settings = 0;
    uint32_t parts = 0;
    uint32_t access = 0;
    uint32_t lights = 0;
    int32_t clock = 0;  // Seconds between UTC and the time since the board started
  };
  struct Stream {
    httpd_req_t* request = nullptr;
    int fd = -1;
    char tab[17] = "";
    uint32_t phone = 0;
    bool parent = false;
    bool lights = false;  // It may use them
    uint32_t may = 0;     // As it last heard, and until when
    uint32_t ends = 0;
    bool fresh = true;  // Told nothing yet
    Hints told;
    uint32_t sentAt = 0;
    uint32_t roomAt = 0;
    uint32_t peekedAt = 0;
    bool finished = false;
  };

  static esp_err_t onOpen(httpd_handle_t server, int fd);
  static int onRecv(httpd_handle_t server, int fd, char* out, size_t size, int flags);
  static esp_err_t onAny(httpd_req_t* request);
  static void onClose(void* self);
  static void onFull(void* self);
  esp_err_t answer(httpd_req_t* request);
  esp_err_t file(httpd_req_t* request, const char* path);
  esp_err_t newPage(httpd_req_t* request);
  esp_err_t live(httpd_req_t* request, const char* query, const Who& who);
  esp_err_t send(httpd_req_t* request, int status, const char* headers, JsonOut& out);
  esp_err_t refuse(httpd_req_t* request, int status, const char* code, const char* say, bool close);
  // Sends a phone on the setup hotspot to its page.
  esp_err_t toSetup(httpd_req_t* request);
  bool ours(httpd_req_t* request, bool hotspot, char* host, size_t room);
  Who caller(httpd_req_t* request, uint32_t now, Access::Token& cookie, bool& bearer);
  void close(httpd_req_t* request, int fd);
  void tell(Stream& stream, const Hints& now, uint32_t ms);
  void tellOwn(Stream& stream, const Hints& now, uint32_t ms, uint32_t utc);
  bool say(Stream& stream, const char* text, uint32_t now);
  bool isStream(int fd) const;

  Api& api_;
  Access& access_;
  CareLog& log_;
  Settings& settings_;
  StateStore& state_;
  lights::Scenes& scenes_;
  const Fittings& fittings_;
  httpd_handle_t server_ = nullptr;
  Patience patience_;
  Idle idle_;
  Buffer reply_;
  char* body_ = nullptr;
  std::mutex addressLock_;
  char address_[16] = "";
  uint32_t countedAt_ = 0;
  uint32_t partsAt_ = 0;
  uint32_t parts_ = 0;
  mutable std::mutex streamsLock_;
  // A page that reloads begins a new one before its old one is closed, so each may need two for a moment.
  Stream streams_[2 * maxStreams];
  std::atomic<bool> closing_ {false};
};

}  // namespace clover
