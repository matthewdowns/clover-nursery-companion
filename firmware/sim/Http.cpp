// The simulated board's HTTP server: ESP-IDF's calls over this computer's sockets, so a browser can
// use the real firmware. As on the board, one request is handled at a time, in the same order of
// work: queued calls, then every phone that sent something, then one new phone.
#include <esp_http_server.h>
#include <errno.h>
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cstring>
#include <deque>
#include <functional>
#include <map>
#include <string>
#include <vector>
#include "Sim.h"

ssize_t lwip_recv(int fd, void* out, size_t size, int flags);  // As in lwip/sockets.h, below
#ifdef _WIN32
#ifndef NOMINMAX  // MinGW's C++ library may define it already.
#define NOMINMAX
#endif
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <ws2tcpip.h>
typedef SOCKET Socket;
typedef int SocketSize;
#define pollSockets WSAPoll
static int lastError() { return WSAGetLastError(); }
constexpr int wouldWait = WSAEWOULDBLOCK;
#else
#include <arpa/inet.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <netinet/tcp.h>
#include <poll.h>
#include <sys/socket.h>
#include <unistd.h>
typedef int Socket;
typedef socklen_t SocketSize;
#define pollSockets poll
#define closesocket close
#define INVALID_SOCKET (-1)
static int lastError() { return errno; }
constexpr int wouldWait = EWOULDBLOCK;
#endif

