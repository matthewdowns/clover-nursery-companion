#include "Web.h"
#include <ctype.h>
#include <errno.h>
#include <esp_heap_caps.h>
#include <lwip/sockets.h>
#include <stdio.h>
#include <string.h>
#include <strings.h>
#include "../net/HotspotRange.h"
#include "../net/Network.h"
#include "Bundle.h"

namespace clover {

namespace {

constexpr size_t headRoom = 640;  // Kept free in front of each reply for its status line and headers
constexpr const char* wrongName = "Use Clover's own name or IP address.";
// On every answer. Without the second, any web page could load Clover's icon, and so tell that there's a baby at home.
#define CLOVER_GUARDS "X-Content-Type-Options: nosniff\r\nCross-Origin-Resource-Policy: same-origin\r\n"

const char* statusText(int status) {
  switch (status) {
    case 200: return "200 OK";
    case 302: return "302 Found";
    case 304: return "304 Not Modified";
    case 400: return "400 Bad Request";
    case 401: return "401 Unauthorized";
    case 403: return "403 Forbidden";
    case 404: return "404 Not Found";
    case 408: return "408 Request Timeout";
    case 409: return "409 Conflict";
    case 413: return "413 Content Too Large";
    case 421: return "421 Misdirected Request";
    case 429: return "429 Too Many Requests";
    case 503: return "503 Service Unavailable";
    case 507: return "507 Insufficient Storage";
  }
  return "500 Internal Server Error";
}

// As patient with a slow reader as with a slow sender.
bool sendAll(httpd_req_t* request, const char* data, size_t size) {
  const uint32_t started = millis();
  const uint32_t most = Patience::firstMs + uint32_t(size) / Patience::bytesPerMs;
  while (size) {
    const int sent = httpd_send(request, data, size);
    if (sent <= 0) return false;
    data += sent;
    size -= size_t(sent);
    if (size && millis() - started >= most) return false;
  }
  return true;
}

bool header(httpd_req_t* request, const char* name, char* out, size_t size) {
  return httpd_req_get_hdr_value_str(request, name, out, size) == ESP_OK;
}

// The key in a request's header, as a person may have typed it: with the word Bearer or without it, with capitals, or
// with a space too many. False if a request shows none
bool shownKey(httpd_req_t* request, char (&key)[80]) {
  if (httpd_req_get_hdr_value_str(request, "Authorization", key, sizeof key) == ESP_ERR_NOT_FOUND) return false;
  char* end = key;
  for (const char* p = strncasecmp(key, "Bearer", 6) == 0 ? key + 6 : key; *p; ++p) {
    if (*p != ' ' && *p != ':') *end++ = char(tolower(*p));
  }
  *end = '\0';
  return strncmp(key, "basic", 5) != 0;  // A browser adds that kind on its own.
}

// One end of a connection. The server listens on IPv6 sockets, so an IPv4 address may come inside one.
bool addressOf(const sockaddr_storage& end, uint8_t (&out)[4]) {
  if (end.ss_family == AF_INET) {
    memcpy(out, &reinterpret_cast<const sockaddr_in&>(end).sin_addr, 4);
    return true;
  }
  if (end.ss_family != AF_INET6) return false;
  static const uint8_t inside[12] = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xFF, 0xFF};
  uint8_t whole[16];
  memcpy(whole, &reinterpret_cast<const sockaddr_in6&>(end).sin6_addr, sizeof whole);
  memcpy(out, whole + 12, 4);
  return memcmp(whole, inside, sizeof inside) == 0;
}

// Whether a request came in over the setup hotspot. Only the connection says so, never the request.
bool overHotspot(int fd) {
  sockaddr_storage here = {}, there = {};
  socklen_t hereSize = sizeof here, thereSize = sizeof there;
  uint8_t mine[4], theirs[4];
  return lwip_getsockname(fd, reinterpret_cast<sockaddr*>(&here), &hereSize) == 0 &&
         lwip_getpeername(fd, reinterpret_cast<sockaddr*>(&there), &thereSize) == 0 && addressOf(here, mine) &&
         addressOf(there, theirs) && onHotspot(mine, theirs, homeNetwork());
}

// The hotspot's own address as the name a request asks for
bool hotspotHost(const char* host) {
  char own[16];
  hotspotAddressText(own);
  return strcmp(host, own) == 0;
}

bool isJson(const char* type) {
  constexpr size_t size = sizeof "application/json" - 1;
  if (strncasecmp(type, "application/json", size) != 0) return false;
  while (type[size] == ' ' && type[size + 1]) ++type;
  return type[size] == '\0' || type[size] == ';';
}

const BundleFile* fileAt(const char* path) {
  for (uint32_t i = 0; i < bundleCount; ++i) {
    if (strcmp(bundle[i].path, path) == 0) return &bundle[i];
  }
  return nullptr;
}

// The part states, as one number that changes when any of them does.
uint32_t partStates(const Readings& readings) {
  uint32_t all = 1;
  for (const PartReport& part : readings.parts) all = all * 8 + uint32_t(part.state);
  return all;
}

}  // namespace

