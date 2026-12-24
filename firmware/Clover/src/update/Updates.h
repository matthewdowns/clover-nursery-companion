// Firmware updates over Wi-Fi: the update key, the app slot, the HTTP route and the trial boot.
//   GET  /api/update   → {"nonce":"<32 hex>","space":<bytes>}
//   POST /api/update   the raw image, with X-Update-Size, X-Update-SHA256 and X-Update-Proof
// ESP-IDF's HTTP server runs on its own task, so the main loop never waits on an upload.
// Each write to flash takes the flash gate, so it can't land in the middle of a sensor transaction.
#pragma once
#include <Arduino.h>
#include <esp_http_server.h>
#include <esp_ota_ops.h>
#include <atomic>
#include "UpdateEngine.h"

namespace clover {

class OtaSlot : public UpdateSlot {
 public:
  size_t capacity() const override;
  bool onTrial() const override;
  bool begin(size_t size) override;
  bool write(const uint8_t* data, size_t length) override;
  bool finish() override;
  void abort() override;

 private:
  const esp_partition_t* target_ = nullptr;
  esp_ota_handle_t handle_ = 0;
};

class Updates {
 public:
  static constexpr uint32_t restartDelayMs = 500;  // Time for the reply to reach the sender.
  static constexpr uint8_t maxStalls = 3;          // Receive timeouts in a row, 5 s each, before giving up

  Updates();
  void begin(Print& log, uint32_t now);
  // Adds the update route to the web server. ours: false if a request wasn't meant for this board, and has its answer.
  using Ours = bool (*)(httpd_req_t* request);
  void serve(httpd_handle_t server, Ours ours);
  // healthy: the trial's test, such as being on home Wi-Fi if a network is saved.
  void tick(uint32_t now, bool healthy);
  bool onTrial() const { return trial_.onTrial(); }
  // Ends a trial at the next tick: this firmware is kept.
  void vouch() { trial_.vouch(); }
  // True once an update is in place and its reply has had time to leave. The sketch restarts.
  bool restartDue(uint32_t now) const { return restartWanted_ && int32_t(now - restartAt_) >= 0; }

  // 64 hex digits. Stored in flash; never printed.
  bool setKey(const char* hex);
  bool hasKey() const { return engine_.hasKey(); }
  void printStatus(Print& out, uint32_t now) const;

 private:
  static esp_err_t onChallenge(httpd_req_t* request);
  static esp_err_t onImage(httpd_req_t* request);
  esp_err_t receive(httpd_req_t* request);
  void finished(UpdateResult result);

  Print* log_ = nullptr;
  Ours ours_ = nullptr;
  bool serving_ = false;
  OtaSlot slot_;
  UpdateEngine engine_;
  TrialBoot trial_;
  std::atomic<uint8_t> last_ {uint8_t(UpdateResult::Ok)};
  std::atomic<bool> tried_ {false};
  std::atomic<uint32_t> attempts_ {0};
  uint32_t reported_ = 0;
  std::atomic<bool> restartWanted_ {false};
  std::atomic<uint32_t> restartAt_ {0};
  uint8_t chunk_[4096];  // On the HTTP task, which has a small stack.
};

}  // namespace clover