namespace {

constexpr int controlSlots = 6;  // CONFIG_LWIP_UDP_RECVMBOX_SIZE, which bounds the server's queue
constexpr int lwipPeek = 0x01;  // lwIP's MSG_PEEK

struct Route {
  std::string uri;
  int method;
  esp_err_t (*run)(httpd_req_t*);
  void* context;
};

struct Phone {
  int fd;                        // What the firmware calls it
  Socket socket = INVALID_SOCKET;  // Or none, for a request made inside the simulator
  std::string in;                // Arrived and not read yet
  std::string out;               // What an in-process request got back
  size_t stallAt = SIZE_MAX;     // Bytes of the body before an in-process sender goes quiet
  bool hotspot = false;          // It came in over the setup hotspot.
  bool async = false;
  bool shut = false;             // By the firmware, which is how the server hears that it should drop it
  httpd_recv_func_t recv = nullptr;  // The firmware's own way to read from it
  uint64_t used = 0;
  std::map<std::string, std::string> names;  // Host and Origin values that mean this simulator
};

struct Aux {
  int fd;
  std::vector<std::pair<std::string, std::string>> headers;
  size_t left = 0;  // Of the body
  size_t read = 0;
  std::string status = "200 OK";
  std::string type = "text/html";
  std::string more;  // Other headers
};

httpd_config_t config;
std::vector<Route> routes;
std::map<int, Phone> phones;
std::deque<std::function<void()>> work;
// The board has one port on two networks. Here each network has a port of its own.
struct Listener {
  Socket socket = INVALID_SOCKET;
  int port = 0;
  bool hotspot = false;
};
Listener listeners[2];
int nextFd = 54;  // The first the board gives out
uint64_t uses = 0;
int slotsHeld = 0;
bool serving = false;
std::atomic<bool> busy {false};

long long nowMs() {
  using namespace std::chrono;
  return duration_cast<milliseconds>(steady_clock::now().time_since_epoch()).count();
}

void takeSlot(bool wait) {
  (void)wait;
  if (slotsHeld >= controlSlots) {
    printf("[sim] the HTTP server has no control slot left: on the board it would wait for ever\n");
    fflush(stdout);
    std::_Exit(1);
  }
  ++slotsHeld;
}

bool waitFor(Socket socket, short events, long long ms) {
  pollfd p {};
  p.fd = socket;
  p.events = events;
  return pollSockets(&p, 1, int(std::max(0ll, ms))) > 0;
}

void setNonBlocking(Socket socket) {
#ifdef _WIN32
  u_long on = 1;
  ioctlsocket(socket, FIONBIO, &on);
#else
  fcntl(socket, F_SETFL, fcntl(socket, F_GETFL, 0) | O_NONBLOCK);
#ifdef SO_NOSIGPIPE
  const int on = 1;
  setsockopt(socket, SOL_SOCKET, SO_NOSIGPIPE, &on, sizeof on);
#endif
#endif
}

#ifdef MSG_NOSIGNAL
constexpr int quietly = MSG_NOSIGNAL;
#else
constexpr int quietly = 0;
#endif

// Moves what has arrived into `in`. False once the phone has gone.
bool fill(Phone& phone, long long waitMs) {
  if (phone.socket == INVALID_SOCKET) return true;
  if (!waitFor(phone.socket, POLLIN, waitMs)) return !phone.shut;  // Windows never says that a shut one has ended.
  char bytes[16384];
  const auto got = recv(phone.socket, bytes, sizeof bytes, 0);
  if (got > 0) phone.in.append(bytes, size_t(got));
  return got > 0 || (got < 0 && lastError() == wouldWait);
}

void drop(int fd) {
  const auto found = phones.find(fd);
  if (found == phones.end()) return;
  if (found->second.socket != INVALID_SOCKET) closesocket(found->second.socket);
  phones.erase(found);
}

bool sendWhole(Phone& phone, const char* data, size_t size) {
  if (phone.socket == INVALID_SOCKET) {
    phone.out.append(data, size);
    return true;
  }
  const long long until = nowMs() + config.send_wait_timeout * 1000;
  while (size) {
    const auto sent = send(phone.socket, data, SocketSize(size), quietly);
    if (sent > 0) {
      data += sent;
      size -= size_t(sent);
    } else if (lastError() != wouldWait || !waitFor(phone.socket, POLLOUT, until - nowMs())) {
      return false;
    }
  }
  return true;
}

std::string lower(std::string text) {
  for (char& c : text) c = char(tolower(static_cast<unsigned char>(c)));
  return text;
}

// The next request in `in`, if its headers are all there. Empty method: not yet. "!": unsound.
std::string takeHead(Phone& phone, httpd_req_t& request, Aux& aux) {
  const size_t end = phone.in.find("\r\n\r\n");
  if (end == std::string::npos) return phone.in.size() > config.max_req_hdr_len ? "!" : "";
  if (end > config.max_req_hdr_len) return "!";
  const std::string head = phone.in.substr(0, end + 2);
  phone.in.erase(0, end + 4);
  const size_t first = head.find("\r\n");
  const std::string line = head.substr(0, first);
  const size_t a = line.find(' '), b = line.rfind(' ');
  if (a == std::string::npos || b <= a) return "!";
  std::string target = line.substr(a + 1, b - a - 1);
  // A browser that uses this port as its proxy asks for http://clover.local/path. That gives it the
  // board's real origin, which isn't a secure context, without any name set up on this computer.
  if (target.rfind("http://", 0) == 0) {
    const size_t slash = target.find('/', 7);
    target = slash == std::string::npos ? "/" : target.substr(slash);
  }
  if (target.size() > CONFIG_HTTPD_MAX_URI_LEN) return "!";
  memcpy(request.uri, target.c_str(), target.size() + 1);
  for (size_t at = first + 2; at < head.size();) {
    const size_t stop = head.find("\r\n", at);
    const std::string field = head.substr(at, stop - at);
    at = stop + 2;
    const size_t colon = field.find(':');
    if (colon == std::string::npos) return "!";
    size_t from = colon + 1;
    while (from < field.size() && field[from] == ' ') ++from;
    std::string value = field.substr(from);
    const std::string name = lower(field.substr(0, colon));
    if (name == "content-length") request.content_len = strtoul(value.c_str(), nullptr, 10);
    if (name == "host" || name == "origin") {
      const auto known = phone.names.find(lower(value));
      if (known != phone.names.end()) value = known->second;
    }
    aux.headers.emplace_back(name, value);
  }
  aux.left = request.content_len;
  return line.substr(0, a);
}

int methodOf(const std::string& name) {
  if (name == "GET") return HTTP_GET;
  if (name == "POST") return HTTP_POST;
  if (name == "PUT") return HTTP_PUT;
  if (name == "DELETE") return HTTP_DELETE;
  if (name == "HEAD") return HTTP_HEAD;
  if (name == "OPTIONS") return HTTP_OPTIONS;
  return -1;
}

const Route* routeFor(const char* uri, int method) {
  const size_t length = strcspn(uri, "?");
  for (const Route& route : routes) {
    if (route.method != method && route.method != HTTP_ANY) continue;
    if (config.uri_match_fn ? config.uri_match_fn(route.uri.c_str(), uri, length)
                            : route.uri == std::string(uri, length)) {
      return &route;
    }
  }
  return nullptr;
}

// Handles one request from this phone, if a whole head has arrived. False once it should close.
bool handleOne(int fd) {
  Phone& phone = phones.at(fd);
  httpd_req_t request {};
  Aux aux;
  aux.fd = fd;
  request.handle = &serving;
  request.aux = &aux;
  const std::string method = takeHead(phone, request, aux);
  if (method.empty()) return true;
  if (method == "!") return false;
  request.method = methodOf(method);
  const Route* route = routeFor(request.uri, request.method);
  if (!route) {
    const char none[] = "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
    sendWhole(phone, none, sizeof none - 1);
    return false;
  }
  request.user_ctx = route->context;
  if (route->run(&request) != ESP_OK) return false;
  // As httpd_req_delete does: the rest of an unread body is read and thrown away.
  char rest[4096];
  while (aux.left && !phones.at(fd).async) {
    if (httpd_req_recv(&request, rest, sizeof rest) <= 0) return false;
  }
  return true;
}

void acceptOne(const Listener& at) {
  size_t open = 0;
  for (const auto& entry : phones) open += entry.second.socket != INVALID_SOCKET;
  if (open >= config.max_open_sockets && !config.lru_purge_enable) return;  // It waits outside until there's a place.
  sockaddr_storage from {};
  SocketSize size = sizeof from;
  const Socket socket = accept(at.socket, reinterpret_cast<sockaddr*>(&from), &size);
  if (socket == INVALID_SOCKET) return;
  if (at.hotspot && !sim::hotspotOn()) {
    closesocket(socket);
    return;
  }
  if (open >= config.max_open_sockets) {
    int oldest = -1;
    for (const auto& entry : phones) {
      if (entry.second.async || entry.second.socket == INVALID_SOCKET) continue;
      if (oldest < 0 || entry.second.used < phones[oldest].used) oldest = entry.first;
    }
    if (oldest < 0) {
      printf("[sim] streams hold every socket: on the board the server would spin for ever\n");
      fflush(stdout);
      std::_Exit(1);
    }
    drop(oldest);
  }
  setNonBlocking(socket);
  Phone phone;
  phone.fd = nextFd++;
  phone.socket = socket;
  phone.used = ++uses;
  phone.hotspot = at.hotspot;
  const std::string board = at.hotspot ? sim::hotspotHost() : "clover.local";
  // This computer's address and names stand for the board's, so the firmware's checks see its own.
  sockaddr_in here {};
  SocketSize hereSize = sizeof here;
  getsockname(socket, reinterpret_cast<sockaddr*>(&here), &hereSize);
  char address[64] = "", name[256] = "";
  inet_ntop(AF_INET, &here.sin_addr, address, sizeof address);
  gethostname(name, sizeof name - 1);
  for (const std::string& own : {std::string(address), std::string("localhost"), std::string("127.0.0.1"), std::string(name)}) {
    const std::string name = lower(own) + ":" + std::to_string(at.port);
    phone.names[name] = board;
    phone.names["http://" + name] = "http://" + board;
  }
  phones[phone.fd] = phone;
  phones[phone.fd].recv = [](httpd_handle_t, int fd, char* out, size_t size, int flags) {
    const ssize_t got = lwip_recv(fd, out, size, flags);
    return got >= 0 ? int(got) : errno == EAGAIN ? HTTPD_SOCK_ERR_TIMEOUT : HTTPD_SOCK_ERR_FAIL;
  };
  if (config.open_fn && config.open_fn(&serving, phone.fd) != ESP_OK) drop(phone.fd);
}

void serveOnce() {
  if (!work.empty()) {
    const auto next = work.front();
    work.pop_front();
    next();
    --slotsHeld;  // Held until the call returns, as on the board
  }
  std::vector<int> cutOff;
  for (const auto& entry : phones) {
    if (entry.second.hotspot && entry.second.socket != INVALID_SOCKET && !sim::hotspotOn()) cutOff.push_back(entry.first);
  }
  for (int fd : cutOff) {
    if (!phones.at(fd).async) drop(fd);
  }
  std::vector<pollfd> polled;
  std::vector<int> fds;
  for (const Listener& at : listeners) {
    if (at.socket == INVALID_SOCKET) continue;
    pollfd p {};
    p.fd = at.socket;
    p.events = POLLIN;
    polled.push_back(p);
    fds.push_back(-1 - int(&at - listeners));
  }
  if (polled.empty()) return;
  for (const auto& entry : phones) {
    if (entry.second.async || entry.second.socket == INVALID_SOCKET) continue;
    pollfd p {};
    p.fd = entry.second.socket;
    p.events = POLLIN;
    polled.push_back(p);
    fds.push_back(entry.first);
  }
#ifdef _WIN32
  const int ready = WSAPoll(polled.data(), ULONG(polled.size()), 0);
#else
  const int ready = poll(polled.data(), nfds_t(polled.size()), 0);
#endif
  for (size_t i = 0; i < fds.size(); ++i) {
    if (!phones.count(fds[i])) continue;
    Phone& phone = phones.at(fds[i]);
    const bool arrived = phone.shut || (ready > 0 && polled[i].revents);
    if (!arrived && phone.in.empty()) continue;
    phone.used = ++uses;
    if ((arrived && !fill(phone, 0)) || !handleOne(fds[i])) drop(fds[i]);
  }
  for (size_t i = 0; ready > 0 && i < fds.size() && fds[i] < 0; ++i) {
    if (polled[i].revents & POLLIN) acceptOne(listeners[-1 - fds[i]]);
  }
}

Aux& auxOf(httpd_req_t* r) { return *static_cast<Aux*>(r->aux); }

}  // namespace