bool Web::begin() {
  if (!api_.begin()) return false;
  body_ = static_cast<char*>(heap_caps_malloc(changesMax, MALLOC_CAP_SPIRAM));
  if (!body_) return false;
  httpd_config_t config = HTTPD_DEFAULT_CONFIG();
  config.stack_size = 8192;
  config.max_open_sockets = maxSockets;
  config.max_req_hdr_len = 2048;
  config.lru_purge_enable = false;  // A new phone waits until onFull has made room.
  config.keep_alive_enable = true;
  config.keep_alive_idle = 30;
  config.uri_match_fn = httpd_uri_match_wildcard;
  config.open_fn = onOpen;
  config.global_user_ctx = this;
  config.global_user_ctx_free_fn = [](void*) {};  // The server would free it otherwise.
  if (httpd_start(&server_, &config) != ESP_OK) server_ = nullptr;
  return server_ != nullptr;
}

void Web::serve() {
  httpd_uri_t any = {};
  any.uri = "/*";
  any.method = httpd_method_t(HTTP_ANY);
  any.handler = onAny;
  any.user_ctx = this;
  httpd_register_uri_handler(server_, &any);
}

esp_err_t Web::onOpen(httpd_handle_t server, int fd) {
  const int on = 1;  // Replies are whole when they're sent, so waiting to fill a packet only adds delay.
  lwip_setsockopt(fd, IPPROTO_TCP, TCP_NODELAY, &on, sizeof on);
  Web& web = *static_cast<Web*>(httpd_get_global_user_ctx(server));
  web.patience_.answered(fd);
  web.idle_.opened(fd, millis());
  return httpd_sess_set_recv_override(server, fd, onRecv);
}

// Every read of every request, its headers too, so one rule covers them all.
int Web::onRecv(httpd_handle_t server, int fd, char* out, size_t size, int flags) {
  Patience& patience = static_cast<Web*>(httpd_get_global_user_ctx(server))->patience_;
  if (!patience.mayRead(fd, millis())) return HTTPD_SOCK_ERR_FAIL;
  const ssize_t got = lwip_recv(fd, out, size, flags);
  const int why = errno;
  patience.read(fd, got > 0 ? size_t(got) : 0, millis());
  if (got >= 0) return int(got);
  return why == EAGAIN || why == EWOULDBLOCK || why == EINTR ? HTTPD_SOCK_ERR_TIMEOUT : HTTPD_SOCK_ERR_FAIL;
}

esp_err_t Web::onAny(httpd_req_t* request) {
  Web& web = *static_cast<Web*>(request->user_ctx);
  const int fd = httpd_req_to_sockfd(request);
  const esp_err_t result = web.answer(request);
  web.patience_.answered(fd);
  web.idle_.answered(fd, millis());
  return result;
}

