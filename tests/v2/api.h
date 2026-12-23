// What the API's tests share: a Clover on a simulated board, and ways to ask it. Included once by each test.
#pragma once
#include <assert.h>
#include <stdio.h>
#include <string.h>
#include <string>
#include "board.h"
#include "core/FlashGate.h"
#include "handmade.h"
#include "web/Api.h"

using namespace clover;
using std::string;

namespace {

constexpr uint32_t start = handmade::at;
const Who wren = {Role::Parent, 1, 1};
const Who robin = {Role::Parent, 2, 2};

// What the console says
struct Said : Print {
  string text;
  size_t write(uint8_t c) override {
    text += char(c);
    return 1;
  }
};

struct Board {
  Flash files;
  CareLog care {files};
  RoomHistory room {files};
  StateStore state;
  StoreTask task {care, room, files, state};
  Settings settings;
  Fittings fittings;
  Access access;
  lights::Scenes scenes {2};
  WifiBox wifi;
  bool hotspot = false;  // Where requests come from
  Api api {care, room, task, files, state, access, settings, scenes, wifi, fittings};
  Said said;
  Buffer reply;
  string body;
  uint32_t retryAfter = 0;  // In seconds, with the last reply
  Access::Token token = "";
  uint32_t now = 1000;

  explicit Board(bool timed = true) {
    if (timed) setTime(start, TimeQuality::Clock);
    files.begin();
    room.begin(0);
    settings.begin();
    fittings.begin(said);
    access.begin();
    care.begin(board::random);
    // As the sketch does before it lets anyone in
    if (care.state() == CareLog::State::Erasing) access.keepOnly(care.keptPhone());
    task.onStartOver([this](uint32_t phone) { return access.keepOnly(phone); });
    while (care.state() == CareLog::State::Loading) care.loadSome();
    assert(api.begin());
  }
  void setTime(uint32_t utc, TimeQuality quality) {
    BoardReport report;
    report.time.offer(quality, utc, now);
    state.setBoard(report);
  }

  // The hotspot is on, by this hold of the button or by none.
  void hold(uint32_t which) {
    WifiReport report = wifi.report();
    report.hotspot = true;
    report.hold = which;
    wifi.set(report);
  }

  int call(bool post, const char* target, const string& json, const Who& who) {
    const string all = target;
    const size_t mark = all.find('?');
    const string path = all.substr(0, mark), query = mark == string::npos ? "" : all.substr(mark + 1);
    ApiRequest request;
    request.post = post;
    request.path = path.c_str();
    request.query = query.c_str();
    if (!json.empty()) request.body = Json::parse(json.data(), json.size());
    if (!json.empty() && !request.body.present()) return 400;  // As the web server answers
    request.who = who;
    request.bearer = who.role == Role::Key;
    request.hotspot = hotspot;
    request.now = now;
    reply.clear();
    JsonOut out(reply);
    token[0] = '\0';
    const int status = api.answer(request, out, token);
    assert(reply.ok() && out.plain == Api::speaks(path.c_str()));
    assert(out.plain ? reply.size() && soundUtf8(reply.data(), reply.size()) : Json::parse(reply.data(), reply.size()).isObject());
    retryAfter = out.retryAfter;
    assert(retryAfter || status != 429);
    body.assign(reply.data(), reply.size());
    return status;
  }
  // A line from a program at the other end of the USB cable, in the middle of the main loop's turn. Returns the
  // status, with the answer as the last reply.
  int cable(const string& line) {
    std::lock_guard<std::mutex> gate(flashGate());
    Buffer out;
    api.cable(line.c_str(), now, out);
    assert(out.ok() && out.size() && memchr(out.data(), '\n', out.size()) == out.data() + out.size() - 1);
    const string all(out.data(), out.size());
    const Json whole = Json::parse(all.data(), all.size());
    int64_t status = 0;
    assert(whole["api"].isString() && whole["reply"].isObject() && whole["status"].number(status));
    const size_t from = all.find("\"reply\":") + 8;
    body = all.substr(from, all.rfind(",\"status\":") - from);
    return int(status);
  }
  Who known(const char* given) {
    const TimeKeeper time = state.board().time;
    return access.who(given, now, time.known() ? time.utc(now) : 0);
  }
  // A member of the last reply, such as the code in it
  string member(const char* name) const {
    char text[64] = "";
    int64_t number;
    const Json json = Json::parse(body.data(), body.size())[name];
    if (json.number(number)) return std::to_string(number);
    json.text(text, sizeof text);
    return text;
  }
  int get(const char* target, const Who& who = wren) { return call(false, target, "", who); }
  int post(const char* target, const string& json, const Who& who = wren) { return call(true, target, json, who); }
  bool says(const char* text) const { return body.find(text) != string::npos; }

  // The words the changes were answered with, such as "saved refused:ml".
  string save(const string& changes, const Who& who = wren) {
    const int status = post("changes", "{\"changes\":[" + changes + "]}", who);
    return status == 200 ? words() : std::to_string(status);
  }
  string words() const {
    string words;
    const Json whole = Json::parse(body.data(), body.size());
    for (Json one = whole["results"].first(); one.present(); one = one.next()) {
      char word[24] = "";
      if (!words.empty()) words += ' ';
      assert(one["result"].text(word, sizeof word));
      words += word;
      if (one["field"].text(word, sizeof word)) words += string(":") + word;
    }
    return words;
  }
};

inline string create(const char* id, const char* rest) {
  return string(R"({"op":"create","entry":{"id":")") + id + R"(","at":1798000000,)" + rest + "}}";
}
inline string edit(const char* id, int base, const char* set) {
  return string(R"({"op":"edit","id":")") + id + R"(","base":)" + std::to_string(base) + R"(,"set":)" + set + "}";
}
inline string only(const char* op, const char* id) { return string(R"({"op":")") + op + R"(","id":")" + id + "\"}"; }

constexpr const char* a = "00000000000a0001";
constexpr const char* b = "00000000000a0002";
constexpr const char* c = "00000000000a0003";

}  // namespace