esp_err_t httpd_start(httpd_handle_t* handle, const httpd_config_t* wanted) {
  config = *wanted;
  serving = true;
  *handle = &serving;
  return ESP_OK;
}

esp_err_t httpd_register_uri_handler(httpd_handle_t, const httpd_uri_t* uri) {
  routes.push_back({uri->uri, int(uri->method), uri->handler, uri->user_ctx});
  return ESP_OK;
}

// Only what the firmware uses: an exact path, or one that ends in *.
bool httpd_uri_match_wildcard(const char* pattern, const char* uri, size_t length) {
  const size_t size = strlen(pattern);
  if (size && pattern[size - 1] == '*') return length >= size - 1 && strncmp(pattern, uri, size - 1) == 0;
  return size == length && strncmp(pattern, uri, length) == 0;
}

int httpd_req_recv(httpd_req_t* r, char* buf, size_t len) {
  Aux& aux = auxOf(r);
  Phone& phone = phones.at(aux.fd);
  if (aux.read >= phone.stallAt) return HTTPD_SOCK_ERR_TIMEOUT;  // As ESP-IDF does after recv_wait_timeout
  len = std::min({len, aux.left, phone.stallAt - aux.read});
  if (len == 0) return 0;
  if (phone.in.empty()) {
    if (phone.socket == INVALID_SOCKET) return HTTPD_SOCK_ERR_FAIL;
    char bytes[16384];
    const int got = phone.recv(&serving, phone.fd, bytes, std::min(sizeof bytes, aux.left), 0);
    if (got <= 0) return got ? got : HTTPD_SOCK_ERR_FAIL;
    phone.in.append(bytes, size_t(got));
  }
  len = std::min(len, phone.in.size());
  memcpy(buf, phone.in.data(), len);
  phone.in.erase(0, len);
  aux.left -= len;
  aux.read += len;
  return int(len);
}