esp_err_t Web::send(httpd_req_t* request, int status, const char* headers, JsonOut& out) {
  if (!reply_.ok()) {
    status = 500;
    headers = "";
    reply_.clear(headRoom);
    apiError(out, status, "no_memory", "Clover is out of memory. Try again.");
    out.retryAfter = 0;
    if (!reply_.ok()) return ESP_FAIL;
  }
  char retry[32] = "";
  if (out.retryAfter) snprintf(retry, sizeof retry, "Retry-After: %u\r\n", unsigned(out.retryAfter));
  char head[headRoom];
  const size_t size = reply_.size() - headRoom;
  const int n = snprintf(head, sizeof head,
                         "HTTP/1.1 %s\r\nContent-Type: %s\r\nContent-Length: %u\r\n"
                         "Cache-Control: no-store\r\n" CLOVER_GUARDS "%s%s\r\n",
                         statusText(status), out.plain ? "text/plain; charset=utf-8" : "application/json", unsigned(size),
                         retry, headers);
  if (n < 0 || size_t(n) >= sizeof head) return ESP_FAIL;
  // Head and body go out in one packet when they fit in one.
  char* start = reply_.data() + headRoom - n;
  memcpy(start, head, size_t(n));
  return sendAll(request, start, size_t(n) + size) ? ESP_OK : ESP_FAIL;
}

// close: don't read the rest of the body, which could be anything of any size.
esp_err_t Web::refuse(httpd_req_t* request, int status, const char* code, const char* say, bool close) {
  reply_.clear(headRoom);
  JsonOut out(reply_);
  out.plain = strncmp(request->uri, "/api/v2/", 8) == 0 && Api::speaks(request->uri + 8);
  apiError(out, status, code, say);
  const esp_err_t sent = send(request, status, close ? "Connection: close\r\n" : "", out);
  return close ? ESP_FAIL : sent;
}

// Only this board's own names. Without this, a web page anywhere could reach Clover through a name
// that it points at this address.
bool Web::ours(httpd_req_t* request, bool hotspot, char* host, size_t room) {
  if (!header(request, "Host", host, room)) return false;
  const char* own = fittings_.values().hostname;
  char name[80];
  snprintf(name, sizeof name, "%s.local", own);
  if (strcasecmp(host, name) == 0 || strcasecmp(host, own) == 0) return true;
  // mDNS adds a number, as in clover-2.local, when another device already has the name.
  const size_t size = strlen(own);
  if (strncasecmp(host, own, size) == 0 && host[size] == '-') {
    const size_t digits = strspn(host + size + 1, "0123456789");
    if (digits && strcasecmp(host + size + 1 + digits, ".local") == 0) return true;
  }
  if (hotspot) return hotspotHost(host);
  std::lock_guard<std::mutex> hold(addressLock_);
  return address_[0] && strcmp(host, address_) == 0;
}

// Whose request this is. With a key it's about that one alone, even if it's wrong, and never about the page that a
// cookie belongs to. `cookie` keeps the token only when the cookie is what let it in.
Who Web::caller(httpd_req_t* request, uint32_t now, Access::Token& cookie, bool& bearer) {
  const TimeKeeper time = state_.board().time;
  const uint32_t utc = time.known() ? time.utc(now) : 0;
  char key[80];
  bearer = shownKey(request, key);
  if (bearer) return access_.who(key, now, utc);
  size_t size = sizeof cookie;
  Who who;
  if (httpd_req_get_cookie_val(request, "clover", cookie, &size) == ESP_OK) who = access_.who(cookie, now, utc);
  if (who.role == Role::None) cookie[0] = '\0';
  return who;
}

bool Web::meant(httpd_req_t* request) {
  char host[80];
  if (ours(request, overHotspot(httpd_req_to_sockfd(request)), host, sizeof host)) {
    httpd_resp_set_hdr(request, "Cross-Origin-Resource-Policy", "same-origin");
    return true;
  }
  refuse(request, 421, "wrong_name", wrongName, true);
  return false;
}

