// The simulated app slots, bootloader and HTTP server. A simulated image is 0xE9 followed by
// "CLOVER-SIM:<kind>"; anything else fails esp_ota_end's check, as a corrupt image would.
#include <esp_http_server.h>
#include <esp_ota_ops.h>
#include <esp_random.h>
#include <algorithm>
#include <cstring>
#include <random>
#include <sstream>
#include <vector>
#include "Sim.h"

using sim::world;

namespace {

esp_partition_t slots[2] = {{0x10000, 0x300000, "app0"}, {0x310000, 0x300000, "app1"}};
std::vector<uint8_t> incoming;
bool writing = false;

int indexOf(const esp_partition_t* partition) { return partition == &slots[1] ? 1 : 0; }

struct Handler {
  std::string uri;
  int method;
  esp_err_t (*run)(httpd_req_t*);
  void* context;
};
std::vector<Handler> handlers;
bool serving = false;

struct Request {
  const std::map<std::string, std::string>* headers;
  const std::string* body;
  size_t read = 0;
  size_t stallAt = SIZE_MAX;  // The sender goes quiet after this many bytes, without closing.
  std::string status = "200 OK";
  std::string reply;
  bool replied = false;
};

}  // namespace

void esp_fill_random(void* buf, size_t len) {
  static std::random_device source;
  for (size_t i = 0; i < len; ++i) static_cast<uint8_t*>(buf)[i] = uint8_t(source());
}

const esp_partition_t* esp_ota_get_running_partition() { return &slots[world().otaRunning]; }
const esp_partition_t* esp_ota_get_next_update_partition(const esp_partition_t*) {
  return &slots[1 - world().otaRunning];
}

esp_err_t esp_ota_get_state_partition(const esp_partition_t* partition, esp_ota_img_states_t* state) {
  *state = esp_ota_img_states_t(world().slotState[indexOf(partition)]);
  return ESP_OK;
}

esp_err_t esp_ota_begin(const esp_partition_t* partition, size_t, esp_ota_handle_t* handle) {
  if (world().slotState[world().otaRunning] == ESP_OTA_IMG_PENDING_VERIFY) return ESP_ERR_OTA_ROLLBACK_INVALID_STATE;
  if (indexOf(partition) == world().otaRunning) return ESP_FAIL;
  incoming.clear();
  writing = true;
  *handle = 1;
  return ESP_OK;
}

esp_err_t esp_ota_write(esp_ota_handle_t, const void* data, size_t size) {
  if (!writing) return ESP_ERR_INVALID_STATE;
  const uint8_t* bytes = static_cast<const uint8_t*>(data);
  incoming.insert(incoming.end(), bytes, bytes + size);
  return incoming.size() <= slots[0].size ? ESP_OK : ESP_FAIL;
}

esp_err_t esp_ota_end(esp_ota_handle_t) {
  if (!writing) return ESP_ERR_INVALID_STATE;
  writing = false;
  const std::string prefix = "\xE9" "CLOVER-SIM:";
  const std::string head(incoming.begin(), incoming.begin() + std::min<size_t>(incoming.size(), 64));
  if (head.rfind(prefix, 0) != 0) return ESP_ERR_OTA_VALIDATE_FAILED;
  std::string kind = head.substr(prefix.size());
  kind = kind.substr(0, kind.find('\n'));
  world().slotKind[1 - world().otaRunning] = kind;
  return ESP_OK;
}

esp_err_t esp_ota_abort(esp_ota_handle_t) {
  writing = false;
  incoming.clear();
  return ESP_OK;
}

esp_err_t esp_ota_set_boot_partition(const esp_partition_t* partition) {
  const int index = indexOf(partition);
  world().otaNext = index;
  world().slotState[index] = ESP_OTA_IMG_NEW;
  return ESP_OK;
}

esp_err_t esp_ota_mark_app_valid_cancel_rollback() {
  world().slotState[world().otaRunning] = ESP_OTA_IMG_VALID;
  return ESP_OK;
}

esp_err_t esp_ota_mark_app_invalid_rollback_and_reboot() {
  sim::World& w = world();
  w.slotState[w.otaRunning] = ESP_OTA_IMG_INVALID;
  w.otaNext = 1 - w.otaRunning;
  sim::restart("restart");
}

esp_err_t httpd_start(httpd_handle_t* handle, const httpd_config_t*) {
  serving = true;
  *handle = &serving;
  return ESP_OK;
}