esp_err_t httpd_req_get_hdr_value_str(httpd_req_t* r, const char* field, char* val, size_t size) {
  const std::string wanted = lower(field);
  for (const auto& header : auxOf(r).headers) {
    if (header.first != wanted) continue;
    const size_t length = std::min(header.second.size(), size - 1);
    memcpy(val, header.second.c_str(), length);
    val[length] = '\0';
    return length == header.second.size() ? ESP_OK : ESP_ERR_HTTPD_RESULT_TRUNC;
  }
  return ESP_ERR_NOT_FOUND;
}

esp_err_t httpd_req_get_cookie_val(httpd_req_t* r, const char* name, char* val, size_t* size) {
  const std::string wanted = std::string(name) + "=";
  for (const auto& header : auxOf(r).headers) {
    if (header.first != "cookie") continue;
    for (size_t at = 0; at < header.second.size();) {
      size_t end = header.second.find("; ", at);
      if (end == std::string::npos) end = header.second.size();
      const std::string pair = header.second.substr(at, end - at);
      at = end + 2;
      if (pair.rfind(wanted, 0) != 0) continue;
      const std::string value = pair.substr(wanted.size());
      if (value.size() + 1 > *size) return ESP_FAIL;
      memcpy(val, value.c_str(), value.size() + 1);
      return ESP_OK;
    }
  }
  return ESP_FAIL;
}