esp_err_t Web::answer(httpd_req_t* request) {
  char host[80];
  const bool post = request->method == HTTP_POST;
  const bool hotspot = overHotspot(httpd_req_to_sockfd(request));
  const bool reads = request->method == HTTP_GET || request->method == HTTP_HEAD;
  if (!ours(request, hotspot, host, sizeof host)) {
    // Every name leads here on the hotspot, so this is a phone's sign-in check or somebody's browser.
    if (hotspot && reads && !request->content_len) return toSetup(request);
    return refuse(request, 421, "wrong_name", wrongName, true);
  }
  char path[128];
  const char* question = strchr(request->uri, '?');
  const char* query = question ? question + 1 : "";
  const size_t length = question ? size_t(question - request->uri) : strlen(request->uri);
  if ((request->method != HTTP_GET && !post) || length >= sizeof path) {
    return refuse(request, 404, "not_found", "Not found.", true);
  }
  // The server would read a body that nothing here asked for, however long, and answer nobody meanwhile.
  if (!post && request->content_len) return refuse(request, 400, "bad_request", "GET requests can't have a body.", true);
  memcpy(path, request->uri, length);
  path[length] = '\0';
  if (strncmp(path, "/api/v2/", 8) != 0) {
    if (post) return refuse(request, 404, "not_found", "Not found.", true);
    // The hotspot's address is for setting up. Clover's name still opens the app.
    if (hotspot && hotspotHost(host) && !fileAt(path[1] ? path : "")) return toSetup(request);
    return file(request, path);
  }

  ApiRequest call;
  Access::Token token = "";
  call.post = post;
  call.path = path + 8;
  call.query = query;
  call.hotspot = hotspot;
  call.now = millis();
  call.who = caller(request, call.now, token, call.bearer);

  if (post) {
    // Another site's page can't set these, or can't without asking first, and Clover never agrees. That goes for a key's
    // header too, and a browser doesn't add one on its own. So a key needs none of them.
    char origin[96], wanted[96], sent[4] = "", type[48] = "";
    snprintf(wanted, sizeof wanted, "http://%s", host);
    if (!call.bearer && (!header(request, "Origin", origin, sizeof origin) || strcasecmp(origin, wanted) != 0 ||
                         !header(request, "X-Clover", sent, sizeof sent) || strcmp(sent, "1") != 0)) {
      if (Api::speaks(call.path)) return refuse(request, 401, "not_joined", Api::noKeySay, true);
      return refuse(request, 403, "wrong_page", "This request must come from Clover's own page.", true);
    }
    if (!call.bearer && (!header(request, "Content-Type", type, sizeof type) || !isJson(type))) {
      return refuse(request, 400, "bad_request", "The request must be JSON.", true);
    }
  }
  reply_.clear(headRoom);
  JsonOut out(reply_);
  // Nothing is read from a phone that hasn't joined, except its try at joining.
  const int allowed = api_.allow(call, out);
  if (allowed != 200) {
    const esp_err_t result = send(request, allowed, post ? "Connection: close\r\n" : "", out);
    return post ? ESP_FAIL : result;
  }
  if (!post && strcmp(call.path, "live") == 0) return live(request, query, call.who);
  if (post) {
    const bool batch = strcmp(call.path, "changes") == 0 || strcmp(call.path, "restore") == 0;
    const size_t most = batch ? changesMax : bodyMax;
    if (request->content_len > most) return refuse(request, 413, "too_large", "The request is too large.", true);
    size_t got = 0;
    int stalls = 0;
    while (got < request->content_len) {
      const int n = httpd_req_recv(request, body_ + got, request->content_len - got);
      if (n == HTTPD_SOCK_ERR_TIMEOUT && ++stalls < 2) continue;
      if (n <= 0) return refuse(request, 408, "too_slow", "The request timed out.", true);
      got += size_t(n);
    }
    call.body = Json::parse(body_, got);
    if (!call.body.isObject()) {
      const char* say = Api::speaks(call.path) ? Api::notJsonSay : "Invalid JSON.";
      return refuse(request, 400, "bad_request", say, false);
    }
  }

  Access::Token joined = "";
  const int status = api_.answer(call, out, joined);
  // A browser forgets a cookie in time, so each start of the app renews it.
  const char* cookie = joined[0] ? joined : strcmp(call.path, "hello") == 0 ? token : "";
  char headers[160] = "";
  if (cookie[0]) {
    snprintf(headers, sizeof headers, "Set-Cookie: clover=%s; Path=/; Max-Age=34560000; HttpOnly; SameSite=Strict\r\n",
             cookie);
  }
  return send(request, status, headers, out);
}

