#include "Updates.h"
#include <Preferences.h>
#include <ctype.h>
#include <esp_random.h>
#include <stdlib.h>
#include <string.h>
#include "../core/FlashGate.h"

namespace clover {

namespace {

constexpr const char* store = "update";
constexpr size_t maxImage = 3 * 1024 * 1024;

bool fromHex(const char* text, uint8_t* out, size_t length) {
  if (strlen(text) != length * 2) return false;
  for (size_t i = 0; i < length; ++i) {
    char pair[3] = {text[2 * i], text[2 * i + 1], 0};
    char* end;
    const unsigned long v = strtoul(pair, &end, 16);
    if (*end || !isxdigit((unsigned char)pair[0]) || !isxdigit((unsigned char)pair[1])) return false;
    out[i] = uint8_t(v);
  }
  return true;
}

void toHex(const uint8_t* data, size_t length, char* out) {
  static const char digits[] = "0123456789abcdef";
  for (size_t i = 0; i < length; ++i) {
    out[2 * i] = digits[data[i] >> 4];
    out[2 * i + 1] = digits[data[i] & 15];
  }
  out[2 * length] = '\0';
}

bool header(httpd_req_t* request, const char* name, char* out, size_t size) {
  return httpd_req_get_hdr_value_str(request, name, out, size) == ESP_OK;
}

}  // namespace

size_t OtaSlot::capacity() const {
  const esp_partition_t* next = esp_ota_get_next_update_partition(nullptr);
  return next ? next->size : 0;
}

bool OtaSlot::onTrial() const {
  esp_ota_img_states_t state;
  return esp_ota_get_state_partition(esp_ota_get_running_partition(), &state) == ESP_OK &&
         state == ESP_OTA_IMG_PENDING_VERIFY;
}

bool OtaSlot::begin(size_t size) {
  target_ = esp_ota_get_next_update_partition(nullptr);
  std::lock_guard<std::mutex> burst(flashGate());
  // The slot is erased as the image arrives. Erasing it all here would stop the board for seconds.
  return target_ && size <= target_->size && esp_ota_begin(target_, OTA_WITH_SEQUENTIAL_WRITES, &handle_) == ESP_OK;
}

bool OtaSlot::write(const uint8_t* data, size_t length) {
  std::lock_guard<std::mutex> burst(flashGate());
  return esp_ota_write(handle_, data, length) == ESP_OK;
}

bool OtaSlot::finish() {
  std::lock_guard<std::mutex> burst(flashGate());
  // esp_ota_end checks the image's header, checksum and hash for this chip.
  return esp_ota_end(handle_) == ESP_OK && esp_ota_set_boot_partition(target_) == ESP_OK;
}

void OtaSlot::abort() {
  std::lock_guard<std::mutex> burst(flashGate());
  esp_ota_abort(handle_);
}

Updates::Updates() : engine_(slot_, esp_fill_random) {}

void Updates::begin(Print& log, uint32_t now) {
  log_ = &log;
  Preferences saved;
  char hex[UpdateEngine::keySize * 2 + 1] = "";
  uint8_t key[UpdateEngine::keySize];
  if (saved.begin(store, true)) {
    saved.getString("key", hex, sizeof hex);
    saved.end();
  }
  if (fromHex(hex, key, sizeof key)) engine_.setKey(key);
  trial_.begin(slot_.onTrial(), now);
  if (trial_.onTrial()) log.println("This firmware is new and on trial. It keeps itself after 2 minutes of health.");
}

void Updates::serve(httpd_handle_t server, Ours ours) {
  ours_ = ours;
  httpd_uri_t challenge = {};
  challenge.uri = "/api/update";
  challenge.method = HTTP_GET;
  challenge.handler = onChallenge;
  challenge.user_ctx = this;
  httpd_register_uri_handler(server, &challenge);
  httpd_uri_t image = challenge;
  image.method = HTTP_POST;
  image.handler = onImage;
  httpd_register_uri_handler(server, &image);
  serving_ = true;
}

void Updates::tick(uint32_t now, bool healthy) {
  if (attempts_ != reported_) {
    reported_ = attempts_;
    const UpdateResult result = UpdateResult(last_.load());
    if (result != UpdateResult::Ok) log_->printf("Update refused: %s.\n", updateResultText(result));
  }
  switch (trial_.tick(healthy, now)) {
    case TrialBoot::Verdict::None: break;
    case TrialBoot::Verdict::Keep:
      esp_ota_mark_app_valid_cancel_rollback();
      log_->println("The new firmware passed its trial and is kept.");
      break;
    case TrialBoot::Verdict::RollBack:
      log_->println("The new firmware never got healthy. Going back to the last one.");
      Serial.flush();
      esp_ota_mark_app_invalid_rollback_and_reboot();
      break;
  }
}

bool Updates::setKey(const char* hex) {
  uint8_t key[UpdateEngine::keySize];
  char lower[UpdateEngine::keySize * 2 + 1];
  if (!fromHex(hex, key, sizeof key)) return false;
  toHex(key, sizeof key, lower);
  Preferences saved;
  const bool stored = saved.begin(store, false) && saved.putString("key", lower) == strlen(lower);
  saved.end();
  if (stored) engine_.setKey(key);
  return stored;
}

void Updates::printStatus(Print& out, uint32_t now) const {
  const esp_partition_t* running = esp_ota_get_running_partition();
  out.printf("Running: %s", running ? running->label : "unknown");
  if (trial_.onTrial()) {
    out.printf(", on trial for %lu s so far", (unsigned long)(trial_.trialFor(now) / 1000));
  }
  out.println();
  out.printf("Updates over Wi-Fi: %s\n", !hasKey() ? "refused until an update key is set over USB"
                                       : serving_ ? "ready, at /api/update"
                                                 : "off: the web server didn't start");
  if (tried_) out.printf("Last update: %s\n", updateResultText(UpdateResult(last_.load())));
}

esp_err_t Updates::onChallenge(httpd_req_t* request) {
  Updates& self = *static_cast<Updates*>(request->user_ctx);
  // The server would read a body that nothing here asked for, however long.
  if (!self.ours_(request) || request->content_len) return ESP_FAIL;
  uint8_t nonce[UpdateEngine::nonceSize];
  char hex[UpdateEngine::nonceSize * 2 + 1];
  self.engine_.issueNonce(millis(), nonce);
  toHex(nonce, sizeof nonce, hex);
  char body[96];
  snprintf(body, sizeof body, "{\"nonce\":\"%s\",\"space\":%lu}", hex, (unsigned long)self.slot_.capacity());
  httpd_resp_set_type(request, "application/json");
  return httpd_resp_send(request, body, HTTPD_RESP_USE_STRLEN);
}

esp_err_t Updates::onImage(httpd_req_t* request) {
  Updates& self = *static_cast<Updates*>(request->user_ctx);
  return self.ours_(request) ? self.receive(request) : ESP_FAIL;
}

esp_err_t Updates::receive(httpd_req_t* request) {
  char sizeText[16], shaText[65], proofText[65];
  uint8_t sha[32], proof[32];
  UpdateResult result = UpdateResult::BadDigest;
  const char* status = "400 Bad Request";
  if (!header(request, "X-Update-Size", sizeText, sizeof sizeText) ||
      !header(request, "X-Update-SHA256", shaText, sizeof shaText) ||
      !header(request, "X-Update-Proof", proofText, sizeof proofText) || !fromHex(shaText, sha, 32) ||
      !fromHex(proofText, proof, 32) || strtoul(sizeText, nullptr, 10) != request->content_len ||
      request->content_len > maxImage) {
    httpd_resp_set_status(request, status);
    httpd_resp_send(request, "Send the image with its X-Update-Size, X-Update-SHA256 and X-Update-Proof.",
                    HTTPD_RESP_USE_STRLEN);
    return ESP_FAIL;
  }

  result = engine_.start(uint32_t(request->content_len), sha, proof, millis());
  // A sender without the key gets its reply at once, and the connection closes: reading its body
  // would let anyone on the network hold the server.
  const bool stranger =
      result == UpdateResult::NoKey || result == UpdateResult::NoNonce || result == UpdateResult::BadProof;
  size_t left = stranger ? 0 : request->content_len;
  uint8_t stalls = 0;
  while (left > 0) {
    const int got = httpd_req_recv(request, reinterpret_cast<char*>(chunk_), left < sizeof chunk_ ? left : sizeof chunk_);
    if (got == HTTPD_SOCK_ERR_TIMEOUT && ++stalls < maxStalls) continue;
    if (got <= 0) {
      // The sender went away or stalled: give up, so the next update isn't kept waiting.
      engine_.abort();
      finished(UpdateResult::Stalled);
      return ESP_FAIL;
    }
    stalls = 0;
    left -= size_t(got);
    // After a refusal of a sender with the key, the rest is read and dropped, so it gets the reason.
    if (result == UpdateResult::Ok) result = engine_.write(chunk_, size_t(got));
  }
  if (result == UpdateResult::Ok) result = engine_.finish();
  finished(result);

  switch (result) {
    case UpdateResult::Ok: status = "200 OK"; break;
    case UpdateResult::NoKey:
    case UpdateResult::BadProof: status = "403 Forbidden"; break;
    case UpdateResult::Busy:
    case UpdateResult::OnTrial:
    case UpdateResult::NoNonce: status = "409 Conflict"; break;
    case UpdateResult::TooBig: status = "413 Payload Too Large"; break;
    case UpdateResult::BadDigest:
    case UpdateResult::BadImage: status = "422 Unprocessable Entity"; break;
    case UpdateResult::Stalled:
    case UpdateResult::WriteFailed: status = "500 Internal Server Error"; break;
  }
  httpd_resp_set_status(request, status);
  httpd_resp_set_type(request, "text/plain");
  const esp_err_t sent = httpd_resp_send(request, updateResultText(result), HTTPD_RESP_USE_STRLEN);
  return stranger ? ESP_FAIL : sent;
}

void Updates::finished(UpdateResult result) {
  last_ = uint8_t(result);
  tried_ = true;
  ++attempts_;
  if (result != UpdateResult::Ok) return;
  restartAt_ = millis() + restartDelayMs;
  restartWanted_ = true;
}

}  // namespace clover