int httpd_req_to_sockfd(httpd_req_t* r) { return auxOf(r).fd; }

int httpd_send(httpd_req_t* r, const char* buf, size_t len) {
  return sendWhole(phones.at(auxOf(r).fd), buf, len) ? int(len) : HTTPD_SOCK_ERR_FAIL;
}

esp_err_t httpd_resp_set_status(httpd_req_t* r, const char* status) {
  auxOf(r).status = status;
  return ESP_OK;
}

esp_err_t httpd_resp_set_type(httpd_req_t* r, const char* type) {
  auxOf(r).type = type;
  return ESP_OK;
}

esp_err_t httpd_resp_set_hdr(httpd_req_t* r, const char* field, const char* value) {
  auxOf(r).more += std::string(field) + ": " + value + "\r\n";
  return ESP_OK;
}

esp_err_t httpd_resp_send(httpd_req_t* r, const char* buf, ssize_t len) {
  const size_t size = len < 0 ? strlen(buf) : size_t(len);
  const std::string whole = "HTTP/1.1 " + auxOf(r).status + "\r\nContent-Type: " + auxOf(r).type +
                            "\r\nContent-Length: " + std::to_string(size) + "\r\n" + auxOf(r).more + "\r\n" +
                            std::string(buf, size);
  return httpd_send(r, whole.data(), whole.size()) < 0 ? ESP_FAIL : ESP_OK;
}

esp_err_t httpd_req_async_handler_begin(httpd_req_t* r, httpd_req_t** out) {
  Aux& aux = auxOf(r);
  *out = new httpd_req_t(*r);
  (*out)->aux = new Aux(aux);
  aux.left = 0;
  phones.at(aux.fd).async = true;
  return ESP_OK;
}

esp_err_t httpd_req_async_handler_complete(httpd_req_t* r) {
  takeSlot(true);
  work.push_back([] {});
  const auto phone = phones.find(auxOf(r).fd);
  if (phone != phones.end()) phone->second.async = false;
  delete static_cast<Aux*>(r->aux);
  delete r;
  return ESP_OK;
}

esp_err_t httpd_queue_work(httpd_handle_t, httpd_work_fn_t run, void* arg) {
  if (slotsHeld >= controlSlots) return ESP_FAIL;
  takeSlot(false);
  work.push_back([run, arg] { run(arg); });
  return ESP_OK;
}

esp_err_t httpd_sess_trigger_close(httpd_handle_t, int fd) {
  if (slotsHeld >= controlSlots) return ESP_FAIL;
  takeSlot(false);
  work.push_back([fd] {
    if (phones.count(fd) && !phones.at(fd).async) drop(fd);
  });
  return ESP_OK;
}

esp_err_t httpd_get_client_list(httpd_handle_t, size_t* count, int* fds) {
  const size_t room = *count;
  *count = 0;
  for (const auto& entry : phones) {
    if (entry.second.socket == INVALID_SOCKET) continue;
    if (*count == room) return ESP_FAIL;
    fds[(*count)++] = entry.first;
  }
  return ESP_OK;
}

esp_err_t httpd_sess_set_recv_override(httpd_handle_t, int fd, httpd_recv_func_t recv) {
  phones.at(fd).recv = recv;
  return ESP_OK;
}

void* httpd_get_global_user_ctx(httpd_handle_t) { return config.global_user_ctx; }

// lwIP's own calls. A stream's phone may already be gone, as on the board.
ssize_t lwip_send(int fd, const void* data, size_t size, int) {
  const auto phone = phones.find(fd);
  if (phone == phones.end() || phone->second.socket == INVALID_SOCKET) return -1;
  return ssize_t(send(phone->second.socket, static_cast<const char*>(data), SocketSize(size), quietly));
}

ssize_t lwip_recv(int fd, void* out, size_t size, int flags) {
  const auto phone = phones.find(fd);
  if (phone == phones.end() || phone->second.socket == INVALID_SOCKET) return -1;
  if (!flags) {
    // The server's sockets wait for recv_wait_timeout. The board's own clock runs on meanwhile.
    const long long from = nowMs();
    waitFor(phone->second.socket, POLLIN, config.recv_wait_timeout * 1000);
    sim::world().nowMs += uint32_t(nowMs() - from);
  }
  const auto got = recv(phone->second.socket, static_cast<char*>(out), SocketSize(size), flags & lwipPeek ? MSG_PEEK : 0);
  if (got < 0) errno = lastError() == wouldWait ? EAGAIN : EIO;
  return ssize_t(got);
}