// The connection closes, since a phone checks many addresses at once and Clover has few sockets.
esp_err_t Web::toSetup(httpd_req_t* request) {
  char head[headRoom], own[16];
  hotspotAddressText(own);
  const int n = snprintf(head, sizeof head,
                         "HTTP/1.1 %s\r\nLocation: http://%s/setup\r\nCache-Control: no-store\r\n"
                         "Content-Type: text/plain\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
                         statusText(302), own);
  sendAll(request, head, size_t(n));
  return ESP_FAIL;
}

// A phone keeps the app's page and its script. If it has lost the script, and Clover was updated since, it asks for
// one that isn't here any longer. Then it gets this instead, which fetches the page of now.
esp_err_t Web::newPage(httpd_req_t* request) {
  static constexpr char script[] = "fetch('/',{cache:'reload'}).then(()=>location.reload())";
  char head[headRoom];
  const int n = snprintf(head, sizeof head,
                         "HTTP/1.1 200 OK\r\nContent-Type: text/javascript\r\nCache-Control: no-store\r\n"
                         CLOVER_GUARDS "Content-Length: %u\r\n\r\n",
                         unsigned(sizeof script - 1));
  return sendAll(request, head, size_t(n)) && sendAll(request, script, sizeof script - 1) ? ESP_OK : ESP_FAIL;
}

esp_err_t Web::file(httpd_req_t* request, const char* path) {
  const BundleFile* found = fileAt(path);
  if (!found && strncmp(path, "/a/app-", 7) == 0) return newPage(request);
  if (!found) return refuse(request, 404, "not_found", "Not found.", false);
  char seen[48];
  const bool same = header(request, "If-None-Match", seen, sizeof seen) && strcmp(seen, found->etag) == 0;
  char head[headRoom];
  const int n = snprintf(
      head, sizeof head,
      "HTTP/1.1 %s\r\nContent-Type: %s\r\nContent-Encoding: gzip\r\nETag: %s\r\nCache-Control: %s\r\n"
      CLOVER_GUARDS "Referrer-Policy: no-referrer\r\n"
      "Content-Security-Policy: default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; "
      "form-action 'self'%s%s\r\n"
      "Content-Length: %u\r\n\r\n",
      statusText(same ? 304 : 200), found->type, found->etag, found->fixed ? "max-age=31536000" : "no-cache",
      found->script ? "; script-src 'self' " : "", found->script ? found->script : "", unsigned(same ? 0 : found->size));
  if (n < 0 || size_t(n) >= sizeof head || !sendAll(request, head, size_t(n))) return ESP_FAIL;
  if (same) return ESP_OK;
  return sendAll(request, reinterpret_cast<const char*>(found->data), found->size) ? ESP_OK : ESP_FAIL;
}

esp_err_t Web::live(httpd_req_t* request, const char* query, const Who& who) {
  char tab[17] = "";
  if (!queryText(query, "tab", tab, sizeof tab)) tab[0] = '\0';
  Stream* free = nullptr;
  httpd_req_t* old = nullptr;
  int oldFd = -1;
  {
    std::lock_guard<std::mutex> hold(streamsLock_);
    uint8_t listening = 0;
    for (Stream& stream : streams_) {
      if (stream.request && tab[0] && stream.phone == who.phone && strcmp(stream.tab, tab) == 0) {
        // The page reloaded, so its old stream ends: right now, or after one that's being closed already.
        stream.finished = true;
        if (!closing_.exchange(true)) {
          old = stream.request;
          oldFd = stream.fd;
          stream = Stream();
        }
      }
      if (!stream.request) free = &stream;
      else if (!stream.finished) ++listening;
    }
    if (listening >= maxStreams) free = nullptr;
  }
  if (old) {
    close(old, oldFd);
    if (httpd_queue_work(server_, onClose, this) != ESP_OK) closing_ = false;
  }
  if (!free) return refuse(request, 503, "live_full", "Too many live connections. Check every few seconds instead.", false);
  static const char head[] =
      "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-store\r\n"
      CLOVER_GUARDS "\r\nretry: 2000\n\n";
  if (!sendAll(request, head, sizeof head - 1)) return ESP_FAIL;
  httpd_req_t* copy = nullptr;
  if (httpd_req_async_handler_begin(request, &copy) != ESP_OK) return ESP_FAIL;
  std::lock_guard<std::mutex> hold(streamsLock_);
  *free = Stream();
  free->request = copy;
  free->fd = httpd_req_to_sockfd(copy);
  strcpy(free->tab, tab);
  free->phone = who.phone;
  free->parent = who.parent();
  free->lights = who.uses(mayLights);
  free->may = who.may;
  free->ends = who.ends;
  free->sentAt = free->roomAt = millis();
  return ESP_OK;
}

