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

namespace clover {

namespace {

constexpr const char* resultWord[] = {"saved", "same", "conflict", "running", "refused", "unknown", "full", "skipped"};
constexpr const char* lastName[] = {"feed", "diaper", "sleep", "pump"};
constexpr const char* partName[sensorPartCount] = {"pod", "voc", "light", "clock"};

int notFound(JsonOut& out) { return apiError(out, 404, "not_found", "There's nothing here."); }
int badRequest(JsonOut& out, const char* say) { return apiError(out, 400, "bad_request", say); }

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

// Kinds that can't run at the same time for the same child share a group.
uint8_t runningGroup(uint8_t kind) {
  switch (kind) {
    case kinds::kindBreast:
    case kinds::kindBottle:
    case kinds::kindTube: return 1;
    case kinds::kindSleep: return 2;
    case kinds::kindPump: return 3;
  }
  return 0;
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

bool Api::begin() {
  void* room = heap_caps_malloc(sizeof(Scratch), MALLOC_CAP_SPIRAM);
  if (room) scratch_ = new (room) Scratch();
  return scratch_ != nullptr;
}

bool Api::hasEntries() const {
  return log_.entries() || log_.badBytes() || log_.lostFiles() || log_.readOnly() != CareLog::ReadOnly::No;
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

int Api::allow(const ApiRequest& request, JsonOut& out) const {
  if (strcmp(request.path, "hello") == 0 || strcmp(request.path, "join") == 0) return 200;
  if (request.who.role == Role::None) return apiError(out, 401, "not_joined", "This phone hasn't joined Clover.");
  // Helpers and keys come with their own short list of routes. Until then they get none.
  if (request.who.role != Role::Parent) return apiError(out, 403, "not_allowed", "Only a parent's phone can do that.");
  return 200;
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
  if (is("room/history", false)) return roomHistory(request, out);

  // The rest needs the family's log.
  const bool one = !request.post && strncmp(request.path, "entries/", 8) == 0;
  if (!one && !is("join", true) && !is("now", false) && !is("changes", false) && !is("changes", true) &&
      !is("entries", false)) {
    return notFound(out);
  }
  switch (log_.state()) {
    case CareLog::State::Loading: return apiError(out, 503, "starting", "Clover is starting. Try again in a moment.");
    case CareLog::State::Failed: return apiError(out, 503, "damaged", "Clover can't read its storage.");
    case CareLog::State::Ready: break;
  }
  if (is("join", true)) return join(request, out, token);
  std::lock_guard<std::mutex> hold(log_.lock());
  if (is("now", false)) return now(request, out);
  if (is("changes", false)) return changes(request, out);
  if (is("changes", true)) return save(request, out);
  if (is("entries", false)) return entries(request, out);
  char text[17] = "";
  uint64_t id;
  if (strlen(request.path + 8) == 24 && strcmp(request.path + 24, "/history") == 0) memcpy(text, request.path + 8, 16);
  return readId(text, id) ? history(id, request, out) : notFound(out);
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
  out.key("storeId");
  if (ready) writeId(out, log_.storeId());
  else out.null();
  out.key("state").text(!ready ? "starting" : log_.readOnly() == CareLog::ReadOnly::No ? "ready" : "damaged");
  out.key("claimed");
  if (ready) out.flag(access_.state(hasEntries()) != Access::State::Open);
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
    out.close('}');
  }
  out.close('}');
  return 200;
}

// Only the first phone, with the setup code. Letting others in by approval comes with the next step.
int Api::join(const ApiRequest& request, JsonOut& out, Access::Token& token) {
  char code[16] = "";
  request.body["code"].text(code, sizeof code);
  Who who;
  switch (access_.claim(code, hasEntries(), request.now, token, who)) {
    case Access::Claim::Joined: break;
    case Access::Claim::Closed:
      if (access_.state(hasEntries()) == Access::State::Recovery) {
        return apiError(out, 403, "not_allowed", "This Clover has a family's log but no phone it knows. It can't be claimed again.");
      }
      return apiError(out, 403, "not_allowed", "This Clover already has its phone.");
    case Access::Claim::WrongCode: return apiError(out, 403, "not_allowed", "That isn't the setup code.");
    case Access::Claim::Wait: return apiError(out, 429, "wait", "Too many wrong codes. Wait a minute.");
    case Access::Claim::NotSaved: return apiError(out, 507, "not_saved", "Clover couldn't save that. Try again.");
  }
  out.open('{');
  out.key("role").text(roleWord(who.role));
  out.key("person").number(who.person);
  out.key("phone").number(who.phone);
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
  uint32_t at[lastCount] = {};
  for (uint64_t& id : last_) id = 0;
  log_.all([&](uint32_t, const Record& record) {
    if (record.removed()) return;
    if (record.running()) addRunning(record.id());
    LastOf of;
    switch (runningGroup(record.kind())) {
      case 1: of = LastFeed; break;
      case 2: of = LastSleep; break;
      case 3: of = LastPump; break;
      default:
        if (record.kind() != kinds::kindDiaper) return;
        of = LastDiaper;
    }
    if (utc && record.at() > utc + aheadSeconds) {
      digestUntil_ = std::min(digestUntil_, record.at() - aheadSeconds);
      return;
    }
    if (record.at() < at[of]) return;
    at[of] = record.at();
    last_[of] = record.id();
  });
}

bool Api::addRunning(uint64_t id) {
  for (uint8_t i = 0; i < runningCount_; ++i) {
    if (scratch_->running[i] == id) return true;
  }
  if (runningCount_ == maxRunning) return false;
  scratch_->running[runningCount_++] = id;
  return true;
}

int Api::now(const ApiRequest& request, JsonOut& out) {
  digest(request.now);
  const Readings room = state_.snapshot();
  const BoardReport board = state_.board();
  auto reading = [&](const char* name, const Reading& r, int decimals) {
    const bool missing = r.quality == Quality::Missing;
    out.key(name).open('{');
    out.key("value");
    if (missing) out.null();
    else out.number(lroundf(r.value * (decimals ? 10 : 1)), decimals);
    out.key("quality").text(qualityWord(r.quality));
    out.key("age");
    if (missing) out.null();
    else out.number((request.now - r.at) / 1000);
    out.close('}');
  };
  out.open('{');
  out.key("seq").number(log_.seq());
  out.key("utc");
  if (board.time.known()) out.number(board.time.utc(request.now));
  else out.null();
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
  out.key("running").open('[');
  for (uint8_t i = 0; i < runningCount_; ++i) writeEntry(out, log_.latest(scratch_->running[i]), 0, Detail::Short);
  out.close(']');
  out.key("last").open('{');
  for (uint8_t i = 0; i < lastCount; ++i) {
    out.key(lastName[i]);
    if (last_[i]) writeEntry(out, log_.latest(last_[i]), 0, Detail::Short);
    else out.null();
  }
  out.close('}');
  out.key("night").open('{');
  out.key("on").flag(board.night);
  if (board.night) out.key("why").text(board.night);
  out.close('}');
  out.key("entries").number(log_.entries());
  out.key("storage").open('{');
  out.key("used").number(log_.usedBytes());
  out.key("total").number(log_.roomBytes());
  out.close('}');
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
  if (!log_.latest(id).present()) return apiError(out, 404, "not_found", "That entry isn't on Clover.");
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

// A search, newest first. Only the newest few that match are kept while the whole log is looked at.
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
    if (!kind) return badRequest(out, "There's no such kind of entry.");
  }
  const uint32_t child = queryNumber(request.query, "child", 0);
  if (queryAt(request.query, "child") && (child < 1 || child > maxChildren)) {
    return badRequest(out, "There's no such child.");
  }
  const uint32_t children = child ? 1u << (child - 1) : UINT32_MAX;
  char* text = scratch_->text;
  text[0] = '\0';
  if (queryAt(request.query, "text") && !queryText(request.query, "text", text, sizeof scratch_->text)) {
    return badRequest(out, "That search is too long.");
  }
  const size_t textSize = strlen(text);
  uint32_t beforeAt = 0;
  uint64_t beforeId = 0;
  const bool before = queryAt(request.query, "before");
  if (before) {
    const bool fits = queryText(request.query, "before", word, sizeof word);
    char* dash = fits ? strchr(word, '-') : nullptr;
    if (!dash || !readId(dash + 1, beforeId)) return badRequest(out, "That page isn't there.");
    beforeAt = uint32_t(strtoul(word, nullptr, 10));
  }

  Found* found = scratch_->found;
  uint32_t count = 0;
  bool more = false;
  auto newer = [](const Found& a, const Found& b) {
    return a.at != b.at ? a.at > b.at : a.record.id() > b.record.id();
  };
  log_.all([&](uint32_t seq, const Record& record) {
    const uint32_t at = record.at();
    if (record.removed() || at < from || at > to || (kind && record.kind() != kind)) return;
    if (!(record.value(fieldChildren, 1) & children)) return;
    if (before && (at > beforeAt || (at == beforeAt && record.id() >= beforeId))) return;
    if (textSize && !says(record, text, textSize)) return;
    const Found one = {at, seq, record};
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
  const uint8_t group = runningGroup(entry.kind);
  if (!group || !(entry.flags & flagRunning)) return 0;
  const Field* children = entry.find(fieldChildren);
  const uint32_t mine = children ? children->value : 1;
  for (uint8_t i = 0; i < runningCount_; ++i) {
    const uint64_t id = scratch_->running[i];
    if (id == entry.id) continue;
    const Record other = log_.latest(id);  // As this batch has it
    if (!other.running() || other.removed() || runningGroup(other.kind()) != group) continue;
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
  const KindSpec& kind = *kinds::byNumber(now.kind);
  if (kind.shape == Shape::Single ? id != kind.number : id < kinds::firstFreeId) return refuse("id");

  const Record is = log_.latest(id);
  if (is.present()) {
    // The same thing sent twice because the first answer was lost, or another entry with its id.
    const Record first = is.rev() == 1 ? is : log_.version(id, 1);
    const bool same = first.present() && scratch_->base.copy(first) && sameEntry(scratch_->base, now);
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
  if ((now.flags & flagRunning) && runningCount_ == maxRunning) {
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

  const uint32_t utc = this->utc(request.now);
  CareLog::Use use = CareLog::Use::Edit;
  Step step = Step::Changed;
  int64_t number;
  if (removing) {
    if (is.removed()) step = Step::Same;
    else if (undone([](const Record& record) { return record.removed(); })) step = Step::Conflict;
    use = CareLog::Use::Removal;
    now.flags |= flagRemoved;
    if (utc) now.set(fieldRemovedAt, utc);
  } else if (putting) {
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
      if (!merge(base, wanted, now)) step = Step::Conflict;
      else if (base.copy(is) && sameContent(base, now)) step = Step::Same;
      else if (base.copy(seen) && undone([&](const Record& record) {
                 return scratch_->then.copy(record) && holds(base, wanted, scratch_->then);
               })) {
        step = Step::Conflict;
      }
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
    if ((now.flags & flagRunning) && runningCount_ == maxRunning && !addRunning(result.id)) {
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

int Api::save(const ApiRequest& request, JsonOut& out) {
  const Json list = request.body["changes"];
  if (!list.isArray()) return badRequest(out, "That wasn't a list of changes.");
  if (log_.readOnly() != CareLog::ReadOnly::No) {
    return apiError(out, 503, "damaged", "Clover can show its log but can't add to it. See its health page.");
  }
  uint8_t count = 0;
  for (Json change = list.first(); change.present(); change = change.next()) {
    if (++count > maxChanges) return apiError(out, 413, "too_many", "Send at most 50 changes.");
  }
  digest(request.now);
  numbers_[0] = numbers_[1] = 0;
  Result* results = scratch_->results;
  count = 0;
  for (Json change = list.first(); change.present(); change = change.next()) apply(change, request, results[count++]);
  digested_ = false;  // The running list may now hold entries that aren't saved.
  switch (log_.commit()) {
    case CareLog::Saved::Yes: break;
    case CareLog::Saved::Full: return apiError(out, 409, "full", "Clover is full. It's still on this phone.");
    case CareLog::Saved::No:
      return apiError(out, 507, "not_saved", "Clover couldn't save that. It's still on this phone.");
  }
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
    const Record record = result.shown ? log_.latest(result.shown) : Record();
    if (record.present()) {
      out.key("entry");
      // Fifty changes to one long letter would otherwise answer with fifty letters.
      writeEntry(out, record, 0, out.size() - from < pageBytes ? Detail::Full : Detail::Short);
    }
    out.close('}');
  }
  out.close(']');
  out.close('}');
  return 200;
}

int Api::roomHistory(const ApiRequest& request, JsonOut& out) {
  const uint32_t step = queryNumber(request.query, "step", 60);
  if (step != 60 && step != 900) return badRequest(out, "A step is 60 or 900 seconds.");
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
  out.key("zone").open('{');
  out.key("name").text(values.zoneName);
  out.key("rule").text(values.zoneRule);
  out.close('}');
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
  snprintf(say, sizeof say, "That can't be used for \"%s\".", name);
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
    if (!taken) return badRequest(out, "There's no such setting.");
  }
  if (const char* wrong = Settings::wrong(values)) return wrongSetting(out, wrong);
  if (!settings_.save(values)) return apiError(out, 507, "not_saved", "Clover couldn't save that. Try again.");
  return settings(out);
}

int Api::clock(const ApiRequest& request, JsonOut& out) {
  const Json time = request.body["utc"], zone = request.body["zone"];
  int64_t utc = 0;
  if (time.present() && (!time.number(utc) || utc < earliestTime || utc > latestTime)) {
    return badRequest(out, "That isn't a time.");
  }
  if (zone.present()) {
    Settings::Values values = settings_.values();
    if (!readZone(zone, values) || Settings::wrong(values)) return wrongSetting(out, "zone");
    if (!settings_.save(values)) return apiError(out, 507, "not_saved", "Clover couldn't save that. Try again.");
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
  constexpr const char* logState[] = {"starting", "ready", "damaged"};
  constexpr const char* readOnly[] = {"no", "newer", "unreadable"};
  out.key("storage").open('{');
  out.key("state").text(logState[uint8_t(log_.state())]);
  out.key("readOnly").text(readOnly[uint8_t(log_.readOnly())]);
  out.key("entries").number(log_.entries());
  out.key("used").number(log_.usedBytes());
  out.key("total").number(log_.roomBytes());
  out.key("badBytes").number(log_.badBytes());
  out.key("lostFiles").number(log_.lostFiles());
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

}  // namespace clover
