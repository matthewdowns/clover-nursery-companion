#include "Api.h"
#include <Arduino.h>
#include <esp_heap_caps.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <algorithm>
#include <new>
#include "../Version.h"
#include "../time/TimeZone.h"
#include "../update/Sha256.h"

namespace clover {

namespace {

constexpr const char* resultWord[] = {"saved", "same", "conflict", "running", "refused", "unknown", "full", "skipped", "kept"};
constexpr const char* lastName[] = {"feed", "diaper", "sleep", "pump"};
constexpr const char* partName[sensorPartCount] = {"pod", "voc", "light", "clock"};

int notFound(JsonOut& out) { return apiError(out, 404, "not_found", "Not found."); }
int badRequest(JsonOut& out, const char* say) { return apiError(out, 400, "bad_request", say); }

// How long ago that was, in ms. The main loop may have noted it a moment after the request came.
uint32_t since(uint32_t at, uint32_t now) { return at - now < 60000 ? 0 : now - at; }

const char* qualityWord(Quality quality) {
  switch (quality) {
    case Quality::Good: return "good";
    case Quality::Reduced: return "reduced";
    case Quality::Warming: return "warming";
    case Quality::Missing: break;
  }
  return "missing";
}

const char* roleWord(Role role) {
  switch (role) {
    case Role::Parent: return "parent";
    case Role::Helper: return "helper";
    case Role::Key: return "key";
    case Role::None: break;
  }
  return "none";
}

constexpr uint32_t ownSeconds = 86400;  // For how long a helper may change what they logged
constexpr uint32_t careKinds = (2u << kinds::lastCare) - 2;

bool isFeedOrSleep(uint8_t kind) { return kinds::groupOf(kind) == kinds::feeds || kinds::groupOf(kind) == kinds::sleeps; }

// What a parent can tick, besides the kinds of entry
struct Right {
  const char* name;
  uint32_t bit;
};
constexpr Right rights[] = {{"room", mayRoom}, {"care", mayCare}, {"lights", mayLights}};

uint32_t rightNamed(const char* name) {
  for (const Right& right : rights) {
    if (strcmp(right.name, name) == 0) return right.bit;
  }
  for (const KindSpec& kind : kinds::all) {
    if (kind.number <= kinds::lastCare && strcmp(kind.name, name) == 0) return 1u << kind.number;
  }
  return 0;
}

void writeMay(JsonOut& out, uint32_t may) {
  out.key("may").open('[');
  for (const Right& right : rights) {
    if (may & right.bit) out.text(right.name);
  }
  for (const KindSpec& kind : kinds::all) {
    if (kind.number <= kinds::lastCare && (may >> kind.number & 1)) out.text(kind.name);
  }
  out.close(']');
}

void writeEnds(JsonOut& out, uint32_t ends) {
  out.key("ends");
  if (ends) out.number(ends);
  else out.null();
}

bool readName(const Json& json, Access::Name& out) {
  if (!json.text(out, sizeof out) || !out[0]) return false;
  for (const char* p = out; *p; ++p) {
    if (uint8_t(*p) < ' ' || *p == 127) return false;
  }
  return true;
}

int starting(JsonOut& out) { return apiError(out, 503, "starting", "Clover is starting up. Try again in a few seconds."); }

int erasing(JsonOut& out) { return apiError(out, 503, "erasing", "Clover is being reset. Try again in a few minutes."); }

int notSaved(JsonOut& out) { return apiError(out, 507, "not_saved", "Not saved. Try again."); }

constexpr const char* unknownKey = "This key isn't valid. Create a new one in Clover, under Settings, 'Siri, stickers, smart home'.";
constexpr const char* nothingToLog = "This key can't log entries. Change this in Clover, under Settings, 'Siri, stickers, smart home'.";

constexpr const char* byHold = "Hold Clover's button for 10 seconds, until both flowers turn blue. Then try again.";

int holdButton(JsonOut& out) { return apiError(out, 403, "hold_button", byHold); }

const char* trialWord(Trial trial) {
  switch (trial) {
    case Trial::Running: return "joining";
    case Trial::Joined: return "joined";
    case Trial::WrongPassword: return "wrong_password";
    case Trial::NotFound: return "not_found";
    case Trial::NoAddress: return "no_address";
    case Trial::NotSaved: return "not_saved";
    case Trial::Refused:
    case Trial::None: break;
  }
  return "refused";
}

// A name to show, and its bytes too if they aren't all in it
void writeSsid(JsonOut& out, const char* ssid) {
  ShownName name;
  const bool same = showName(ssid, name);
  out.key("ssid").text(name);
  if (!same) out.key("bytes").base64(reinterpret_cast<const uint8_t*>(ssid), strlen(ssid));
}

int hexOf(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return -1;
}

const char* queryAt(const char* query, const char* name) {
  const size_t size = strlen(name);
  for (const char* p = query; p && *p; p = strchr(p, '&') ? strchr(p, '&') + 1 : nullptr) {
    if (strncmp(p, name, size) == 0 && p[size] == '=') return p + size + 1;
  }
  return nullptr;
}

uint8_t lower(uint8_t c) { return c >= 'A' && c <= 'Z' ? uint8_t(c + 32) : c; }

// Letters A to Z match in either case. Others must be the same.
bool contains(const Field& text, const char* wanted, size_t size) {
  for (uint32_t i = 0; i + size <= text.value; ++i) {
    size_t n = 0;
    while (n < size && lower(text.data[i + n]) == lower(uint8_t(wanted[n]))) ++n;
    if (n == size) return true;
  }
  return false;
}

bool says(const Record& record, const char* wanted, size_t size) {
  const KindSpec* kind = kinds::byNumber(record.kind());
  bool found = false;
  record.each([&](const Field& f) {
    if (found || !f.bytes) return;
    bool text = f.number == fieldNote;
    for (uint8_t i = 0; kind && i < kind->count; ++i) {
      text |= kind->fields[i].number == f.number && kind->fields[i].type == FieldType::Text;
    }
    found = text && contains(f, wanted, size);
  });
  return found;
}

}  // namespace

int apiError(JsonOut& out, int status, const char* code, const char* say) {
  static constexpr struct {
    const char* code;
    uint8_t seconds;
  } passing[] = {{"starting", 2}, {"erasing", 5}, {"live_full", 10}, {"wait", 60}};
  for (const auto& one : passing) {
    if (strcmp(code, one.code) == 0) out.retryAfter = one.seconds;
  }
  if (out.plain) {
    out.append(say, strlen(say));
    return status;
  }
  out.open('{');
  out.key("error").open('{');
  out.key("code").text(code);
  out.key("say").text(say);
  out.close('}');
  out.close('}');
  return status;
}

uint32_t queryNumber(const char* query, const char* name, uint32_t otherwise) {
  const char* at = queryAt(query, name);
  return at && *at >= '0' && *at <= '9' ? uint32_t(strtoul(at, nullptr, 10)) : otherwise;
}

bool queryText(const char* query, const char* name, char* out, size_t size) {
  const char* p = queryAt(query, name);
  if (!p) return false;
  size_t n = 0;
  for (; *p && *p != '&'; ++p) {
    if (n + 1 >= size) return false;
    char c = *p == '+' ? ' ' : *p;
    if (c == '%') {
      const int high = hexOf(p[1]);
      const int low = high < 0 ? -1 : hexOf(p[2]);
      if (low < 0) return false;
      c = char(high << 4 | low);
      p += 2;
    }
    out[n++] = c;
  }
  out[n] = '\0';
  return true;
}

Api::~Api() {
  if (!scratch_) return;
  scratch_->~Scratch();
  heap_caps_free(scratch_);
}

bool Api::begin() {
  void* room = heap_caps_malloc(sizeof(Scratch), MALLOC_CAP_SPIRAM);
  if (room) scratch_ = new (room) Scratch();
  return scratch_ != nullptr;
}

bool Api::hasEntries() const {
  return log_.state() == CareLog::State::Erasing || log_.entries() || log_.badBytes() || log_.lostFiles() ||
         log_.missing() || log_.readOnly() != CareLog::ReadOnly::No;
}

uint32_t Api::utc(uint32_t now) const {
  const TimeKeeper time = state_.board().time;
  return time.known() ? time.utc(now) : 0;
}

bool Api::takeClock(uint32_t& utc, uint32_t& at) {
  std::lock_guard<std::mutex> hold(clockLock_);
  if (!clockWaiting_) return false;
  clockWaiting_ = false;
  utc = clockUtc_;
  at = clockAt_;
  return true;
}

bool Api::takeRestart(uint32_t now) {
  std::lock_guard<std::mutex> hold(clockLock_);
  if (!restartWaiting_ || int32_t(now - restartAt_) < 0) return false;
  restartWaiting_ = false;
  return true;
}

bool Api::speaks(const char* path) {
  return strcspn(path, "?") == 3 && (strncmp(path, "log", 3) == 0 || strncmp(path, "say", 3) == 0);
}

int Api::allow(const ApiRequest& request, JsonOut& out) const {
  out.plain = speaks(request.path);
  if (strcmp(request.path, "hello") == 0 || strcmp(request.path, "join") == 0) return 200;
  const Who& who = request.who;
  // The setup page has no token. It's trusted over the hotspot, on a Clover with no family yet or after
  // a hold of the button. The hotspot's password alone, which may be on a card, is never enough.
  const bool setup = request.post ? strcmp(request.path, "wifi") == 0 || strcmp(request.path, "clock") == 0 ||
                                        strcmp(request.path, "handover") == 0
                                  : strcmp(request.path, "wifi") == 0 || strcmp(request.path, "wifi/networks") == 0;
  if (setup && request.hotspot && !who.parent()) {
    if (wifi_.report().hold) return 200;
    // Until the log is read, nobody can say that there's no family.
    if (log_.state() == CareLog::State::Loading) return starting(out);
    return log_.state() == CareLog::State::Ready && access_.state(hasEntries()) == Access::State::Open ? 200 : holdButton(out);
  }
  if (who.ended) return apiError(out, 401, "ended", "Access to Clover has ended. A parent can extend it.");
  if (who.role == Role::None) {
    return apiError(out, 401, "not_joined", !out.plain ? "This phone hasn't joined Clover." : request.bearer ? unknownKey : noKeySay);
  }
  if (who.parent()) return 200;
  // The whole list for helpers and keys. A route that isn't here is a parent's.
  auto is = [&](const char* path, bool post) { return request.post == post && strcmp(request.path, path) == 0; };
  const bool helper = who.role == Role::Helper;
  if (is("now", false) && (who.sees(mayRoom) || who.sees(mayCare))) return 200;
  if (is("doses", false) && who.sees(mayCare)) return 200;
  if (is("room/history", false) && !helper && who.sees(mayRoom)) return 200;
  if ((is("shift", false) || is("live", false)) && helper) return 200;
  if ((is("changes", true) || is("log", true)) && (who.may & careKinds)) return 200;
  if (is("say", false) || is("log", false)) return 200;  // The first depends on the question, and the other gives a hint.
  if ((is("lights", false) || is("lights", true) || is("lights/cue", true)) && who.uses(mayLights)) return 200;
  return apiError(out, 403, "not_allowed", out.plain ? nothingToLog : "This needs a parent's phone.");
}

int Api::answer(const ApiRequest& request, JsonOut& out, Access::Token& token) {
  const int allowed = allow(request, out);
  if (allowed != 200) return allowed;
  auto is = [&](const char* path, bool post) { return request.post == post && strcmp(request.path, path) == 0; };
  if (is("hello", false)) return hello(request, out);
  if (is("settings", false)) return settings(out);
  if (is("settings", true)) return change(request, out);
  if (is("health", false)) return health(request, out);
  if (is("clock", true)) return clock(request, out);
  if (is("wifi", false)) return wifi(out);
  if (is("wifi", true)) return useNetwork(request, out);
  if (is("wifi/networks", false)) return networks(request, out);
  if (is("restart", true)) return restart(request, out);
  if (is("room/history", false)) {
    return log_.state() == CareLog::State::Erasing ? erasing(out) : roomHistory(request, out);
  }
  if (is("access", false)) return phones(request, out);
  if (is("lights", false) || is("lights", true)) return lights(request, out);
  if (is("lights/cue", true)) return cue(request, out);
  if (is("log", false)) return badRequest(out, "The address is correct. Change the method to POST.");

  // The rest needs the family's log.
  const bool one = !request.post && strncmp(request.path, "entries/", 8) == 0;
  const bool access = request.post && strncmp(request.path, "access/", 7) == 0;
  if (!one && !access && !is("join", true) && !is("now", false) && !is("doses", false) && !is("shift", false) &&
      !is("changes", false) && !is("changes", true) && !is("restore", true) && !is("erase", true) &&
      !is("entries", false) && !is("handover", true) && !is("log", true) && !is("say", false)) {
    return notFound(out);
  }
  const int ready = logReady(out);
  if (ready != 200) return ready;
  if (is("join", true)) return join(request, out, token);
  if (access) return letIn(request, out);
  if (is("handover", true)) return handover(request, out);
  std::lock_guard<std::mutex> hold(log_.lock());
  if (is("now", false)) return now(request, out);
  if (is("doses", false)) return doses(request, out);
  if (is("shift", false)) return shift(request, out);
  if (is("changes", false)) return changes(request, out);
  if (is("changes", true)) return save(request, out);
  if (is("log", true)) return tap(request, out);
  if (is("say", false)) return say(request, out);
  if (is("restore", true)) return restore(request, out);
  if (is("erase", true)) return erase(request, out);
  if (is("entries", false)) return entries(request, out);
  char text[17] = "";
  uint64_t id;
  if (strlen(request.path + 8) == 24 && strcmp(request.path + 24, "/history") == 0) memcpy(text, request.path + 8, 16);
  return readId(text, id) ? history(id, request, out) : notFound(out);
}

int Api::logReady(JsonOut& out) const {
  switch (log_.state()) {
    case CareLog::State::Loading: return starting(out);
    case CareLog::State::Failed: return apiError(out, 503, "damaged", "Clover can't read its storage.");
    case CareLog::State::Erasing: return erasing(out);
    case CareLog::State::Ready: break;
  }
  return 200;
}

int Api::hello(const ApiRequest& request, JsonOut& out) const {
  const CareLog::State state = log_.state();
  // Never an answer that looks like a new Clover: a phone would offer to put its entries back.
  if (state == CareLog::State::Failed) return apiError(out, 503, "damaged", "Clover can't read its storage.");
  const bool ready = state == CareLog::State::Ready;
  const BoardReport board = state_.board();
  out.open('{');
  out.key("api").number(2);
  out.key("version").text(version);
  out.key("id").text(board.id);
  out.key("storeId");
  if (ready) writeId(out, log_.storeId());
  else out.null();
  const uint64_t previous = ready ? log_.previousStoreId() : 0;
  out.key("storeOrigin");
  if (ready) out.text(previous ? "erased" : "new");
  else out.null();
  out.key("previousStoreId");
  if (previous) writeId(out, previous);
  else out.null();
  const bool over = state == CareLog::State::Erasing;
  out.key("state").text(over ? "erasing" : !ready ? "starting" : log_.readOnly() == CareLog::ReadOnly::No ? "ready" : "damaged");
  out.key("claimed");
  if (ready || over) out.flag(access_.state(hasEntries()) != Access::State::Open);
  else out.null();
  out.key("utc");
  if (board.time.known()) out.number(board.time.utc(request.now));
  else out.null();
  out.key("timeQuality");
  writeChoice(out, uint32_t(board.time.quality()), timeQualityChoices);
  out.key("addresses").open('[');
  if (board.address[0]) out.text(board.address);
  out.close(']');
  out.key("you");
  if (request.who.role == Role::None) {
    out.null();
  } else {
    out.open('{');
    out.key("role").text(roleWord(request.who.role));
    out.key("person").number(request.who.person);
    out.key("phone").number(request.who.phone);
    if (!request.who.parent()) {
      writeMay(out, request.who.may);
      writeEnds(out, request.who.ends);
    }
    out.close('}');
  }
  if (request.who.ended) {
    out.key("ended").flag(true);
    writeEnds(out, request.who.ends);
  }
  out.close('}');
  return 200;
}

// With a code; or without one, by asking a parent and then asking for the answer.
int Api::join(const ApiRequest& request, JsonOut& out, Access::Token& token) {
  // A parent who tries out a helper's code would otherwise turn their own phone into the helper's.
  // It may take back what it asked for, though: a parent has added time instead.
  const Json code = request.body["code"], asked = request.body["request"];
  const bool cancels = asked.present() && request.body["cancel"].isTrue();
  if (request.who.role != Role::None && !cancels) return apiError(out, 409, "joined", "This phone has already joined.");
  Access::Name name = "";
  if (request.body["name"].present() && !readName(request.body["name"], name)) {
    return badRequest(out, "This name can't be used.");
  }
  const uint32_t utc = this->utc(request.now);
  Who who;
  Access::Outcome outcome;
  if (code.present()) {
    char text[16] = "";
    code.text(text, sizeof text);
    outcome = access_.join(text, name, hasEntries(), request.now, utc, token, who, wifi_.report().hold);
  } else if (asked.present()) {
    int64_t id = 0;
    Access::Token secret = "";
    if (!asked.number(id) || id < 1 || id > UINT32_MAX || !request.body["secret"].text(secret, sizeof secret)) {
      return badRequest(out, "Invalid request to join.");
    }
    if (cancels) {
      outcome = access_.takeBack(uint32_t(id), secret, request.now);
      if (outcome == Access::Outcome::Done) {
        out.open('{');
        out.close('}');
        return 200;
      }
    } else {
      outcome = access_.collect(uint32_t(id), secret, request.now, utc, token, who);
    }
  } else {
    if (!name[0]) return badRequest(out, "Enter a name for this phone.");
    Access::Request made;
    outcome = access_.ask(name, hasEntries(), request.now, made);
    if (outcome == Access::Outcome::Done) {
      out.open('{');
      out.key("waiting").flag(true);
      out.key("request").number(made.id);
      out.key("secret").text(made.secret);
      out.key("phrase").text(made.phrase);
      out.close('}');
      return 200;
    }
  }
  switch (outcome) {
    case Access::Outcome::Done: break;
    case Access::Outcome::Waiting:
      out.open('{');
      out.key("waiting").flag(true);
      out.close('}');
      return 200;
    case Access::Outcome::WrongCode: return apiError(out, 403, "wrong_code", "Wrong code, or it was already used.");
    case Access::Outcome::Refused: return apiError(out, 403, "refused", "Request declined.");
    case Access::Outcome::NotFound: return apiError(out, 404, "not_found", "This request has expired. Ask again.");
    case Access::Outcome::Full: return apiError(out, 409, "full", "Clover supports 16 phones and keys. A parent can remove one.");
    case Access::Outcome::NotSaved: return notSaved(out);
    case Access::Outcome::TooMany:
      return code.present() ? apiError(out, 429, "wait", "Too many attempts. Try again in a minute.")
                            : apiError(out, 429, "wait", "Too many requests to join. Try again in a few minutes.");
    default:
      if (access_.state(hasEntries()) == Access::State::Recovery) {
        return apiError(out, 403, "not_allowed", "No parent's phone has access. Hold Clover's button for 10 seconds, then connect to its Wi-Fi.");
      }
      return apiError(out, 403, "not_allowed", "The first phone needs the setup code.");
  }
  out.open('{');
  out.key("role").text(roleWord(who.role));
  out.key("person").number(who.person);
  out.key("phone").number(who.phone);
  out.close('}');
  return 200;
}

int Api::phones(const ApiRequest& request, JsonOut& out) const {
  const uint32_t utc = this->utc(request.now);
  out.open('{');
  out.key("phones").open('[');
  for (uint8_t i = 0; i < Access::maxPlaces; ++i) {
    Access::Phone phone;
    if (!access_.at(i, utc, phone)) continue;
    out.open('{');
    out.key("phone").number(phone.phone);
    out.key("role").text(roleWord(phone.grant.role));
    out.key("person").number(phone.grant.person);
    out.key("name").text(phone.grant.name);
    if (phone.grant.role != Role::Parent) {
      writeMay(out, phone.grant.may);
      writeEnds(out, phone.grant.ends);
    }
    if (phone.waiting) out.key("waiting").flag(true);
    if (phone.ended) out.key("ended").flag(true);
    out.key("seen");  // Seconds ago, if it has been since the last restart
    if (phone.seen) out.number((request.now - phone.seenAt) / 1000);
    else out.null();
    out.close('}');
  }
  out.close(']');
  out.key("most").number(Access::maxPhones);
  out.key("requests").open('[');
  for (uint8_t i = 0; i < Access::maxRequests; ++i) {
    Access::Request asked;
    if (!access_.request(i, request.now, asked)) continue;
    out.open('{');
    out.key("request").number(asked.id);
    out.key("name").text(asked.name);
    out.key("phrase").text(asked.phrase);
    out.key("age").number((request.now - asked.at) / 1000);
    out.close('}');
  }
  out.close(']');
  out.close('}');
  return 200;
}

bool Api::isPerson(uint8_t number) {
  std::lock_guard<std::mutex> hold(log_.lock());
  bool found = false;
  log_.all([&](uint32_t, const Record& record) {
    found |= record.kind() == kinds::kindPerson && !record.removed() && record.value(kinds::fieldNumber) == number;
  });
  return found;
}

const char* Api::readGrant(const Json& body, uint32_t utc, Access::Grant& grant) {
  const Json name = body["name"], person = body["person"], may = body["may"], ends = body["ends"];
  if (name.present() && !readName(name, grant.name)) return "This name can't be used.";
  int64_t number;
  if (person.present()) {
    // Only somebody the family has added, so a number never comes to mean two people. A key can be nobody's.
    if (!person.number(number) || number < 0 || number > maxPeople) return "Person not found.";
    if (number ? !isPerson(uint8_t(number)) : grant.role != Role::Key) return "Person not found.";
    grant.person = uint8_t(number);
  } else if (!grant.person && grant.role != Role::Key) {
    return "Choose a person.";
  }
  if (grant.role == Role::Parent) return may.present() || ends.present() ? "A parent's access can't be limited." : nullptr;
  if (may.present()) {
    if (!may.isArray()) return "Invalid list of permissions.";
    grant.may = 0;
    for (Json one = may.first(); one.present(); one = one.next()) {
      char word[24] = "";
      const uint32_t right = one.text(word, sizeof word) ? rightNamed(word) : 0;
      if (!right) return "Unknown permission.";
      grant.may |= right;
    }
  }
  if (ends.isNull()) {
    grant.ends = 0;
  } else if (ends.present()) {
    if (!ends.number(number) || number < earliestTime || number > latestTime) return "Invalid time.";
    if (utc && number <= utc) return "This time is in the past.";
    grant.ends = uint32_t(number);
  }
  return nullptr;
}

// What a parent does about other phones: access/allow, refuse, invite, key, change and remove
int Api::letIn(const ApiRequest& request, JsonOut& out) {
  const char* does = request.path + 7;
  const Json& body = request.body;
  const uint32_t utc = this->utc(request.now);
  auto is = [&](const char* word) { return strcmp(does, word) == 0; };
  auto numbered = [&](const char* name) {
    int64_t number;
    return body[name].number(number) && number > 0 && number <= UINT32_MAX ? uint32_t(number) : 0;
  };
  Access::Outcome outcome;
  Access::Grant grant;
  Access::Token key = "";
  Access::Code code = "";
  Who who;
  if (is("allow") || is("invite") || is("key")) {
    grant.role = is("key") ? Role::Key : is("invite") || body["role"].is("helper") ? Role::Helper : Role::Parent;
    if (is("allow") && body["role"].present() && !body["role"].is("helper") && !body["role"].is("parent")) {
      return badRequest(out, "The role must be parent or helper.");
    }
    if (const char* wrong = readGrant(body, utc, grant)) return badRequest(out, wrong);
    if (!is("allow") && !grant.name[0]) return badRequest(out, "Enter a name.");
    if (is("allow")) outcome = access_.allow(numbered("request"), grant, request.now, utc);
    else if (is("key")) outcome = access_.add(grant, utc, key, who);
    else outcome = access_.invite(grant, utc, code, who);
  } else if (is("refuse")) {
    outcome = access_.refuse(numbered("request"), request.now);
  } else if (is("change")) {
    Access::Phone phone;
    if (access_.find(numbered("phone"), utc, phone)) {
      if (const char* wrong = readGrant(body, utc, phone.grant)) return badRequest(out, wrong);
      outcome = access_.change(phone.phone, phone.grant);
    } else {
      outcome = Access::Outcome::NotFound;
    }
  } else if (is("remove")) {
    outcome = access_.remove(numbered("phone"));
  } else {
    return notFound(out);
  }
  switch (outcome) {
    case Access::Outcome::Done: break;
    case Access::Outcome::Full: return apiError(out, 409, "full", "Clover supports 16 phones and keys. Remove one first.");
    case Access::Outcome::LastParent:
      return apiError(out, 409, "last_parent", "The last parent's phone can't be removed.");
    case Access::Outcome::NotSaved: return notSaved(out);
    case Access::Outcome::NoTime:
      return apiError(out, 409, "no_time", "Clover's clock isn't set. Set it first, so the code can expire.");
    default: return apiError(out, 404, "not_found", is("allow") || is("refuse") ? "This request has expired." : "Phone not found.");
  }
  if (!who.phone) return phones(request, out);
  // The only time the code or the key is ever shown
  out.open('{');
  out.key("phone").number(who.phone);
  if (key[0]) out.key("key").text(key);
  else out.key("code").text(code);
  out.close('}');
  return 200;
}

void Api::digest(uint32_t now) {
  const uint32_t utc = this->utc(now);
  if (digested_ && digestSeq_ == log_.seq() && digestTimed_ == (utc != 0) && utc < digestUntil_) return;
  digested_ = true;
  digestTimed_ = utc != 0;
  digestUntil_ = UINT32_MAX;
  digestSeq_ = log_.seq();
  runningCount_ = 0;
  uint32_t at[lastCount] = {}, atOf[maxChildren][LastPump] = {};
  std::fill(std::begin(last_), std::end(last_), 0);
  for (auto& child : lastOf_) std::fill(std::begin(child), std::end(child), 0);
  log_.all([&](uint32_t, const Record& record) {
    if (record.removed()) return;
    if (record.running()) addRunning(record.id());
    LastOf of;
    switch (kinds::groupOf(record.kind())) {
      case kinds::feeds: of = LastFeed; break;
      case kinds::sleeps: of = LastSleep; break;
      case kinds::pumps: of = LastPump; break;
      case kinds::noGroup:
        if (record.kind() != kinds::kindDiaper) return;
        of = LastDiaper;
    }
    if (utc && record.at() > utc + aheadSeconds) {
      digestUntil_ = std::min(digestUntil_, record.at() - aheadSeconds);
      return;
    }
    if (record.at() >= at[of]) {
      at[of] = record.at();
      last_[of] = record.id();
    }
    const uint32_t whose = of == LastPump ? 0 : record.value(fieldChildren, 1);
    for (uint8_t i = 0; i < maxChildren; ++i) {
      if (!(whose >> i & 1) || record.at() < atOf[i][of]) continue;
      atOf[i][of] = record.at();
      lastOf_[i][of] = record.id();
    }
  });
}

// Half of the places are the parents', so nobody else can keep a feed from starting.
uint8_t Api::mostRunning(const Who& who) { return who.parent() ? maxRunning : maxRunning / 2; }

bool Api::addRunning(uint64_t id, uint8_t most) {
  for (uint8_t i = 0; i < runningCount_; ++i) {
    if (scratch_->running[i] == id) return true;
  }
  if (runningCount_ >= most) return false;
  scratch_->running[runningCount_++] = id;
  return true;
}

void Api::dropEnded() {
  uint8_t kept = 0;
  for (uint8_t i = 0; i < runningCount_; ++i) {
    const uint64_t id = scratch_->running[i];
    const Record is = log_.latest(id);
    if (is.present() && is.running() && !is.removed()) scratch_->running[kept++] = id;
  }
  runningCount_ = kept;
}

// Leaves the newest entries that match in scratch_->found, newest first. Only that many are kept while
// the whole log is looked at.
template <typename Match>
uint32_t Api::newest(uint32_t limit, bool& more, Match match) {
  Found* found = scratch_->found;
  uint32_t count = 0;
  auto newer = [](const Found& a, const Found& b) {
    return a.at != b.at ? a.at > b.at : a.record.id() > b.record.id();
  };
  log_.all([&](uint32_t seq, const Record& record) {
    if (!match(record)) return;
    const Found one = {record.at(), seq, record};
    // A heap with the oldest kept entry on top, so each better one takes its place.
    if (count == limit) {
      more = true;
      if (!newer(one, found[0])) return;
      std::pop_heap(found, found + count, newer);
      --count;
    }
    found[count++] = one;
    std::push_heap(found, found + count, newer);
  });
  std::sort(found, found + count, newer);
  return count;
}

namespace {

void writeZone(JsonOut& out, const Settings::Values& values) {
  out.key("zone").open('{');
  out.key("name").text(values.zoneName);
  out.key("rule").text(values.zoneRule);
  out.close('}');
}

}  // namespace

int Api::now(const ApiRequest& request, JsonOut& out) {
  digest(request.now);
  const Who& who = request.who;
  const Readings room = state_.snapshot();
  const BoardReport board = state_.board();
  auto reading = [&](const char* name, const Reading& r, int decimals) {
    const bool missing = r.quality == Quality::Missing;
    out.key(name).open('{');
    out.key("value");
    if (missing) out.null();
    else out.number(lroundf(r.value * (decimals ? 10 : 1)), decimals);
    out.key("quality").text(qualityWord(r.quality));
    // A sensor that stopped still tells when it was last read, and one that was never there doesn't.
    out.key("age");
    if (missing && !r.at) out.null();
    else out.number(since(r.at, request.now) / 1000);
    out.close('}');
  };
  out.open('{');
  out.key("seq").number(log_.seq());
  out.key("utc");
  if (board.time.known()) out.number(board.time.utc(request.now));
  else out.null();
  out.key("timeQuality");
  writeChoice(out, uint32_t(board.time.quality()), timeQualityChoices);
  // A helper can't read the settings. A key has no use for it.
  if (who.role != Role::Key) writeZone(out, settings_.values());
  if (who.sees(mayRoom)) {
    out.key("room").open('{');
    reading("co2Ppm", room.co2, 0);
    reading("temperatureC", room.temperature, 1);
    reading("humidityPercent", room.humidity, 0);
    reading("vocIndex", room.vocIndex, 0);
    reading("noxIndex", room.noxIndex, 0);
    reading("lux", room.lux, 1);
    out.key("stuffy").flag(board.stuffy);
    out.key("airedAt");
    if (const int64_t aired = settings_.values()[Setting::AiredAt]) out.number(aired);
    else out.null();
    out.close('}');
  }
  if (who.sees(mayCare)) {
    const Detail detail = who.parent() ? Detail::Short : Detail::Care;
    out.key("running").open('[');
    for (uint8_t i = 0; i < runningCount_; ++i) {
      const Record record = log_.latest(scratch_->running[i]);
      if (who.parent() || isFeedOrSleep(record.kind())) writeEntry(out, record, 0, detail);
    }
    out.close(']');
    out.key("last").open('{');
    for (uint8_t i = 0; i < lastCount; ++i) {
      if (i == LastPump && !who.parent()) continue;
      out.key(lastName[i]);
      if (last_[i]) writeEntry(out, log_.latest(last_[i]), 0, detail);
      else out.null();
    }
    out.close('}');
    // With twins, what came last for the one is rarely what came last for the other.
    uint64_t also[maxChildren * LastPump];
    uint8_t count = 0;
    for (const auto& child : lastOf_) {
      for (uint8_t i = 0; i < LastPump; ++i) {
        if (child[i] && child[i] != last_[i] && std::find(also, also + count, child[i]) == also + count) also[count++] = child[i];
      }
    }
    if (count) {
      out.key("also").open('[');
      for (uint8_t i = 0; i < count; ++i) writeEntry(out, log_.latest(also[i]), 0, detail);
      out.close(']');
    }
  }
  out.key("night").open('{');
  out.key("on").flag(board.night);
  if (board.night) out.key("why").text(board.night);
  out.close('}');
  if (who.uses(mayLights)) {
    out.key("lights");
    writeLights(out, request.now);
  }
  if (who.parent()) {
    out.key("entries").number(log_.entries());
    out.key("storage").open('{');
    out.key("used").number(log_.usedBytes());
    out.key("total").number(log_.roomBytes());
    out.close('}');
  }
  out.close('}');
  return 200;
}

uint32_t Api::newestSince(uint32_t wanted, uint32_t from) {
  bool more = false;
  return newest(maxFound, more, [&](const Record& record) {
    const uint8_t kind = record.kind();
    return !record.removed() && kind <= kinds::lastCare && (wanted >> kind & 1) && record.at() >= from;
  });
}

// The medicine of the last 24 hours, so nobody gives a dose twice. All of it, if the time isn't known.
int Api::doses(const ApiRequest& request, JsonOut& out) {
  const uint32_t utc = this->utc(request.now);
  const uint32_t count = newestSince(1u << kinds::kindMedicine, utc - std::min<uint32_t>(utc, 86399));
  out.open('{');
  out.key("utc");
  if (utc) out.number(utc);
  else out.null();
  out.key("doses").open('[');
  for (uint32_t i = 0; i < count; ++i) {
    writeEntry(out, scratch_->found[i].record, 0, request.who.parent() ? Detail::Full : Detail::Care);
  }
  out.close(']');
  out.close('}');
  return 200;
}

bool Api::own(const Record& record, const Who& who, uint32_t utc) {
  if (record.phone() != who.phone) return false;
  // Once somebody else has changed it, it's the family's: their words may be in it.
  const uint32_t edited = record.value(fieldEditedPhone);
  if (edited && edited != who.phone) return false;
  const uint32_t logged = loggedAt(record);
  return !utc || (logged <= utc + aheadSeconds && logged + uint64_t(ownSeconds) > utc);
}

// Everything a helper's phone shows besides `now` and `doses`: what the family wrote for helpers, and
// what this phone logged lately.
int Api::shift(const ApiRequest& request, JsonOut& out) {
  const uint32_t utc = this->utc(request.now);
  const size_t from = out.size();
  out.open('{');
  out.key("seq").number(log_.seq());
  char country[3] = "", colour[16] = "";
  out.key("shared").open('[');
  log_.all([&](uint32_t, const Record& record) {
    if (record.removed()) return;
    switch (record.kind()) {
      case kinds::kindFamily:
        // Which numbers to call depends on the country, and the app has the family's colour. The rest is between the parents.
        if (Field json; record.find(kinds::fieldJson, json)) {
          const Json family = Json::parse(reinterpret_cast<const char*>(json.data), json.value);
          if (!family["country"].text(country, sizeof country)) country[0] = 0;
          if (!family["colour"].text(colour, sizeof colour)) colour[0] = 0;
        }
        return;
      case kinds::kindPerson:
        if (record.value(kinds::fieldNumber) != request.who.person) return;
        break;
      case kinds::kindItem:
        if (!(request.who.may >> kinds::kindCustom & 1) && !request.who.parent()) return;
        break;
      case kinds::kindChild:
      case kinds::kindUnits:
      case kinds::kindHowTo:
      case kinds::kindContacts: break;
      default: return;
    }
    writeEntry(out, record, 0, Detail::Care);
  });
  out.close(']');
  out.key("country");
  if (country[0]) out.text(country);
  else out.null();
  out.key("colour");
  if (colour[0]) out.text(colour);
  else out.null();
  const Settings::Values values = settings_.values();
  out.key("quietStartMinute").number(values[Setting::QuietStartMinute]);
  out.key("quietEndMinute").number(values[Setting::QuietEndMinute]);
  bool more = false;
  const uint32_t count = newest(maxFound, more, [&](const Record& record) {
    return !record.removed() && own(record, request.who, utc);
  });
  out.key("entries").open('[');
  for (uint32_t i = 0; i < count; ++i) {
    writeEntry(out, scratch_->found[i].record, 0, out.size() - from < pageBytes ? Detail::Full : Detail::Short);
  }
  out.close(']');
  out.close('}');
  return 200;
}

int Api::changes(const ApiRequest& request, JsonOut& out) {
  const uint32_t since = queryNumber(request.query, "since", 0);
  uint32_t limit = queryNumber(request.query, "limit", 200);
  if (limit == 0 || limit > 500) limit = 500;
  char versions[8] = "";
  const bool every = queryText(request.query, "versions", versions, sizeof versions) && strcmp(versions, "all") == 0;
  uint32_t next = since, count = 0;
  bool more = false;
  const size_t from = out.size();
  out.open('{');
  out.key("storeId");
  writeId(out, log_.storeId());
  out.key("entries").open('[');
  log_.changes(since, [&](uint32_t seq, const Record& record, bool latest) {
    if (latest || every) {
      if (count == limit || out.size() - from >= pageBytes) {
        more = true;
        return false;
      }
      writeEntry(out, record, seq);
      ++count;
    }
    next = seq;
    return true;
  });
  out.close(']');
  // Past any version that a damaged file took with it, and back to the end if the phone was ahead.
  out.key("next").number(more ? next : log_.seq());
  out.key("more").flag(more);
  out.close('}');
  return 200;
}

int Api::history(uint64_t id, const ApiRequest& request, JsonOut& out) {
  if (!log_.latest(id).present()) return apiError(out, 404, "not_found", "Entry not found.");
  const size_t from = out.size();
  uint32_t next = queryNumber(request.query, "since", 0);
  bool more = false;
  out.open('{');
  out.key("versions").open('[');
  log_.changes(next, [&](uint32_t seq, const Record& record, bool) {
    if (record.id() != id) return true;
    more = out.size() - from >= pageBytes;
    if (more) return false;
    writeEntry(out, record, seq);
    next = seq;
    return true;
  });
  out.close(']');
  out.key("next").number(next);
  out.key("more").flag(more);
  out.close('}');
  return 200;
}

// A search, newest first
int Api::entries(const ApiRequest& request, JsonOut& out) {
  const uint32_t from = queryNumber(request.query, "from", 0);
  const uint32_t to = queryNumber(request.query, "to", UINT32_MAX);
  uint32_t limit = queryNumber(request.query, "limit", 50);
  if (limit == 0 || limit > maxFound) limit = maxFound;
  char word[32];
  uint8_t kind = 0;
  if (queryAt(request.query, "kind")) {
    if (queryText(request.query, "kind", word, sizeof word)) {
      for (const KindSpec& k : kinds::all) {
        if (strcmp(k.name, word) == 0) kind = k.number;
      }
    }
    if (!kind) return badRequest(out, "Unknown entry type.");
  }
  const uint32_t child = queryNumber(request.query, "child", 0);
  if (queryAt(request.query, "child") && (child < 1 || child > maxChildren)) {
    return badRequest(out, "Child not found.");
  }
  const uint32_t children = child ? 1u << (child - 1) : UINT32_MAX;
  char* text = scratch_->text;
  text[0] = '\0';
  if (queryAt(request.query, "text") && !queryText(request.query, "text", text, sizeof scratch_->text)) {
    return badRequest(out, "The search is too long.");
  }
  const size_t textSize = strlen(text);
  uint32_t beforeAt = 0;
  uint64_t beforeId = 0;
  const bool before = queryAt(request.query, "before");
  if (before) {
    const bool fits = queryText(request.query, "before", word, sizeof word);
    char* dash = fits ? strchr(word, '-') : nullptr;
    if (!dash || !readId(dash + 1, beforeId)) return badRequest(out, "Page not found.");
    beforeAt = uint32_t(strtoul(word, nullptr, 10));
  }

  bool more = false;
  const uint32_t count = newest(limit, more, [&](const Record& record) {
    const uint32_t at = record.at();
    if (record.removed() || at < from || at > to || (kind && record.kind() != kind)) return false;
    if (!(record.value(fieldChildren, 1) & children)) return false;
    if (before && (at > beforeAt || (at == beforeAt && record.id() >= beforeId))) return false;
    return !textSize || says(record, text, textSize);
  });
  const Found* found = scratch_->found;

  const size_t start = out.size();
  uint32_t written = 0;
  out.open('{');
  out.key("entries").open('[');
  while (written < count && out.size() - start < pageBytes) {
    writeEntry(out, found[written].record, found[written].seq);
    ++written;
  }
  out.close(']');
  out.key("next");
  if (written && (more || written < count)) {
    const Found& last = found[written - 1];
    char cursor[32];
    const uint64_t id = last.record.id();
    snprintf(cursor, sizeof cursor, "%lu-%08lx%08lx", (unsigned long)last.at, (unsigned long)(id >> 32),
             (unsigned long)(id & 0xFFFFFFFF));
    out.text(cursor);
  } else {
    out.null();
  }
  out.close('}');
  return 200;
}

uint64_t Api::runningBeside(const Draft& entry) const {
  const kinds::Group group = kinds::groupOf(entry.kind);
  if (!group || !(entry.flags & flagRunning)) return 0;
  const Field* children = entry.find(fieldChildren);
  const uint32_t mine = children ? children->value : 1;
  for (uint8_t i = 0; i < runningCount_; ++i) {
    const uint64_t id = scratch_->running[i];
    if (id == entry.id) continue;
    const Record other = log_.latest(id);  // As this batch has it
    if (!other.running() || other.removed() || kinds::groupOf(other.kind()) != group) continue;
    if (other.value(fieldChildren, 1) & mine) return id;
  }
  return 0;
}

// One more than any person or child has ever had, removed ones too, so an old entry never means
// somebody new.
uint32_t Api::nextNumber(uint8_t kind) const {
  uint32_t most = 0;
  log_.all([&](uint32_t, const Record& record) {
    if (record.kind() == kind) most = std::max(most, record.value(kinds::fieldNumber));
  });
  return most + 1;
}

int8_t Api::zoneAt(uint32_t utc) const {
  TimeZone zone;
  zone.parse(settings_.values().zoneRule);
  return int8_t(zone.offsetAt(utc) / 900);
}

void Api::create(const Json& entry, const ApiRequest& request, Result& result) {
  Draft& now = scratch_->now;
  const uint64_t id = result.id;
  auto refuse = [&](const char* field) {
    result.word = Result::Refused;
    snprintf(result.field, sizeof result.field, "%s", field);
  };
  now.clear();
  now.id = id;
  now.by = request.who.person;
  now.phone = request.who.phone;
  result.word = Result::Refused;
  if (!readEntry(entry, now, Entered::Whole, result.field)) return;
  if (!entry["zone"].present()) now.zone = zoneAt(now.at);
  if (!request.who.parent() && !(now.kind <= kinds::lastCare && (request.who.may >> now.kind & 1))) return refuse("kind");
  const KindSpec& kind = *kinds::byNumber(now.kind);
  if (kind.shape == Shape::Single ? id != kind.number : id < kinds::firstFreeId) return refuse("id");

  const Record is = log_.latest(id);
  if (is.present()) {
    // The same thing sent twice because the first answer was lost, or another entry with its id.
    const Record first = is.rev() == 1 ? is : log_.version(id, 1);
    // Once its text is gone, who sent it and what it was must do.
    const bool stripped = first.present() && (first.flags() & flagTextDropped);
    const bool same = stripped ? first.kind() == now.kind && first.phone() == now.phone
                               : first.present() && scratch_->base.copy(first) && sameEntry(scratch_->base, now);
    result.word = same ? Result::Same : Result::Conflict;
    return;
  }
  if (const uint64_t other = runningBeside(now)) {
    result.word = Result::Running;
    result.shown = other;
    return;
  }
  const TimeKeeper time = state_.board().time;
  const uint32_t utc = time.known() ? time.utc(request.now) : 0;
  if (!now.find(fieldLoggedOffset)) setLogged(now, utc);
  if (time.known()) now.set(fieldTimeQuality, uint32_t(time.quality()));
  if (!now.find(fieldSource)) now.set(fieldSource, uint32_t(placeOf(request.bearer ? "api" : "app", sourceChoices)));
  now.set(fieldRev, 1);

  uint32_t* number = nullptr;
  if (kind.shape == Shape::Numbered) {
    number = &numbers_[now.kind == kinds::kindChild];
    if (!*number) *number = nextNumber(now.kind);
    if (*number > (now.kind == kinds::kindChild ? maxChildren : maxPeople)) {
      result.word = Result::Full;
      return;
    }
    now.set(kinds::fieldNumber, *number);
  }
  if ((now.flags & flagRunning) && runningCount_ >= mostRunning(request.who)) {
    result.word = Result::Full;
    return;
  }
  result.seq = log_.stage(now, utc);
  result.word = result.seq ? Result::Saved : Result::Full;
  if (!result.seq) return;
  if (number) ++*number;
  if (now.flags & flagRunning) addRunning(id);
}

void Api::apply(const Json& change, const ApiRequest& request, Result& result) {
  result = Result();
  const Json op = change["op"], entry = change["entry"];
  auto refuse = [&](const char* field) {
    result.word = Result::Refused;
    snprintf(result.field, sizeof result.field, "%s", field);
  };
  const bool creating = op.is("create");
  if (!readId(creating ? entry["id"] : change["id"], result.id)) return refuse("id");
  result.shown = result.id;
  result.creating = creating;
  if (creating) return create(entry, request, result);
  // What follows an entry that wasn't added is about that one, not about nothing or another with its id.
  bool added = true;
  for (const Result* before = scratch_->results; before != &result; ++before) {
    if (before->id == result.id && before->creating) added = before->word == Result::Saved || before->word == Result::Same;
  }
  if (!added) {
    result.word = Result::Skipped;
    return;
  }

  const bool editing = op.is("edit"), removing = op.is("remove"), putting = op.is("putBack");
  const bool stopping = op.is("stop"), switching = op.is("switch");
  if (!editing && !removing && !putting && !stopping && !switching) return refuse("op");
  const Record is = log_.latest(result.id);
  if (!is.present()) {
    result.word = Result::Unknown;
    return;
  }
  const uint32_t utc = this->utc(request.now);
  const Who& who = request.who;
  if (!who.parent() && !own(is, who, utc)) {
    // All that a helper may do to anybody's entry is end the feed or sleep that's running, or change a feed's side.
    // Otherwise the baby they pick up would stay asleep for ever.
    const bool timing = (stopping || switching) && !is.removed() && isFeedOrSleep(is.kind()) && (who.may >> is.kind() & 1) &&
                        (is.running() || is.value(fieldEditedPhone) == who.phone);
    if (!timing) {
      result.word = is.phone() == who.phone ? Result::Refused : Result::Unknown;
      if (result.word == Result::Refused) return refuse("id");
      result.shown = 0;
      return;
    }
  }
  Draft& now = scratch_->now;
  Draft& base = scratch_->base;
  // A kind or a field from newer firmware: a change made without understanding it could spoil it.
  if (!kinds::byNumber(is.kind()) || !now.copy(is)) return refuse("kind");

  // Sent again because its answer was lost, a change may find that someone has undone it since. A
  // phone that says which version it was looking at then gets a conflict, and nothing is redone.
  int64_t seenRev = 0;
  if (change["base"].present() && (!change["base"].number(seenRev) || seenRev < 1)) return refuse("base");
  auto undone = [&](auto done) {
    bool found = false;
    if (seenRev && seenRev < is.rev()) {
      log_.changes(0, [&](uint32_t, const Record& record, bool) {
        found = record.id() == result.id && record.rev() > seenRev && done(record);
        return !found;
      });
    }
    return found;
  };

  CareLog::Use use = CareLog::Use::Edit;
  Step step = Step::Changed;
  int64_t number;
  if (removing) {
    if (is.removed()) step = Step::Same;
    else if (undone([](const Record& record) { return record.removed(); })) step = Step::Conflict;
    use = CareLog::Use::Removal;
    now.flags |= flagRemoved;
    // The text goes some days after this, so a time that may be wrong isn't stored. The store task adds
    // the right one later.
    if (state_.board().time.quality() >= TimeQuality::Clock) now.set(fieldRemovedAt, utc);
  } else if (putting) {
    if (is.removed() && (is.flags() & flagTextDropped)) return refuse("textDropped");  // Nothing to put back
    if (!is.removed()) step = Step::Same;
    else if (undone([](const Record& record) { return !record.removed(); })) step = Step::Conflict;
    now.flags &= uint8_t(~flagRemoved);
    now.drop(fieldRemovedAt);
  } else if (is.removed()) {
    step = Step::Conflict;
  } else if (stopping) {
    if (!change["end"].number(number) || number < 0 || number > latestTime) return refuse("end");
    step = stopEntry(now, uint32_t(number));
    if (step == Step::Wrong) return refuse("end");
    if (step == Step::Changed && undone([](const Record& record) { return !record.running(); })) step = Step::Conflict;
  } else if (switching) {
    const bool right = change["side"].is("right");
    if (is.kind() != kinds::kindBreast || (!right && !change["side"].is("left"))) return refuse("side");
    if (!change["at"].number(number) || number < 0 || number > latestTime) return refuse("at");
    step = switchSide(now, right, uint32_t(number));
    if (step == Step::Wrong) return refuse("at");
  } else {
    if (!seenRev) return refuse("base");
    Draft& wanted = scratch_->wanted;
    const Record seen = seenRev == is.rev() ? is : log_.version(result.id, uint32_t(seenRev));
    if (seenRev > is.rev() || !seen.present() || !base.copy(seen)) {
      step = Step::Conflict;  // Nothing to compare with, so a person has to.
    } else {
      wanted.copy(seen);
      if (!readEntry(change["set"], wanted, Entered::Change, result.field)) {
        result.word = Result::Refused;
        return;
      }
      const auto had = [&](const Record& record) {
        return scratch_->then.copy(record) && holds(base, wanted, scratch_->then);
      };
      if (!merge(base, wanted, now)) step = Step::Conflict;
      else if (base.copy(is) && sameContent(base, now)) step = Step::Same;
      else if (base.copy(seen) && !had(is) && undone(had)) step = Step::Conflict;
    }
  }
  if (step != Step::Changed) {
    result.word = step == Step::Same ? Result::Same : Result::Conflict;
    return;
  }
  if (!(now.flags & flagRemoved)) {
    if (const uint64_t other = runningBeside(now)) {
      result.word = Result::Running;
      result.shown = other;
      return;
    }
    if ((now.flags & flagRunning) && runningCount_ >= mostRunning(who) && !addRunning(result.id, mostRunning(who))) {
      result.word = Result::Full;
      return;
    }
  }
  now.set(fieldRev, is.rev() + 1);
  if (utc) now.set(fieldEditedAt, utc);
  else now.drop(fieldEditedAt);
  now.set(fieldEditedBy, request.who.person);
  now.set(fieldEditedPhone, request.who.phone);
  result.seq = log_.stage(now, utc, use);
  result.word = result.seq ? Result::Saved : Result::Full;
  if (result.seq && (now.flags & flagRunning)) addRunning(result.id);
}

int Api::allowWriting(const ApiRequest& request, JsonOut& out) const {
  if (log_.readOnly() != CareLog::ReadOnly::No) {
    return apiError(out, 503, "damaged", "Clover can't save new entries. Open the Clover app for details.");
  }
  if (!request.who.parent() && access_.wrote(request.who.phone, request.now) >= Access::wroteMost) {
    return apiError(out, 429, "wait", "Not saved. This phone or key reached its daily limit. Try again later.");
  }
  return 200;
}

int Api::allowBatch(const ApiRequest& request, const Json& list, JsonOut& out) const {
  if (!list.isArray()) return badRequest(out, "Invalid list of changes.");
  const int allowed = allowWriting(request, out);
  if (allowed != 200) return allowed;
  uint8_t count = 0;
  for (Json change = list.first(); change.present(); change = change.next()) {
    if (++count > maxChanges) return apiError(out, 413, "too_many", "Send up to 50 changes at a time.");
  }
  return 200;
}

int Api::commit(const ApiRequest& request, JsonOut& out) {
  digested_ = false;  // The running list may now hold entries that aren't saved.
  const uint32_t bytes = log_.stagedBytes();
  switch (log_.commit()) {
    case CareLog::Saved::Yes: break;
    case CareLog::Saved::Full: return apiError(out, 409, "full", fullSay);
    case CareLog::Saved::No: return notSaved(out);
  }
  access_.wrote(request.who.phone, request.now, bytes);
  return 200;
}

int Api::save(const ApiRequest& request, JsonOut& out) {
  const Json list = request.body["changes"];
  const int allowed = allowBatch(request, list, out);
  if (allowed != 200) return allowed;
  digest(request.now);
  numbers_[0] = numbers_[1] = 0;
  Result* results = scratch_->results;
  uint8_t count = 0;
  for (Json change = list.first(); change.present(); change = change.next()) apply(change, request, results[count++]);
  const int saved = commit(request, out);
  if (saved != 200) return saved;
  const size_t from = out.size();
  const uint32_t utc = this->utc(request.now);
  out.open('{');
  out.key("seq").number(log_.seq());
  out.key("results").open('[');
  for (uint8_t i = 0; i < count; ++i) {
    const Result& result = results[i];
    out.open('{');
    if (result.id) {
      out.key("id");
      writeId(out, result.id);
    }
    out.key("result").text(resultWord[result.word]);
    if (result.word == Result::Saved) out.key("seq").number(result.seq);
    if (result.word == Result::Refused) out.key("field").text(result.field);
    const Record record = result.shown ? log_.latest(result.shown) : Record();
    const bool whole = record.present() && (request.who.parent() || own(record, request.who, utc));
    // A helper isn't told about any entry of the family's but one that `now` would show.
    if (whole || (record.present() && isFeedOrSleep(record.kind()) && request.who.sees(mayCare))) {
      out.key("entry");
      // Fifty changes to one long letter would otherwise answer with fifty letters.
      writeEntry(out, record, 0, !whole ? Detail::Care : out.size() - from < pageBytes ? Detail::Full : Detail::Short);
    }
    out.close('}');
  }
  out.close(']');
  out.close('}');
  return 200;
}

bool Api::endsLater(const Json& entry, const Draft& running) {
  Draft& later = scratch_->then;
  FieldName wrong;
  uint64_t id;
  for (Json one = entry.next(); one.present(); one = one.next()) {
    if (!readId(one["id"], id) || id != running.id || !readKept(one, later, wrong) || later.kind != running.kind) continue;
    if (later.find(fieldRev)->value <= running.find(fieldRev)->value) continue;
    if (!(later.flags & flagRunning) || (later.flags & flagRemoved)) return true;
  }
  return false;
}

bool Api::numberTaken(const Record& record, const Result& now) const {
  const uint32_t number = record.value(kinds::fieldNumber);
  auto takes = [&](const Record& other) {
    return other.present() && other.kind() == record.kind() && other.id() != record.id() &&
           other.value(kinds::fieldNumber) == number;
  };
  bool taken = false;
  log_.all([&](uint32_t, const Record& other) { taken |= takes(other); });
  for (const Result* before = scratch_->results; before != &now && !taken; ++before) {
    if (before->word == Result::Saved) taken = takes(log_.latest(before->id));
  }
  return taken;
}

// One version from a backup. It's added if this Clover has none of that entry, or if it comes next.
// Nothing here is ever changed by it, so the same backup can be sent again from its first line.
void Api::keep(const Json& entry, const ApiRequest& request, Result& result) {
  Draft& given = scratch_->now;
  auto refuse = [&](const char* field) {
    result.word = Result::Refused;
    snprintf(result.field, sizeof result.field, "%s", field);
  };
  result.word = Result::Refused;
  const bool sound = readKept(entry, given, result.field);
  result.id = given.id;
  if (!sound) return;
  const KindSpec* kind = kinds::byNumber(given.kind);
  // Newer firmware may have more kinds with a single entry, whose id is the kind's number.
  const bool single = given.id == given.kind, free = given.id >= kinds::firstFreeId;
  if (kind ? (kind->shape == Shape::Single ? !single : !free) : !single && !free) return refuse("id");
  if (!given.encode(0, scratch_->record, sizeof scratch_->record)) return refuse("entry");  // Too long to store
  const Record version(scratch_->record);
  const uint32_t rev = result.rev = version.rev();

  const Record is = log_.latest(given.id);
  if (is.present()) {
    result.word = Result::Kept;
    result.shown = given.id;
    if (rev <= is.rev()) {
      const Record held = rev == is.rev() ? is : log_.version(given.id, rev);
      if (held.present() && sameVersion(held, version, scratch_->held, scratch_->given)) result.word = Result::Same;
      return;
    }
    // What this Clover has erased doesn't come back from a backup that still has it.
    if (is.removed() && (is.flags() & flagTextDropped) && !(version.flags() & flagTextDropped)) return;
    // Once the two have gone different ways, what follows in the backup isn't about this one. A damaged
    // log can leave a gap in a backup, so a version may skip some if the one before it came with it.
    const Result* before = nullptr;
    for (const Result* one = scratch_->results; one != &result; ++one) {
      if (one->id == given.id && one->word != Result::Refused) before = one;
    }
    const bool together = before && before->rev == is.rev() && before->word != Result::Kept;
    const bool next = rev == is.rev() + 1 && !(before && before->word == Result::Kept);
    if ((!next && !together) || !sameOrigin(is, version)) return;
  }
  if (kind && kind->shape == Shape::Numbered) {
    const bool changed = is.present() && is.value(kinds::fieldNumber) != version.value(kinds::fieldNumber);
    if (changed || numberTaken(version, result)) return refuse("number");
  }

  // A backup may fill the space kept back for removals: the Clover it came from may have been as full.
  CareLog::Use use = CareLog::Use::Removal;
  if (version.running() && !version.removed()) {
    const uint64_t other = runningBeside(given);
    bool room = addRunning(given.id);
    if (!room) {
      dropEnded();
      room = addRunning(given.id);
    }
    if (other || !room) {
      if (!endsLater(entry, given)) {
        result.word = Result::Running;
        result.shown = other;
        return;
      }
      use = CareLog::Use::New;  // So there's surely room for its end too
    }
  }
  result.seq = log_.stage(given, utc(request.now), use);
  result.word = result.seq ? Result::Saved : Result::Full;
}

int Api::restore(const ApiRequest& request, JsonOut& out) {
  const Json list = request.body["entries"];
  const int allowed = allowBatch(request, list, out);
  if (allowed != 200) return allowed;
  digest(request.now);
  Result* results = scratch_->results;
  uint8_t count = 0;
  bool full = false;
  for (Json entry = list.first(); entry.present(); entry = entry.next()) {
    Result& result = results[count++];
    result = Result();
    // After one that didn't fit, a shorter one might. The one left out could then never be added.
    if (full) {
      readId(entry["id"], result.id);
      result.word = Result::Full;
    } else {
      keep(entry, request, result);
      full = result.word == Result::Full;
    }
  }
  const int saved = commit(request, out);
  if (saved != 200) return saved;
  const size_t from = out.size();
  out.open('{');
  out.key("seq").number(log_.seq());
  out.key("results").open('[');
  for (uint8_t i = 0; i < count; ++i) {
    const Result& result = results[i];
    out.open('{');
    if (result.id) {
      out.key("id");
      writeId(out, result.id);
    }
    out.key("result").text(resultWord[result.word]);
    if (result.word == Result::Saved) out.key("seq").number(result.seq);
    if (result.word == Result::Refused) out.key("field").text(result.field);
    // What this Clover has instead
    const bool other = result.shown && (result.word == Result::Kept || result.word == Result::Running);
    const Record record = other ? log_.latest(result.shown) : Record();
    if (record.present()) {
      out.key("entry");
      writeEntry(out, record, 0, out.size() - from < pageBytes ? Detail::Full : Detail::Short);
    }
    out.close('}');
  }
  out.close(']');
  out.close('}');
  return 200;
}

// Starts over, in two calls: the first gives a token, and the second, with it, erases. The store task does
// the slow part, so all this waits for is one small write.
int Api::erase(const ApiRequest& request, JsonOut& out) {
  const Json given = request.body["token"];
  if (!given.present()) {
    Access::makeToken(eraseToken_);
    erasePhone_ = request.who.phone;
    eraseAt_ = request.now;
    out.open('{');
    out.key("token").text(eraseToken_);
    out.key("seconds").number(eraseMs / 1000);
    out.close('}');
    return 200;
  }
  Access::Token token = "";
  const bool whole = given.text(token, sizeof token) && strlen(token) == Access::tokenDigits;
  if (!whole || !eraseToken_[0] || request.who.phone != erasePhone_ || request.now - eraseAt_ >= eraseMs ||
      !sameBytes(reinterpret_cast<const uint8_t*>(token), reinterpret_cast<const uint8_t*>(eraseToken_),
                 Access::tokenDigits)) {
    return apiError(out, 403, "wrong_token", "This request has expired. Start again.");
  }
  if (!log_.startOver(request.who.phone)) return notSaved(out);
  eraseToken_[0] = '\0';
  // If flash won't take this now, the store task asks again before it's done.
  access_.keepOnly(request.who.phone);
  digested_ = false;
  out.open('{');
  out.key("state").text("erasing");
  out.close('}');
  return 200;
}

int Api::roomHistory(const ApiRequest& request, JsonOut& out) {
  const uint32_t step = queryNumber(request.query, "step", 60);
  if (step != 60 && step != 900) return badRequest(out, "The step must be 60 or 900 seconds.");
  const TimeKeeper time = state_.board().time;
  const uint32_t current = time.known() ? time.utc(request.now) : 0;
  uint32_t to = queryNumber(request.query, "to", current);
  if (current && to > current) to = current;
  const uint32_t from = queryNumber(request.query, "from", to > 86400 ? to - 86400 : 0) / step * step;
  uint32_t count = to > from ? (to - from + step - 1) / step : 0;
  const bool more = count > RoomHistory::readMax;
  if (more) count = RoomHistory::readMax;
  room_.read(from, step, uint16_t(count), time, scratch_->points);
  out.open('{');
  out.key("from").number(from);
  out.key("step").number(step);
  for (uint8_t c = 0; c < roomColumns; ++c) {
    const RoomColumn& column = roomColumn[c];
    out.key(column.name).open('[');
    for (uint32_t i = 0; i < count; ++i) {
      float value;
      if (scratch_->points[i].get(c, value)) out.number(lroundf(value * (column.decimals ? 10 : 1)), column.decimals);
      else out.null();
    }
    out.close(']');
  }
  out.key("next");
  if (more) out.number(from + count * step);
  else out.null();
  out.close('}');
  return 200;
}

int Api::settings(JsonOut& out) const {
  const Settings::Values values = settings_.values();
  out.open('{');
  writeZone(out, values);
  for (uint8_t i = 0; i < settingCount; ++i) {
    const SettingSpec& spec = Settings::spec(i);
    out.key(spec.name);
    if (spec.choices) writeChoice(out, uint32_t(values.number[i]), spec.choices);
    else out.number(values.number[i], spec.decimals);
  }
  out.close('}');
  return 200;
}

namespace {

bool readZone(const Json& zone, Settings::Values& values) {
  return zone["name"].text(values.zoneName, sizeof values.zoneName) &&
         zone["rule"].text(values.zoneRule, sizeof values.zoneRule);
}

int wrongSetting(JsonOut& out, const char* name) {
  char say[80];
  snprintf(say, sizeof say, "Invalid value for %s.", name);
  return badRequest(out, say);
}

}  // namespace

// All of what was sent, or none of it.
int Api::change(const ApiRequest& request, JsonOut& out) {
  Settings::Values values = settings_.values();
  for (Json member = request.body.first(); member.present(); member = member.next()) {
    char name[32] = "";
    member.key(name, sizeof name);
    if (strcmp(name, "zone") == 0) {
      if (!readZone(member, values)) return wrongSetting(out, "zone");
      continue;
    }
    bool taken = false;
    for (uint8_t i = 0; i < settingCount && !taken; ++i) {
      const SettingSpec& spec = Settings::spec(i);
      if (strcmp(spec.name, name) != 0) continue;
      char word[16];
      if (spec.choices) {
        const int place = member.text(word, sizeof word) ? placeOf(word, spec.choices) : -1;
        values.number[i] = place;
        taken = place >= 0;
      } else {
        taken = member.number(values.number[i], spec.decimals);
      }
      if (!taken) return wrongSetting(out, spec.name);
    }
    if (!taken) return badRequest(out, "Unknown setting.");
  }
  if (const char* wrong = Settings::wrong(values)) return wrongSetting(out, wrong);
  if (!settings_.save(values)) return notSaved(out);
  return settings(out);
}

int Api::clock(const ApiRequest& request, JsonOut& out) {
  const Json time = request.body["utc"], zone = request.body["zone"];
  int64_t utc = 0;
  if (time.present() && (!time.number(utc) || utc < earliestTime || utc > latestTime)) {
    return badRequest(out, "Invalid time.");
  }
  if (zone.present()) {
    Settings::Values values = settings_.values();
    if (!readZone(zone, values) || Settings::wrong(values)) return wrongSetting(out, "zone");
    if (!settings_.save(values)) return notSaved(out);
  }
  if (utc) {
    std::lock_guard<std::mutex> hold(clockLock_);
    clockWaiting_ = true;
    clockUtc_ = uint32_t(utc);
    clockAt_ = request.now;
  }
  out.open('{');
  out.key("timeQuality");  // Before this one: a better source is kept.
  writeChoice(out, uint32_t(state_.board().time.quality()), timeQualityChoices);
  out.close('}');
  return 200;
}

// The home network, the last try of a new one, and the hotspot. No password is ever in it.
int Api::wifi(JsonOut& out) const {
  const WifiReport report = wifi_.report();
  out.open('{');
  out.key("network");
  if (report.saved) {
    out.open('{');
    writeSsid(out, report.ssid);
    out.key("connected").flag(report.connected);
    out.key("signal");
    if (report.connected) out.number(report.signal);
    else out.null();
    out.key("address");
    if (report.connected && report.address[0]) out.text(report.address);
    else out.null();
    out.close('}');
  } else {
    out.null();
  }
  out.key("try");
  if (report.trial != Trial::None) {
    out.open('{');
    writeSsid(out, report.tried);
    out.key("result").text(trialWord(report.trial));
    out.close('}');
  } else {
    out.null();
  }
  out.key("hotspot");
  if (report.hotspot) {
    out.open('{');
    out.key("held").flag(report.hold != 0);
    out.key("left");  // Seconds, or null with no limit
    if (report.hotspotLeftMs) out.number((report.hotspotLeftMs + 999) / 1000);
    else out.null();
    out.close('}');
  } else {
    out.null();
  }
  out.close('}');
  return 200;
}

// The last scan. Asking starts a new one if it's old, so a page asks again while `scanning` is true.
int Api::networks(const ApiRequest& request, JsonOut& out) {
  const NearbyList list = wifi_.nearby();
  WifiReport report = wifi_.report();
  const bool old = !list.scanned || since(list.at, request.now) >= scanEveryMs;
  if (old && !report.scanning && report.trial != Trial::Running) {
    wifi_.scan();
    report.scanning = true;
  }
  out.open('{');
  out.key("scanning").flag(report.scanning);
  out.key("age");
  if (list.scanned) out.number(since(list.at, request.now) / 1000);
  else out.null();
  out.key("networks").open('[');
  for (uint8_t i = 0; i < list.count; ++i) {
    out.open('{');
    writeSsid(out, list.network[i].ssid);
    out.key("signal").number(list.network[i].rssi);
    out.key("open").flag(list.network[i].open);
    out.close('}');
  }
  out.close(']');
  out.close('}');
  return 200;
}

// Tries a network. The old one stays saved until this one has joined.
int Api::useNetwork(const ApiRequest& request, JsonOut& out) {
  const Json name = request.body["ssid"], bytes = request.body["bytes"], secret = request.body["password"];
  Ssid ssid = "";
  WifiPassword password = "";
  size_t size = 0;
  const bool named = bytes.present() ? bytes.base64(reinterpret_cast<uint8_t*>(ssid), ssidMax, size)
                                     : name.text(ssid, sizeof ssid, &size);
  // A zero byte would end the name early, and the radio can't join one.
  if (!named || strlen(ssid) != size || !size) return badRequest(out, "The network name must be 1 to 32 characters.");
  if (secret.present() && !secret.isNull() && !secret.text(password, sizeof password)) {
    return badRequest(out, "The password must be 8 to 63 characters.");
  }
  const bool wrong = wifiProblem(ssid, password) != nullptr;
  if (!wrong) wifi_.join(ssid, password);
  memset(password, 0, sizeof password);
  if (wrong) return badRequest(out, "The password must be 8 to 63 characters.");
  return wifi(out);
}

// A cookie belongs to one address, so the setup page can't sign in a phone for home Wi-Fi. It hands over
// a code instead.
int Api::handover(const ApiRequest& request, JsonOut& out) {
  if (!request.hotspot) return apiError(out, 403, "not_allowed", "This needs a connection to Clover's own Wi-Fi.");
  const uint32_t hold = wifi_.report().hold;
  Access::Code code;
  uint32_t left = 0;
  if (access_.handover(hold, hasEntries(), request.now, code, left) != Access::Outcome::Done) {
    return hold ? apiError(out, 403, "hold_button", "This code was already used. For a new one, hold Clover's button for 10 seconds.")
                : holdButton(out);
  }
  out.open('{');
  writeCode(out, code);
  out.key("left").number(left / 1000);
  out.close('}');
  return 200;
}

// A code for one phone, and the link that lets it in
void Api::writeCode(JsonOut& out, const char* code) const {
  char link[64];
  snprintf(link, sizeof link, "http://%s.local/#join=%s", fittings_.values().hostname, code);
  out.key("code").text(code);
  out.key("link").text(link);
}

// The main loop saves everything first, then restarts.
int Api::restart(const ApiRequest& request, JsonOut& out) {
  {
    std::lock_guard<std::mutex> hold(clockLock_);
    if (!restartWaiting_) restartAt_ = request.now + replyMs;
    restartWaiting_ = true;
  }
  out.open('{');
  out.key("restarting").flag(true);
  out.close('}');
  return 200;
}

namespace {

constexpr const char* flowerName[lights::maxFlowers] = {"left", "right"};

// Which flower or flowers: both, unless it says. 0 if there's no such flower.
uint8_t readFlowers(const Json& json, uint8_t count) {
  if (!json.present() || json.is("both")) return lights::bothFlowers;
  for (uint8_t i = 0; i < count; ++i) {
    if (json.is(flowerName[i])) return uint8_t(1 << i);
  }
  return 0;
}

// [r, g, b, w], each 0 to 255, and not all of them 0
bool readColour(const Json& json, lights::Rgbw& out) {
  if (!json.isArray()) return false;
  uint8_t part[4];
  uint8_t count = 0;
  for (Json one = json.first(); one.present(); one = one.next()) {
    int64_t value;
    if (count == 4 || !one.number(value) || value < 0 || value > 255) return false;
    part[count++] = uint8_t(value);
  }
  if (count != 4) return false;
  out = {part[0], part[1], part[2], part[3]};
  return !out.dark();
}

bool readWithin(const Json& json, int64_t least, int64_t most, int64_t& out) {
  return json.number(out) && out >= least && out <= most;
}

bool readLevel(const Json& json, uint8_t& out) {
  int64_t level;
  if (!readWithin(json, lights::Scenes::leastLevel, 100, level)) return false;
  out = uint8_t(level);
  return true;
}

}  // namespace

void Api::writeLights(JsonOut& out, uint32_t now) const {
  const lights::LightsView view = scenes_.view(now);
  out.open('{');
  out.key("flowers").open('{');
  for (uint8_t i = 0; i < view.count; ++i) {
    const lights::FlowerView& flower = view.flower[i];
    out.key(flowerName[i]).open('{');
    out.key("scene");
    writeChoice(out, uint32_t(flower.scene), lights::sceneChoices);
    out.key("colour").open('[');
    for (uint8_t part : {flower.colour.r, flower.colour.g, flower.colour.b, flower.colour.w}) out.number(part);
    out.close(']');
    out.key("level").number(flower.level);
    out.key("offInSeconds");
    if (flower.timed) out.number((flower.offInMs + 999) / 1000);
    else out.null();
    out.key("showing").number(flower.showing);
    if (flower.cue || flower.feeding) out.key("why").text(flower.cue ? "cue" : "feeding");
    out.close('}');
  }
  out.close('}');
  out.key("limitedBy");
  if (view.capped) out.text(view.supplyWeak ? "supply" : "cap");
  else if (view.nightLimited) out.text("night");
  else out.null();
  out.close('}');
}

int Api::lights(const ApiRequest& request, JsonOut& out) {
  if (request.post) {
    lights::Change change;
    for (Json member = request.body.first(); member.present(); member = member.next()) {
      char name[16] = "";
      member.key(name, sizeof name);
      int64_t minutes = 0;
      if (strcmp(name, "flower") == 0) {
        change.flowers = readFlowers(member, scenes_.flowers());
        if (!change.flowers) return badRequest(out, "Unknown flower.");
      } else if (strcmp(name, "scene") == 0) {
        char word[16];
        const int place = member.text(word, sizeof word) ? placeOf(word, lights::sceneChoices) : -1;
        if (place < 0) return badRequest(out, "Unknown scene.");
        change.hasScene = true;
        change.scene = lights::Scene(place);
      } else if (strcmp(name, "colour") == 0) {
        if (!readColour(member, change.colour)) return badRequest(out, "Invalid color.");
        change.hasColour = true;
      } else if (strcmp(name, "level") == 0) {
        if (!readLevel(member, change.level)) return badRequest(out, "The level must be 10 to 100.");
        change.hasLevel = true;
      } else if (strcmp(name, "offInMinutes") == 0) {
        if (!member.isNull() && !readWithin(member, 1, 720, minutes)) {
          return badRequest(out, "The timer must be 1 to 720 minutes.");
        }
        change.hasTimer = true;
        change.offInMs = uint32_t(minutes) * 60000;
      } else {
        return badRequest(out, "Unknown light setting.");
      }
    }
    scenes_.change(change, request.now);
  }
  writeLights(out, request.now);
  return 200;
}

// A colour for a few seconds, such as for a heart that has arrived. Not at night, unless it's asked to:
// whoever sends one can't know who is asleep.
int Api::cue(const ApiRequest& request, JsonOut& out) {
  const Json& body = request.body;
  const uint8_t flowers = readFlowers(body["flower"], scenes_.flowers());
  lights::Rgbw colour;
  uint8_t level = 60;
  int64_t seconds = 4;
  if (!flowers) return badRequest(out, "Unknown flower.");
  if (!readColour(body["colour"], colour)) return badRequest(out, "Invalid color.");
  if (body["level"].present() && !readLevel(body["level"], level)) return badRequest(out, "The level must be 10 to 100.");
  if (body["seconds"].present() && !readWithin(body["seconds"], 1, 10, seconds)) {
    return badRequest(out, "The cue must be 1 to 10 seconds.");
  }
  const char* night = state_.board().night;
  const bool shown = !night || body["atNight"].isTrue();
  if (shown) scenes_.cue(flowers, colour, level, uint32_t(seconds) * 1000, request.now);
  out.open('{');
  out.key("shown").flag(shown);
  if (!shown) out.key("why").text(night);
  out.close('}');
  return 200;
}

int Api::health(const ApiRequest& request, JsonOut& out) const {
  const Readings room = state_.snapshot();
  const BoardReport board = state_.board();
  out.open('{');
  out.key("version").text(version);
  out.key("upSeconds").number(request.now / 1000);
  out.key("restartReason").text(board.resetReason);
  out.key("slowestLoopMicros").number(board.slowestLoopMicros);
  out.key("timeQuality");
  writeChoice(out, uint32_t(board.time.quality()), timeQualityChoices);
  out.key("parts").open('{');
  for (uint8_t i = 0; i < sensorPartCount; ++i) {
    out.key(partName[i]).open('{');
    out.key("state").text(partStateName(room.parts[i].state));
    out.key("errors").number(room.parts[i].errors);
    out.close('}');
  }
  out.close('}');
  out.key("power").open('{');
  out.key("millivolts").number(board.supplyMillivolts);
  out.key("lightCapPercent").number(board.capPercent);
  out.close('}');
  out.key("wifi").open('{');
  out.key("address");
  if (board.address[0]) out.text(board.address);
  else out.null();
  out.key("signalDbm");
  if (board.wifiSignal) out.number(board.wifiSignal);
  else out.null();
  out.close('}');
  constexpr const char* logState[] = {"starting", "ready", "damaged", "erasing"};
  constexpr const char* readOnly[] = {"no", "newer", "unreadable"};
  out.key("storage").open('{');
  out.key("state").text(logState[uint8_t(log_.state())]);
  out.key("readOnly").text(readOnly[uint8_t(log_.readOnly())]);
  out.key("entries").number(log_.entries());
  out.key("used").number(log_.usedBytes());
  out.key("total").number(log_.roomBytes());
  out.key("badBytes").number(log_.badBytes());
  out.key("lostFiles").number(log_.lostFiles());
  out.key("missing").number(log_.missing());
  out.key("flashUsed").number(task_.usedBytes());
  out.key("flashTotal").number(flash_.totalBytes());
  out.close('}');
  out.key("memory").open('{');
  out.key("free").number(ESP.getFreeHeap());
  out.key("freePsram").number(ESP.getFreePsram());
  out.close('}');
  out.close('}');
  return 200;
}

void Api::cable(const char* line, uint32_t now, Buffer& reply) {
  char path[24] = "";
  const size_t length = strcspn(line, " ");
  if (length < sizeof path && soundUtf8(line, length)) memcpy(path, line, length);
  const char* json = line + length + strspn(line + length, " ");
  ApiRequest request;
  request.path = path;
  request.now = now;
  request.post = *json;
  request.body = Json::parse(json, strlen(json));
  JsonOut out(reply);
  out.open('{');
  out.key("api").text(path);
  out.key("reply");
  const bool sound = !request.post || request.body.isObject();
  const int status = sound ? overCable(request, out) : badRequest(out, "Invalid JSON.");
  out.key("status").number(status);
  out.close('}');
  reply.append("\n");
}

int Api::overCable(const ApiRequest& request, JsonOut& out) {
  auto is = [&](const char* path, bool post) { return request.post == post && strcmp(request.path, path) == 0; };
  if (is("hello", false)) return hello(request, out);
  if (is("device", false)) return device(out);
  if (is("device", true)) return tell(request, out);
  if (is("wifi", false)) return wifi(out);
  if (is("wifi", true)) return useNetwork(request, out);
  if (is("wifi/networks", false)) return networks(request, out);
  if (is("code", false)) return code(out);
  if (is("lights/cue", true)) return cue(request, out);
  if (is("restart", true)) return restart(request, out);
  if (is("keep", true)) return keep(out);
  return notFound(out);
}

// Ends the trial of a new firmware, if one is on, so a restart doesn't bring back the one before.
int Api::keep(JsonOut& out) {
  keepAsked_ = true;
  out.open('{');
  out.key("kept").flag(true);
  out.close('}');
  return 200;
}

// What this board goes by from its next start, in the form of device.example.json. It has the hotspot's password, so
// it's only ever for the cable.
int Api::device(JsonOut& out) const {
  const Fittings::Values& told = fittings_.next();
  const Settings::Values values = settings_.values();
  out.open('{');
  out.key("lights").open('{');
  Fittings::write(out, told.lights);
  out.key("nightLimitPercent").number(values[Setting::NightLimitPercent]);
  out.close('}');
  out.key("room").open('{');
  out.key("darkLux").number(values[Setting::DarkLux], 1);
  out.key("lightLux").number(values[Setting::LightLux], 1);
  out.key("temperatureOffsetC").number(values[Setting::TemperatureOffsetC], 1);
  out.close('}');
  out.key("time").open('{');
  out.key("timezone").text(values.zoneRule);
  const unsigned from = unsigned(values[Setting::QuietStartMinute]), to = unsigned(values[Setting::QuietEndMinute]);
  char quiet[24];
  snprintf(quiet, sizeof quiet, "%02u:%02u-%02u:%02u", from / 60, from % 60, to / 60, to % 60);
  out.key("quietHours").text(quiet);
  out.close('}');
  out.key("network").open('{');
  out.key("hostname").text(told.hostname);
  out.key("hotspotName").text(told.hotspotName);
  out.key("hotspotPassword").text(told.hotspotPassword);
  out.close('}');
  // False until somebody has said which lights it has, or that it has none
  out.key("lightsKnown").flag(told.lightsTold || told.lights.plateCount);
  out.key("restart").flag(fittings_.waiting());  // Some of this waits for one.
  out.close('}');
  return 200;
}

namespace {

// Those of device.example.json's values that a parent can change in the app too
bool takeSetting(const char* section, const char* name, const Json& value, Settings::Values& values) {
  auto is = [&](const char* in, const char* what) { return strcmp(section, in) == 0 && strcmp(name, what) == 0; };
  if (is("lights", "nightLimitPercent")) return value.number(values[Setting::NightLimitPercent]);
  if (is("room", "darkLux")) return value.number(values[Setting::DarkLux], 1);
  if (is("room", "lightLux")) return value.number(values[Setting::LightLux], 1);
  if (is("room", "temperatureOffsetC")) return value.number(values[Setting::TemperatureOffsetC], 1);
  if (is("time", "timezone")) {
    values.zoneName[0] = '\0';  // The rule alone doesn't say.
    return value.text(values.zoneRule, sizeof values.zoneRule);
  }
  char text[12];
  unsigned from, fromMinute, to, toMinute;
  if (!is("time", "quietHours") || !value.text(text, sizeof text) || strlen(text) != 11 ||
      sscanf(text, "%2u:%2u-%2u:%2u", &from, &fromMinute, &to, &toMinute) != 4 || fromMinute > 59 || toMinute > 59) {
    return false;
  }
  values[Setting::QuietStartMinute] = from * 60 + fromMinute;
  values[Setting::QuietEndMinute] = to * 60 + toMinute;
  return true;
}

}  // namespace

// Any part of device.example.json. All of what was sent is stored, or none of it. `"lights": null` forgets what this
// board was told of its lights, so it has the build's again.
int Api::tell(const ApiRequest& request, JsonOut& out) {
  Fittings::Values told = fittings_.next();
  Settings::Values values = settings_.values();
  bool settings = false;
  for (Json section = request.body.first(); section.present(); section = section.next()) {
    char in[16] = "", name[24] = "", both[48];
    section.key(in, sizeof in);
    if (section.isNull() && strcmp(in, "lights") == 0) {
      told.lights = Fittings::defaults().lights;
      told.lightsTold = false;
    } else if (!section.isObject()) {
      return wrongSetting(out, in);
    }
    for (Json value = section.first(); value.present(); value = value.next()) {
      value.key(name, sizeof name);
      if (Fittings::take(in, name, value, told)) continue;
      snprintf(both, sizeof both, "%s.%s", in, name);
      if (!takeSetting(in, name, value, values)) return wrongSetting(out, both);
      settings = true;
    }
  }
  if (const char* wrong = Settings::wrong(values)) return wrongSetting(out, wrong);
  if (!fittings_.save(told) || (settings && !settings_.saveInLoop(values))) return notSaved(out);
  return device(out);
}

// The setup code for the first phone, as `join` prints it
int Api::code(JsonOut& out) const {
  const int ready = logReady(out);
  if (ready != 200) return ready;
  Access::Code code;
  if (!access_.setupCode(hasEntries(), code)) {
    return access_.state(hasEntries()) == Access::State::Recovery
               ? holdButton(out)
               : apiError(out, 409, "joined", "A phone has already joined. A parent's phone can add others.");
  }
  out.open('{');
  writeCode(out, code);
  out.close('}');
  return 200;
}

}  // namespace clover