bool Web::say(Stream& stream, const char* text, uint32_t now) {
  const size_t size = strlen(text);
  stream.sentAt = now;
  // Whole or not at all: a phone too far behind to take it is dropped, and it reconnects.
  return lwip_send(stream.fd, text, size, MSG_DONTWAIT) == ssize_t(size);
}

// Only that something changed. The page then asks for it.
void Web::tell(Stream& stream, const Hints& is, uint32_t now) {
  char text[96];
  if (stream.fresh || stream.told.seq != is.seq) {
    snprintf(text, sizeof text, "id: %lu\nevent: change\ndata: {\"seq\":%lu}\n\n", (unsigned long)is.seq,
             (unsigned long)is.seq);
    stream.finished = !say(stream, text, now);
  }
  if (!stream.finished && !stream.fresh && stream.told.store != is.store) {
    stream.finished = !say(stream, "event: store\ndata: {}\n\n", now);
  }
  if (!stream.finished && !stream.fresh && stream.lights && stream.told.lights != is.lights) {
    stream.finished = !say(stream, "event: lights\ndata: {}\n\n", now);
  }
  // The rest is about what only a parent can ask for, except the room.
  const bool more = stream.parent && !stream.fresh;
  if (!stream.finished && more && stream.told.settings != is.settings) {
    stream.finished = !say(stream, "event: settings\ndata: {}\n\n", now);
  }
  if (!stream.finished && more && stream.told.parts != is.parts) {
    stream.finished = !say(stream, "event: health\ndata: {}\n\n", now);
  }
  if (!stream.finished && more && stream.told.access != is.access) {
    stream.finished = !say(stream, "event: access\ndata: {}\n\n", now);
  }
  // At once if the clock was put right, so that a feed that's running shows its true length.
  const bool jumped = !stream.fresh && abs(is.clock - stream.told.clock) > 2;
  if (!stream.finished && (jumped || now - stream.roomAt >= roomEveryMs)) {
    stream.roomAt = now;
    stream.finished = !say(stream, "event: room\ndata: {}\n\n", now);
  }
  stream.told = is;
  stream.fresh = false;
}

// A helper's phone hears of its own access and of nobody else's. What it may do can change while its page is open.
void Web::tellOwn(Stream& stream, const Hints& is, uint32_t now, uint32_t utc) {
  Access::Phone its;
  if (stream.parent || stream.told.access == is.access || !access_.find(stream.phone, utc, its)) return;
  if (its.grant.may == stream.may && its.grant.ends == stream.ends) return;
  stream.may = its.grant.may;
  stream.ends = its.grant.ends;
  stream.lights = its.grant.may & mayLights;
  stream.finished = !say(stream, "event: access\ndata: {}\n\n", now);
}