esp_err_t httpd_register_uri_handler(httpd_handle_t, const httpd_uri_t* uri) {
  handlers.push_back({uri->uri, uri->method, uri->handler, uri->user_ctx});
  return ESP_OK;
}

int httpd_req_recv(httpd_req_t* r, char* buf, size_t len) {
  Request& q = *static_cast<Request*>(r->sim);
  if (q.read >= q.stallAt) return HTTPD_SOCK_ERR_TIMEOUT;  // As ESP-IDF does after recv_wait_timeout
  const size_t left = std::min(q.body->size(), q.stallAt) - q.read;
  const size_t n = std::min(len, left);
  if (n == 0) return HTTPD_SOCK_ERR_FAIL;
  memcpy(buf, q.body->data() + q.read, n);
  q.read += n;
  return int(n);
}

esp_err_t httpd_req_get_hdr_value_str(httpd_req_t* r, const char* field, char* val, size_t size) {
  const Request& q = *static_cast<Request*>(r->sim);
  const auto found = q.headers->find(field);
  if (found == q.headers->end() || found->second.size() + 1 > size) return ESP_FAIL;
  memcpy(val, found->second.c_str(), found->second.size() + 1);
  return ESP_OK;
}

esp_err_t httpd_resp_set_status(httpd_req_t* r, const char* status) {
  static_cast<Request*>(r->sim)->status = status;
  return ESP_OK;
}

esp_err_t httpd_resp_set_type(httpd_req_t*, const char*) { return ESP_OK; }

esp_err_t httpd_resp_send(httpd_req_t* r, const char* buf, long len) {
  Request& q = *static_cast<Request*>(r->sim);
  q.reply.assign(buf, len < 0 ? strlen(buf) : size_t(len));
  q.replied = true;
  return ESP_OK;
}

namespace sim {

void bootloader() {
  World& w = world();
  if (w.otaNext != w.otaRunning) {
    w.otaRunning = w.otaNext;
    if (w.slotState[w.otaRunning] == ESP_OTA_IMG_NEW) w.slotState[w.otaRunning] = ESP_OTA_IMG_PENDING_VERIFY;
  } else if (w.slotState[w.otaRunning] == ESP_OTA_IMG_PENDING_VERIFY) {
    // Rebooted before it proved itself: the bootloader goes back to the other slot.
    w.slotState[w.otaRunning] = ESP_OTA_IMG_ABORTED;
    w.otaRunning = w.otaNext = 1 - w.otaRunning;
    printf("[sim] the bootloader rolled back to %s\n", slots[w.otaRunning].label);
  }
}

const std::string& runningKind() { return world().slotKind[world().otaRunning]; }

std::string saveOta() {
  const World& w = world();
  std::ostringstream out;
  out << w.otaRunning << ":" << w.otaNext << ":" << w.slotKind[0] << ":" << w.slotState[0] << ":" << w.slotKind[1]
      << ":" << w.slotState[1];
  return out.str();
}

void loadOta(const std::string& saved) {
  World& w = world();
  std::istringstream in(saved);
  std::string part;
  std::vector<std::string> f;
  while (std::getline(in, part, ':')) f.push_back(part);
  if (f.size() != 6) return;
  w.otaRunning = atoi(f[0].c_str()) & 1;
  w.otaNext = atoi(f[1].c_str()) & 1;
  w.slotKind[0] = f[2];
  w.slotState[0] = atoi(f[3].c_str());
  w.slotKind[1] = f[4];
  w.slotState[1] = atoi(f[5].c_str());
}

std::string http(const std::string& method, const std::string& uri, const std::map<std::string, std::string>& headers,
                 const std::string& body, std::string& reply, size_t stallAt) {
  if (!serving) return "no server";
  const int wanted = method == "GET" ? HTTP_GET : HTTP_POST;
  for (const Handler& h : handlers) {
    if (h.uri != uri || h.method != wanted) continue;
    Request q;
    q.headers = &headers;
    q.body = &body;
    q.stallAt = stallAt;
    httpd_req_t request {};
    request.method = wanted;
    request.content_len = body.size();
    request.user_ctx = h.context;
    request.sim = &q;
    h.run(&request);
    reply = q.reply;
    return q.replied ? q.status : "closed with no reply";
  }
  return "404 Not Found";
}

}  // namespace sim
