// A stand-in for ESP-IDF's HTTP server. The simulator calls the registered handlers in-process
// with a request it builds (see !upload), and keeps the reply.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include "esp_err.h"

typedef void* httpd_handle_t;
typedef enum { HTTP_DELETE = 0, HTTP_GET = 1, HTTP_HEAD = 2, HTTP_POST = 3, HTTP_PUT = 4 } httpd_method_t;

typedef struct httpd_req {
  httpd_handle_t handle;
  int method;
  size_t content_len;
  void* user_ctx;
  void* sim;  // The simulator's request
} httpd_req_t;

typedef struct {
  const char* uri;
  httpd_method_t method;
  esp_err_t (*handler)(httpd_req_t* r);
  void* user_ctx;
} httpd_uri_t;

struct httpd_config_t {
  uint32_t stack_size = 4096;
  uint16_t server_port = 80;
};
#define HTTPD_DEFAULT_CONFIG() httpd_config_t()

#define HTTPD_RESP_USE_STRLEN -1
#define HTTPD_SOCK_ERR_FAIL -1
#define HTTPD_SOCK_ERR_TIMEOUT -3

esp_err_t httpd_start(httpd_handle_t* handle, const httpd_config_t* config);
esp_err_t httpd_register_uri_handler(httpd_handle_t handle, const httpd_uri_t* uri_handler);
int httpd_req_recv(httpd_req_t* r, char* buf, size_t buf_len);
esp_err_t httpd_req_get_hdr_value_str(httpd_req_t* r, const char* field, char* val, size_t val_size);
esp_err_t httpd_resp_set_status(httpd_req_t* r, const char* status);
esp_err_t httpd_resp_set_type(httpd_req_t* r, const char* type);
esp_err_t httpd_resp_send(httpd_req_t* r, const char* buf, long buf_len);  // ssize_t on the board