void Web::tick(uint32_t now, const char* address) {
  if (strcmp(address_, address) != 0) {
    std::lock_guard<std::mutex> hold(addressLock_);
    snprintf(address_, sizeof address_, "%s", address);
  }
  if (now - partsAt_ >= peekEveryMs || !parts_) {
    partsAt_ = now;
    parts_ = partStates(state_.snapshot());
  }
  const TimeKeeper time = state_.board().time;
  const uint32_t utc = time.known() ? time.utc(now) : 0;
  const Hints is = {log_.seq(), log_.state(), settings_.version(), parts_, access_.version(), scenes_.version(),
                    utc ? int32_t(utc - now / 1000) : 0};
  bool wantClose = false;
  std::lock_guard<std::mutex> hold(streamsLock_);
  for (Stream& stream : streams_) {
    if (!stream.request) continue;
    // A phone that was removed, or whose time is up, hears nothing more.
    if (!stream.finished && !access_.stillIn(stream.phone, utc)) stream.finished = true;
    if (!stream.finished) tellOwn(stream, is, now, utc);
    if (!stream.finished) tell(stream, is, now);
    if (!stream.finished && now - stream.sentAt >= pingEveryMs) stream.finished = !say(stream, ": ping\n\n", now);
    if (!stream.finished && now - stream.peekedAt >= peekEveryMs) {
      stream.peekedAt = now;
      char byte;
      if (lwip_recv(stream.fd, &byte, 1, MSG_PEEK | MSG_DONTWAIT) == 0) stream.finished = true;  // The phone left.
    }
    wantClose |= stream.finished;
  }
  // One stream at a time. The server has six control slots, closing one takes up to three, and it would wait for a
  // seventh for ever.
  if (wantClose && !closing_.exchange(true)) {
    if (httpd_queue_work(server_, onClose, this) != ESP_OK) closing_ = false;
  }
  if (now - countedAt_ < countEveryMs) return;
  countedAt_ = now;
  int open[maxSockets];
  size_t count = maxSockets;
  if (httpd_get_client_list(server_, &count, open) != ESP_OK || count < maxSockets) return;
  if (!closing_.exchange(true) && httpd_queue_work(server_, onFull, this) != ESP_OK) closing_ = false;
}

bool Web::isStream(int fd) const {
  std::lock_guard<std::mutex> hold(streamsLock_);
  for (const Stream& stream : streams_) {
    if (stream.request && stream.fd == fd) return true;
  }
  return false;
}

// On the server's task only: every place is taken, and the next phone waits. Phones keep connections open for later.
void Web::onFull(void* self) {
  Web& web = *static_cast<Web*>(self);
  int open[maxSockets];
  size_t count = maxSockets, quiet = 0;
  if (httpd_get_client_list(web.server_, &count, open) == ESP_OK) {
    for (size_t i = 0; i < count; ++i) {
      char byte;
      const bool waits = lwip_recv(open[i], &byte, 1, MSG_PEEK | MSG_DONTWAIT) >= 0;  // A request, or its end
      if (!waits && !web.isStream(open[i])) open[quiet++] = open[i];
    }
    const int fd = web.idle_.longest(open, quiet, millis());
    if (fd >= 0) lwip_shutdown(fd, SHUT_RDWR);  // The server sees that and closes it.
  }
  web.closing_ = false;
}

// On the server's task only. Takes two control slots. The close is queued first: once the request is
// complete, the server may give this socket's place to a new phone, which would be closed instead.
void Web::close(httpd_req_t* request, int fd) {
  // If it can't be queued, the server sees that this socket has ended and closes it itself.
  if (httpd_sess_trigger_close(server_, fd) != ESP_OK) lwip_shutdown(fd, SHUT_RDWR);
  httpd_req_async_handler_complete(request);
}

void Web::onClose(void* self) {
  Web& web = *static_cast<Web*>(self);
  httpd_req_t* request = nullptr;
  int fd = -1;
  bool more = false;
  {
    std::lock_guard<std::mutex> hold(web.streamsLock_);
    for (Stream& stream : web.streams_) {
      if (!stream.request || !stream.finished) continue;
      more = request != nullptr;
      if (more) break;
      request = stream.request;
      fd = stream.fd;
      stream = Stream();
    }
  }
  if (request) web.close(request, fd);
  // The next one after that, with four control slots in use at most.
  if (!more || httpd_queue_work(web.server_, onClose, self) != ESP_OK) web.closing_ = false;
}

uint8_t Web::streams() const {
  std::lock_guard<std::mutex> hold(streamsLock_);
  uint8_t n = 0;
  for (const Stream& stream : streams_) n += stream.request && !stream.finished;
  return n;
}

}  // namespace clover