int lwip_shutdown(int fd, int) {
  const auto phone = phones.find(fd);
  if (phone == phones.end() || phone->second.socket == INVALID_SOCKET) return -1;
  phone->second.shut = true;
#ifdef _WIN32
  return shutdown(phone->second.socket, SD_BOTH);
#else
  return shutdown(phone->second.socket, SHUT_RDWR);
#endif
}

int lwip_setsockopt(int fd, int, int, const void*, unsigned) {
  const auto phone = phones.find(fd);
  if (phone == phones.end() || phone->second.socket == INVALID_SOCKET) return -1;
  const int on = 1;
  return setsockopt(phone->second.socket, IPPROTO_TCP, TCP_NODELAY, reinterpret_cast<const char*>(&on), sizeof on);
}

// The two ends of a phone's connection, as the board sees them: IPv4 inside IPv6.
static int oneEnd(int fd, void* out, unsigned* size, bool theirs) {
  const auto phone = phones.find(fd);
  if (phone == phones.end() || *size < 28) return -1;
  uint8_t end[28] = {28, 10};  // lwIP's sockaddr_in6
  end[18] = end[19] = 0xFF;
  auto address = sim::boardAddress(phone->second.hotspot);
  if (theirs) address[3] = 2;
  memcpy(end + 20, address.data(), 4);
  memcpy(out, end, sizeof end);
  *size = sizeof end;
  return 0;
}

int lwipHere(int fd, void* out, unsigned* size) { return oneEnd(fd, out, size, false); }
int lwipThere(int fd, void* out, unsigned* size) { return oneEnd(fd, out, size, true); }

namespace sim {

bool listenOn(int wanted, bool everyone, bool hotspot) {
#ifdef _WIN32
  WSADATA data;
  WSAStartup(MAKEWORD(2, 2), &data);
#endif
  Socket listener = socket(AF_INET, SOCK_STREAM, 0);
  const int on = 1;
#ifndef _WIN32
  setsockopt(listener, SOL_SOCKET, SO_REUSEADDR, &on, sizeof on);
#endif
  (void)on;
  sockaddr_in at {};
  at.sin_family = AF_INET;
  at.sin_addr.s_addr = htonl(everyone ? INADDR_ANY : INADDR_LOOPBACK);
  at.sin_port = htons(uint16_t(wanted));
  if (bind(listener, reinterpret_cast<sockaddr*>(&at), sizeof at) != 0 || listen(listener, 64) != 0) return false;
  setNonBlocking(listener);
  listeners[hotspot ? 1 : 0] = {listener, wanted, hotspot};
  return true;
}

// One turn of the server's task. Called between passes of the firmware's loop, so the two never
// run at once here.
bool httpBusy() { return busy; }

void serveHttp() {
  if (!serving || (listeners[0].socket == INVALID_SOCKET && listeners[1].socket == INVALID_SOCKET && work.empty())) return;
  busy = true;
  serveOnce();
  busy = false;
}

// A request made inside the simulator, through the same parser and the same handlers.
std::string http(const std::string& method, const std::string& uri, const std::map<std::string, std::string>& headers,
                 const std::string& body, std::string& reply, size_t stallAt, std::string* head, bool hotspot) {
  if (!serving) return "no server";
  if (hotspot && !hotspotOn()) return "no hotspot";
  const int fd = nextFd++;
  Phone& phone = phones[fd];
  phone.fd = fd;
  phone.stallAt = stallAt;
  phone.hotspot = hotspot;
  phone.in = method + " " + uri + " HTTP/1.1\r\nContent-Length: " + std::to_string(body.size()) + "\r\n";
  if (!headers.count("Host")) phone.in += "Host: " + (hotspot ? hotspotHost() : "clover.local") + "\r\n";
  for (const auto& header : headers) phone.in += header.first + ": " + header.second + "\r\n";
  phone.in += "\r\n" + body;
  handleOne(fd);
  const std::string whole = phones.at(fd).out;
  phones.erase(fd);
  const size_t line = whole.find("\r\n"), end = whole.find("\r\n\r\n");
  if (line == std::string::npos || end == std::string::npos) return "closed with no reply";
  reply = whole.substr(end + 4);
  if (head) *head = whole.substr(0, end + 2);
  return whole.substr(9, line - 9);
}

}  // namespace sim
