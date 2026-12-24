// A stand-in for ESP-IDF's HTTP server, over real sockets in sim/Http.cpp. Same calls, limits and
// order of work, as far as the firmware uses them.
#pragma once
#include <limits.h>
#include <stddef.h>
#include <stdint.h>
#include <sys/types.h>
#include "esp_err.h"

typedef void* httpd_handle_t;
typedef enum { HTTP_DELETE = 0, HTTP_GET = 1, HTTP_HEAD = 2, HTTP_POST = 3, HTTP_PUT = 4, HTTP_OPTIONS = 6 } httpd_method_t;
#define HTTP_ANY INT_MAX
#define ESP_ERR_HTTPD_RESULT_TRUNC 0xb004
#define CONFIG_HTTPD_MAX_URI_LEN 512

typedef struct httpd_req {
  httpd_handle_t handle;
  int method;
  char uri[CONFIG_HTTPD_MAX_URI_LEN + 1];
  size_t content_len;
  void* aux;
  void* user_ctx;
} httpd_req_t;

typedef struct {
  const char* uri;
  httpd_method_t method;
  esp_err_t (*handler)(httpd_req_t* r);
  void* user_ctx;
} httpd_uri_t;

typedef bool (*httpd_uri_match_func_t)(const char* reference_uri, const char* uri_to_match, size_t match_upto);
typedef esp_err_t (*httpd_open_func_t)(httpd_handle_t hd, int sockfd);
typedef void (*httpd_work_fn_t)(void* arg);
typedef void (*httpd_free_ctx_fn_t)(void* ctx);
typedef int (*httpd_recv_func_t)(httpd_handle_t hd, int sockfd, char* buf, size_t buf_len, int flags);

struct httpd_config_t {
  size_t stack_size = 4096;
  uint16_t server_port = 80;
  uint16_t max_open_sockets = 7;
  size_t max_req_hdr_len = 1024;
  uint16_t recv_wait_timeout = 5;
  uint16_t send_wait_timeout = 5;
  bool lru_purge_enable = false;
  bool keep_alive_enable = false;
  int keep_alive_idle = 0;
  int keep_alive_interval = 0;
  int keep_alive_count = 0;
  void* global_user_ctx = nullptr;
  httpd_free_ctx_fn_t global_user_ctx_free_fn = nullptr;
  httpd_open_func_t open_fn = nullptr;
  httpd_uri_match_func_t uri_match_fn = nullptr;
};
#define HTTPD_DEFAULT_CONFIG() httpd_config_t()

#define HTTPD_RESP_USE_STRLEN -1
#define HTTPD_SOCK_ERR_FAIL -1
#define HTTPD_SOCK_ERR_INVALID -2
#define HTTPD_SOCK_ERR_TIMEOUT -3

esp_err_t httpd_start(httpd_handle_t* handle, const httpd_config_t* config);
esp_err_t httpd_register_uri_handler(httpd_handle_t handle, const httpd_uri_t* uri_handler);
bool httpd_uri_match_wildcard(const char* uri_template, const char* uri_to_match, size_t match_upto);
int httpd_req_recv(httpd_req_t* r, char* buf, size_t buf_len);
esp_err_t httpd_req_get_hdr_value_str(httpd_req_t* r, const char* field, char* val, size_t val_size);
esp_err_t httpd_req_get_cookie_val(httpd_req_t* r, const char* cookie_name, char* val, size_t* val_size);
int httpd_req_to_sockfd(httpd_req_t* r);
esp_err_t httpd_req_async_handler_begin(httpd_req_t* r, httpd_req_t** out);
esp_err_t httpd_req_async_handler_complete(httpd_req_t* r);
int httpd_send(httpd_req_t* r, const char* buf, size_t buf_len);
esp_err_t httpd_resp_set_status(httpd_req_t* r, const char* status);
esp_err_t httpd_resp_set_type(httpd_req_t* r, const char* type);
esp_err_t httpd_resp_set_hdr(httpd_req_t* r, const char* field, const char* value);
esp_err_t httpd_resp_send(httpd_req_t* r, const char* buf, ssize_t buf_len);
esp_err_t httpd_queue_work(httpd_handle_t handle, httpd_work_fn_t work, void* arg);
esp_err_t httpd_sess_trigger_close(httpd_handle_t handle, int sockfd);
esp_err_t httpd_get_client_list(httpd_handle_t handle, size_t* fds, int* client_fds);
esp_err_t httpd_sess_set_recv_override(httpd_handle_t handle, int sockfd, httpd_recv_func_t recv_func);
void* httpd_get_global_user_ctx(httpd_handle_t handle);
