#include "Entries.h"
#include <esp_heap_caps.h>
#include <stdio.h>
#include <string.h>
#include <initializer_list>
#include "../store/Sides.h"

namespace clover {

namespace {

constexpr size_t shortText = 60;  // Bytes of each text in a summary

constexpr FieldSpec noteSpec = {fieldNote, "note", FieldType::Text, 960, 0, nullptr};
constexpr FieldSpec childSpec = {fieldChildren, "child", FieldType::Children, 255, 0, nullptr};

const char* pastChoice(const char* p) {
  p = strchr(p, '|');
  return p ? p + 1 : nullptr;
}

uint32_t choiceCount(const char* choices) {
  uint32_t count = 0;
  for (const char* p = choices; p; p = pastChoice(p)) ++count;
  return count;
}

bool sidesOf(const Draft& entry, Sides& out) {
  out.count = 0;
  const Field* field = entry.kind == kinds::kindBreast ? entry.find(fieldSides) : nullptr;
  return !field || out.read(*field, entry.at);
}

// The time an entry ended, or 0.
uint32_t endOf(const Draft& entry) {
  const Field* length = entry.find(fieldLength);
  return length && length->value ? entry.at + length->value - 1 : 0;
}

uint32_t zigzag(int32_t v) { return uint32_t(v) << 1 ^ uint32_t(v >> 31); }
int32_t unzigzag(uint32_t v) { return int32_t(v >> 1) ^ -int32_t(v & 1); }

bool readSides(const Json& json, Draft& out, bool kept) {
  Sides sides;
  if (!json.isArray()) return false;
  for (Json one = json.first(); one.present(); one = one.next()) {
    int64_t at, end = 0;
    if (sides.count == maxSides || !one["at"].number(at) || at < out.at || at > latestTime) return false;
    const bool right = one["side"].is("right");
    if (!right && !one["side"].is("left")) return false;
    const Json ended = one["end"];
    if (ended.present() && !ended.isNull() && (!ended.number(end) || end < at || end > latestTime)) return false;
    sides.side[sides.count++] = {uint32_t(at), uint32_t(end), right};
  }
  if (kept && !sides.count) return out.set(fieldSides, "", 0);
  return sides.sound(out.at) && sides.write(out);
}

// Room for the longest value a record can hold. Only one is read at a time.
constexpr size_t textRoom = recordMax + 1;
char* textBuffer() {
  static char* text = static_cast<char*>(heap_caps_malloc(textRoom, MALLOC_CAP_SPIRAM));
  return text;
}

// A `kept` field was stored before, so it's stored again just as it was: a value that usually isn't
// worth storing too, and one that only newer firmware would have allowed.
bool readField(const Json& json, const FieldSpec& spec, Draft& out, bool kept = false) {
  char* text = textBuffer();
  if (json.isNull()) {
    out.drop(spec.number);
    return !kept;
  }
  int64_t number;
  size_t length;
  switch (spec.type) {
    case FieldType::Person:
    case FieldType::Phone:
      if (json.number(number) && number == 0) return false;
      [[fallthrough]];
    case FieldType::Number:
      return json.number(number, spec.decimals) && number >= 0 &&
             number <= int64_t(kept && spec.type == FieldType::Number ? UINT32_MAX : spec.most) &&
             out.set(spec.number, uint32_t(number));
    case FieldType::Choice: {
      char word[24];
      const int place = json.text(word, sizeof word) ? placeOf(word, spec.choices) : -1;
      if (!kept && place == 0 && strcmp(word, "unknown") == 0) {
        out.drop(spec.number);
        return true;
      }
      return place >= 0 && out.set(spec.number, uint32_t(place));
    }
    case FieldType::Flag:
      if (kept && json.isFalse()) return out.set(spec.number, 0);
      if (json.isFalse()) out.drop(spec.number);
      return json.isFalse() || (json.isTrue() && out.set(spec.number, 1));
    case FieldType::Text:
      if (!text || !json.text(text, textRoom, &length) || (!kept && length > spec.most)) return false;
      if (length == 0 && !kept) out.drop(spec.number);
      return (length == 0 && !kept) || out.set(spec.number, text, length);
    case FieldType::Entry: {
      uint64_t id;
      return readId(json, id) && out.set(spec.number, &id, sizeof id);
    }
    case FieldType::Sides: return readSides(json, out, kept);
    case FieldType::Children: {
      uint32_t mask = 0;
      if (!json.isArray()) return false;
      for (Json child = json.first(); child.present(); child = child.next()) {
        if (!child.number(number) || number < 1 || number > maxChildren) return false;
        mask |= 1u << (number - 1);
      }
      const bool usual = mask == 1 && !kept;  // Only the first child is the usual case and isn't stored.
      if (usual) out.drop(spec.number);
      return usual || (mask && out.set(spec.number, mask));
    }
  }
  return false;
}

const KindSpec* kindNamed(const Json& json) {
  char name[16];
  if (!json.text(name, sizeof name)) return nullptr;
  for (const KindSpec& kind : kinds::all) {
    if (strcmp(kind.name, name) == 0) return &kind;
  }
  return nullptr;
}

const FieldSpec* fieldNamed(const KindSpec* kind, const char* name) {
  for (uint8_t i = 0; kind && i < kind->count; ++i) {
    if (strcmp(kind->fields[i].name, name) == 0) return &kind->fields[i];
  }
  return nullptr;
}

const FieldSpec* fieldNumbered(const KindSpec* kind, uint8_t number) {
  for (uint8_t i = 0; kind && i < kind->count; ++i) {
    if (kind->fields[i].number == number) return &kind->fields[i];
  }
  return nullptr;
}

// Names of the fields someone guessed, stored as a byte for each: its number, or 0 for `at`.
bool readAssumed(const Json& json, const KindSpec* kind, Draft& out, bool kept = false) {
  uint8_t numbers[maxFields];
  uint8_t count = 0;
  if (!json.isArray() && (kept || !json.isNull())) return false;
  for (Json one = json.first(); one.present(); one = one.next()) {
    char name[24];
    if (count == maxFields || !one.text(name, sizeof name)) return false;
    const FieldSpec* spec = fieldNamed(kind, name);
    if (spec) numbers[count++] = spec->number;
    else if (strcmp(name, "at") == 0) numbers[count++] = 0;
    else if (strcmp(name, "end") == 0) numbers[count++] = fieldLength;
    else return false;
  }
  if (count || kept) return out.set(fieldAssumed, numbers, count);
  out.drop(fieldAssumed);
  return true;
}

const char* assumedName(const KindSpec* kind, uint8_t number) {
  if (number == 0) return "at";
  if (number == fieldLength) return "end";
  const FieldSpec* spec = fieldNumbered(kind, number);
  return spec ? spec->name : nullptr;
}

// Whether a field can be written by its name. If not, it goes out raw.
bool named(const Record& record, const KindSpec* kind, const Field& f) {
  if (f.number == fieldNote) return f.bytes;
  if (f.number == fieldAssumed) {
    if (!f.bytes) return false;
    for (uint32_t i = 0; i < f.value; ++i) {
      if (!assumedName(kind, f.data[i])) return false;
    }
    return true;
  }
  if (f.number == fieldTimeQuality) return !f.bytes && f.value < choiceCount(timeQualityChoices);
  if (f.number == fieldSource) return !f.bytes && f.value < choiceCount(sourceChoices);
  if (f.number == fieldChildren) return !f.bytes && f.value && f.value < 1u << maxChildren;
  if (f.number <= fieldSource) return !f.bytes;
  const FieldSpec* spec = fieldNumbered(kind, f.number);
  if (!spec) return false;
  switch (spec->type) {
    case FieldType::Text: return f.bytes;
    case FieldType::Entry: return f.bytes && f.value == sizeof(uint64_t);
    case FieldType::Choice: return !f.bytes && f.value < choiceCount(spec->choices);
    case FieldType::Sides: {
      Sides sides;
      return sides.read(f, record.at());
    }
    default: return !f.bytes;
  }
}

void writeText(JsonOut& out, const Field& f, bool cut) {
  size_t size = f.value;
  if (cut && size > shortText) {
    size = shortText;
    while (size && (f.data[size] & 0xC0) == 0x80) --size;  // Never through the middle of a character
  }
  out.text(reinterpret_cast<const char*>(f.data), size);
}

void writeDetail(JsonOut& out, const Record& record, const FieldSpec& spec, const Field& f, bool cut) {
  switch (spec.type) {
    case FieldType::Choice: return writeChoice(out, f.value, spec.choices);
    case FieldType::Flag: return out.flag(f.value);
    case FieldType::Text: return writeText(out, f, cut);
    case FieldType::Entry: {
      uint64_t id;
      memcpy(&id, f.data, sizeof id);
      return writeId(out, id);
    }
    case FieldType::Sides: {
      Sides sides;
      sides.read(f, record.at());
      out.open('[');
      for (uint8_t i = 0; i < sides.count; ++i) {
        out.open('{');
        out.key("side").text(sides.side[i].right ? "right" : "left");
        out.key("at").number(sides.side[i].at);
        if (sides.side[i].end) out.key("end").number(sides.side[i].end);
        out.close('}');
      }
      return out.close(']');
    }
    default: return out.number(f.value, spec.decimals);
  }
}

constexpr uint8_t namedFlags = flagRunning | flagRemoved | flagTextDropped;

// What writeRaw wrote, but its kind, which has been read.
bool readRaw(const Json& raw, Draft& out) {
  FieldName name;
  int64_t number;
  for (Json member = raw.first(); member.present(); member = member.next()) {
    if (!member.key(name, sizeof name) || placeOf(name, "kind|flags|fields") < 0) return false;
  }
  // The flags with names must agree with them.
  if (!raw["flags"].number(number) || number < 0 || number > 255 || (number & namedFlags) != out.flags) return false;
  out.flags = uint8_t(number);
  if (!raw["fields"].isArray()) return false;
  for (Json pair = raw["fields"].first(); pair.present(); pair = pair.next()) {
    const Json first = pair.isArray() ? pair.first() : Json(), value = first.next();
    if (!value.present() || value.next().present()) return false;
    // `rev` always goes by its name, and a field comes only once.
    if (!first.number(number) || number <= fieldRev || number > 127 || out.find(uint8_t(number))) return false;
    const uint8_t field = uint8_t(number);
    if (value.isString()) {
      uint8_t* bytes = reinterpret_cast<uint8_t*>(textBuffer());
      size_t length;
      if (!bytes || !value.base64(bytes, textRoom, length) || !out.set(field, bytes, length)) return false;
      // Older firmware may have written this field raw, and this one may know it as a text.
      const FieldSpec* spec = fieldNumbered(kinds::byNumber(out.kind), field);
      const bool text = field == fieldNote || (spec && spec->type == FieldType::Text);
      if (text && !soundUtf8(textBuffer(), length)) return false;
    } else if (!value.number(number) || number < 0 || number > UINT32_MAX || !out.set(field, uint32_t(number))) {
      return false;
    }
  }
  return true;
}

// What this firmware has no name for, so that a backup made by it is still whole.
void writeRaw(JsonOut& out, const Record& record, const KindSpec* kind) {
  bool any = !kind || (record.flags() & ~namedFlags) || !record.readable();
  record.each([&](const Field& f) { any |= !named(record, kind, f); });
  if (!any) return;
  out.key("raw").open('{');
  out.key("kind").number(record.kind());
  out.key("flags").number(record.flags());
  out.key("fields").open('[');
  record.each([&](const Field& f) {
    if (named(record, kind, f)) return;
    out.open('[');
    out.number(f.number);
    if (f.bytes) out.base64(f.data, f.value);
    else out.number(f.value);
    out.close(']');
  });
  out.close(']');
  out.close('}');
}

bool sameWhen(const Draft& a, const Draft& b) {
  if (a.at != b.at || (a.flags & flagRunning) != (b.flags & flagRunning)) return false;
  if (!sameField(a.find(fieldLength), b.find(fieldLength))) return false;
  return a.kind != kinds::kindBreast || sameField(a.find(fieldSides), b.find(fieldSides));
}

// False if there's no room for it, which leaves `to` without the field.
bool copyField(const Draft& from, Draft& to, uint8_t number) {
  const Field* f = from.find(number);
  if (!f) to.drop(number);
  return !f || (f->bytes ? to.set(number, f->data, f->value) : to.set(number, f->value));
}

uint32_t loggedAt(const Draft& entry) {
  const Field* offset = entry.find(fieldLoggedOffset);
  return offset ? entry.at + uint32_t(unzigzag(offset->value)) : 0;
}

// Every field but the ones `skip` picks.
template <typename Skip>
bool sameFields(const Draft& a, const Draft& b, Skip skip) {
  for (uint8_t number = 1; number < 128; ++number) {
    if (!skip(number) && !sameField(a.find(number), b.find(number))) return false;
  }
  return true;
}

bool isStamp(uint8_t number) { return number == fieldRev || (number >= fieldEditedAt && number <= fieldRemovedAt); }

bool fail(FieldName& wrong, const char* name) {
  snprintf(wrong, sizeof wrong, "%s", name);
  return false;
}

}  // namespace

int placeOf(const char* word, const char* choices) {
  const size_t size = strlen(word);
  int place = 0;
  for (const char* p = choices; p; p = pastChoice(p), ++place) {
    if (strcspn(p, "|") == size && memcmp(p, word, size) == 0) return place;
  }
  return -1;
}

void writeChoice(JsonOut& out, uint32_t place, const char* choices) {
  const char* p = choices;
  while (place-- && p) p = pastChoice(p);
  if (p) out.text(p, strcspn(p, "|"));
  else out.null();
}

bool readId(const char* text, uint64_t& out) {
  out = 0;
  if (strspn(text, "0123456789abcdef") != 16 || text[16]) return false;
  for (const char* p = text; *p; ++p) out = out << 4 | uint64_t(*p <= '9' ? *p - '0' : *p - 'a' + 10);
  return out != 0;
}

bool readId(const Json& json, uint64_t& out) {
  char text[17];
  size_t length;
  return json.text(text, sizeof text, &length) && length == 16 && readId(text, out);
}

void writeId(JsonOut& out, uint64_t id) {
  char text[17];
  snprintf(text, sizeof text, "%08lx%08lx", (unsigned long)(id >> 32), (unsigned long)(id & 0xFFFFFFFF));
  out.text(text, 16);
}

void setLogged(Draft& entry, uint32_t loggedAt) {
  const int64_t offset = int64_t(loggedAt) - entry.at;
  if (loggedAt && offset >= INT32_MIN && offset <= INT32_MAX) entry.set(fieldLoggedOffset, zigzag(int32_t(offset)));
  else entry.drop(fieldLoggedOffset);
}

const char* kindName(uint8_t kind) { return kinds::byNumber(kind)->name; }

bool readEntry(const Json& json, Draft& out, Entered how, FieldName& wrong) {
  const bool whole = how == Entered::Whole;
  int64_t number;
  if (!json.isObject()) return fail(wrong, whole ? "entry" : "set");
  if (whole) {
    const KindSpec* found = kindNamed(json["kind"]);
    if (!found) return fail(wrong, "kind");
    out.kind = found->number;
  }
  const KindSpec* known = kinds::byNumber(out.kind);
  if (!known) return fail(wrong, "kind");
  const KindSpec& kind = *known;

  FieldName name;
  for (Json member = json.first(); member.present(); member = member.next()) {
    if (!member.key(name, sizeof name)) return fail(wrong, whole ? "entry" : "set");
    bool may = false;
    for (const char* one : {"at", "end", "running", "zone", "child", "note", "assumed", "d"}) may |= strcmp(name, one) == 0;
    for (const char* one : {"id", "kind", "loggedAt", "source"}) may |= whole && strcmp(name, one) == 0;
    if (!may) return fail(wrong, name);
  }

  // When it happened. The parts depend on each other, so they're read together.
  const Json details = json["d"];
  if (details.present() && !details.isObject()) return fail(wrong, "d");
  const uint32_t oldAt = out.at, logged = loggedAt(out);
  uint32_t end = endOf(out);
  if (json["at"].present() || whole) {
    if (!json["at"].number(number) || number < earliestTime || number > latestTime) return fail(wrong, "at");
    out.at = uint32_t(number);
    if (out.at != oldAt && kind.number == kinds::kindBreast && out.find(fieldSides)) {
      // Each side is stored by how long after `at` it began, so moving `at` alone would move them all.
      if (!details["sides"].present()) return fail(wrong, "at");
      out.drop(fieldSides);
    }
  }
  const Json ended = json["end"], running = json["running"];
  if (running.present() && !running.isTrue() && !running.isFalse()) return fail(wrong, "running");
  if (ended.present() && !ended.isNull()) {
    if (!ended.number(number) || number > latestTime || running.isTrue()) return fail(wrong, "end");
    end = uint32_t(number < 0 ? 0 : number);
    if (end < out.at) return fail(wrong, "end");
    out.flags &= uint8_t(~flagRunning);
  } else if (ended.isNull()) {
    end = 0;
  }
  if (running.isTrue()) {
    out.flags |= flagRunning;
    end = 0;
  } else if (running.isFalse()) {
    out.flags &= uint8_t(~flagRunning);
  }
  if (kind.shape != Shape::Timed && kind.shape != Shape::Alone) {
    if (end) return fail(wrong, "end");
    if (out.flags & flagRunning) return fail(wrong, "running");
  }
  if (end && end < out.at) return fail(wrong, "end");
  if (end) out.set(fieldLength, end - out.at + 1);
  else out.drop(fieldLength);

  if (whole) {
    if (json["loggedAt"].present()) {
      if (!json["loggedAt"].number(number) || number < earliestTime || number > latestTime) return fail(wrong, "loggedAt");
      setLogged(out, uint32_t(number));
    }
    if (json["source"].present()) {
      const int place = json["source"].text(name, sizeof name) ? placeOf(name, sourceChoices) : -1;
      if (place < 0) return fail(wrong, "source");
      out.set(fieldSource, uint32_t(place));
    }
  } else if (logged) {
    setLogged(out, logged);
  }

  if (json["zone"].present()) {
    if (!json["zone"].number(number) || number < -900 || number > 900 || number % 15) return fail(wrong, "zone");
    out.zone = int8_t(number / 15);
  }
  if (json["child"].present() && !readField(json["child"], childSpec, out)) return fail(wrong, "child");
  if (json["note"].present() && !readField(json["note"], noteSpec, out)) return fail(wrong, "note");
  if (json["assumed"].present() && !readAssumed(json["assumed"], &kind, out)) return fail(wrong, "assumed");
  for (Json member = details.first(); member.present(); member = member.next()) {
    if (!member.key(name, sizeof name)) return fail(wrong, "d");
    const FieldSpec* spec = fieldNamed(&kind, name);
    const bool ours = spec && kind.shape == Shape::Numbered && spec->number == kinds::fieldNumber;
    if (!spec || ours || !readField(member, *spec, out)) return fail(wrong, name);
  }

  Sides sides;
  if (!sidesOf(out, sides)) return fail(wrong, "sides");
  if (sides.open() && !(out.flags & flagRunning)) return fail(wrong, "sides");
  if (sides.count && end && sides.side[sides.count - 1].end > end) return fail(wrong, "end");
  return true;
}

bool readKept(const Json& json, Draft& out, FieldName& wrong) {
  FieldName name;
  int64_t number;
  out.clear();
  if (!json.isObject()) return fail(wrong, "entry");
  for (Json member = json.first(); member.present(); member = member.next()) {
    if (!member.key(name, sizeof name)) return fail(wrong, "entry");
    bool may = false;
    for (const char* one : {"id", "kind", "at", "running", "end", "zone", "child", "loggedAt", "by", "phone", "timeQuality",
                            "source", "assumed", "rev", "seq", "editedAt", "editedBy", "editedPhone", "removed",
                            "removedAt", "textDropped", "note", "d", "raw"}) {
      may |= strcmp(name, one) == 0;
    }
    if (!may) return fail(wrong, name);
  }
  if (!readId(json["id"], out.id)) return fail(wrong, "id");

  // A kind that the Clover it comes from couldn't name has only its number, in `raw`.
  const Json raw = json["raw"];
  const KindSpec* kind = kindNamed(json["kind"]);
  if (!kind && !(json["kind"].isNull() && raw.present())) return fail(wrong, "kind");
  if (raw.present()) {
    if (!raw["kind"].number(number) || number < 1 || number > 255 || (kind && kind->number != number)) return fail(wrong, "raw");
    out.kind = uint8_t(number);
    kind = kinds::byNumber(out.kind);
  } else {
    out.kind = kind->number;
  }

  auto read = [&](const char* key, int64_t least, int64_t most) {
    return json[key].number(number) && number >= least && number <= most;
  };
  if (!read("at", 0, UINT32_MAX)) return fail(wrong, "at");
  out.at = uint32_t(number);
  if (!read("zone", INT8_MIN * 15, INT8_MAX * 15) || number % 15) return fail(wrong, "zone");
  out.zone = int8_t(number / 15);
  if (!read("by", 0, maxPeople)) return fail(wrong, "by");
  out.by = uint8_t(number);
  if (!read("phone", 0, UINT32_MAX)) return fail(wrong, "phone");
  out.phone = uint32_t(number);
  if (!read("rev", 1, INT32_MAX)) return fail(wrong, "rev");
  out.set(fieldRev, uint32_t(number));

  struct Named {
    const char* name;
    uint8_t flag;
  };
  for (const Named& one : {Named {"running", flagRunning}, Named {"removed", flagRemoved}, Named {"textDropped", flagTextDropped}}) {
    const Json given = json[one.name];
    if (given.present() && !given.isTrue() && !given.isFalse()) return fail(wrong, one.name);
    if (given.isTrue()) out.flags |= one.flag;
  }
  const bool ended = json["end"].present();
  if (ended) {
    // The length is stored with one added, and must still fit.
    if ((out.flags & flagRunning) || !read("end", out.at, int64_t(out.at) + UINT32_MAX - 1)) return fail(wrong, "end");
    out.set(fieldLength, uint32_t(number - out.at + 1));
  }
  if (json["loggedAt"].present()) {
    if (!read("loggedAt", 0, UINT32_MAX)) return fail(wrong, "loggedAt");
    out.set(fieldLoggedOffset, zigzag(int32_t(uint32_t(number) - out.at)));
  }
  struct Stamp {
    const char* name;
    uint8_t field;
    uint32_t most;
  };
  for (const Stamp& one : {Stamp {"editedAt", fieldEditedAt, UINT32_MAX}, Stamp {"editedBy", fieldEditedBy, maxPeople},
                           Stamp {"editedPhone", fieldEditedPhone, UINT32_MAX}, Stamp {"removedAt", fieldRemovedAt, UINT32_MAX}}) {
    if (!json[one.name].present()) continue;
    if (!read(one.name, 1, one.most)) return fail(wrong, one.name);
    out.set(one.field, uint32_t(number));
  }
  constexpr FieldSpec qualitySpec = {fieldTimeQuality, "timeQuality", FieldType::Choice, 4, 0, timeQualityChoices};
  constexpr FieldSpec sourceSpec = {fieldSource, "source", FieldType::Choice, 5, 0, sourceChoices};
  for (const FieldSpec* spec : {&childSpec, &qualitySpec, &sourceSpec, &noteSpec}) {
    if (json[spec->name].present() && !readField(json[spec->name], *spec, out, true)) return fail(wrong, spec->name);
  }
  if (json["assumed"].present() && !readAssumed(json["assumed"], kind, out, true)) return fail(wrong, "assumed");
  const Json details = json["d"];
  if (!details.isObject()) return fail(wrong, "d");
  for (Json member = details.first(); member.present(); member = member.next()) {
    if (!member.key(name, sizeof name)) return fail(wrong, "d");
    const FieldSpec* spec = fieldNamed(kind, name);
    if (!spec || !readField(member, *spec, out, true)) return fail(wrong, name);
  }
  if (raw.present() && !readRaw(raw, out)) return fail(wrong, "raw");

  if (kind && kind->shape == Shape::Numbered) {
    const Field* own = out.find(kinds::fieldNumber);
    const uint32_t most = kind->number == kinds::kindChild ? maxChildren : maxPeople;
    if (!own || own->bytes || own->value < 1 || own->value > most) return fail(wrong, "number");
  }
  Sides sides;
  if (sidesOf(out, sides) && sides.count) {
    if (!sides.sound(out.at) || (sides.open() && !(out.flags & flagRunning))) return fail(wrong, "sides");
    const uint32_t last = sides.side[sides.count - 1].end;
    if (ended && last && last - out.at >= out.find(fieldLength)->value) return fail(wrong, "end");
  }
  return true;
}

uint32_t loggedAt(const Record& record) {
  Field f;
  if (!record.find(fieldLoggedOffset, f) || f.bytes) return record.at();
  return uint32_t(int64_t(record.at()) + unzigzag(f.value));
}

// Whether a helper may see this field of an entry that isn't theirs
static bool forCare(const KindSpec& kind, const FieldSpec& spec) {
  switch (spec.type) {
    // A dose's name, amount and unit, so nobody gives it twice. The other kinds are shown to helpers
    // only because of their text, such as how a family does things.
    case FieldType::Text: return kind.number >= kinds::kindItem || (kind.number == kinds::kindMedicine && spec.number <= 18);
    case FieldType::Entry:
    case FieldType::Person:
    case FieldType::Phone: return false;
    default: return true;
  }
}

void writeEntry(JsonOut& out, const Record& record, uint32_t seq, Detail detail) {
  const KindSpec* kind = kinds::byNumber(record.kind());
  const bool care = detail == Detail::Care, brief = detail == Detail::Short;
  bool cut = false;
  record.each([&](const Field& f) {
    const FieldSpec* spec = fieldNumbered(kind, f.number);
    cut |= brief && f.bytes && f.value > shortText && (f.number == fieldNote || (spec && spec->type == FieldType::Text));
  });
  out.open('{');
  out.key("id");
  writeId(out, record.id());
  if (kind) out.key("kind").text(kind->name);
  else out.key("kind").null();
  out.key("at").number(record.at());
  if (record.running()) out.key("running").flag(true);
  else if (const uint32_t length = record.value(fieldLength)) out.key("end").number(int64_t(record.at()) + length - 1);
  out.key("zone").number(record.zone() * 15);
  Field f;
  if (record.find(fieldChildren, f) && named(record, kind, f)) {
    out.key("child").open('[');
    for (int i = 0; i < maxChildren; ++i) {
      if (f.value >> i & 1) out.number(i + 1);
    }
    out.close(']');
  }
  if (detail == Detail::Full && record.find(fieldLoggedOffset, f) && !f.bytes) out.key("loggedAt").number(loggedAt(record));
  if (!care) {
    out.key("by").number(record.by());
    out.key("phone").number(record.phone());
  }
  if (detail == Detail::Full) {
    if (record.find(fieldTimeQuality, f) && named(record, kind, f)) {
      out.key("timeQuality");
      writeChoice(out, f.value, timeQualityChoices);
    }
    if (record.find(fieldSource, f) && named(record, kind, f)) {
      out.key("source");
      writeChoice(out, f.value, sourceChoices);
    }
  }
  if (!care && record.find(fieldAssumed, f) && named(record, kind, f)) {
    out.key("assumed").open('[');
    for (uint32_t i = 0; i < f.value; ++i) out.text(assumedName(kind, f.data[i]));
    out.close(']');
  }
  out.key("rev").number(record.rev());
  if (seq) out.key("seq").number(seq);
  if (detail == Detail::Full) {
    if (const uint32_t at = record.value(fieldEditedAt)) out.key("editedAt").number(at);
    if (const uint32_t by = record.value(fieldEditedBy)) out.key("editedBy").number(by);
    if (const uint32_t phone = record.value(fieldEditedPhone)) out.key("editedPhone").number(phone);
  }
  if (record.removed()) out.key("removed").flag(true);
  if (const uint32_t at = record.value(fieldRemovedAt)) out.key("removedAt").number(at);
  if (record.flags() & flagTextDropped) out.key("textDropped").flag(true);
  if (!care && record.find(fieldNote, f) && f.bytes) {
    out.key("note");
    writeText(out, f, brief);
  }
  if (cut) out.key("short").flag(true);
  out.key("d").open('{');
  for (uint8_t i = 0; kind && i < kind->count; ++i) {
    const FieldSpec& spec = kind->fields[i];
    if (!record.find(spec.number, f) || !named(record, kind, f) || (care && !forCare(*kind, spec))) continue;
    out.key(spec.name);
    writeDetail(out, record, spec, f, brief);
  }
  out.close('}');
  if (detail == Detail::Full) writeRaw(out, record, kind);
  out.close('}');
}

// Guesses merge name by name: `now` loses the ones this change is sure of and gets the ones it made.
static bool mergeAssumed(const Field* was, const Field* wanted, Draft& now) {
  const auto in = [](const Field* names, uint8_t number) {
    return names && names->bytes && names->value && memchr(names->data, number, names->value);
  };
  uint8_t numbers[maxFields];
  uint8_t count = 0;
  const auto add = [&](const Field* names, bool here) {
    for (uint32_t i = 0; names && names->bytes && i < names->value; ++i) {
      const uint8_t number = names->data[i];
      const bool stays = !in(was, number) || (here && in(wanted, number));
      if (stays && count < maxFields && !memchr(numbers, number, count)) numbers[count++] = number;
    }
  };
  add(now.find(fieldAssumed), true);
  add(wanted, false);
  if (count) return now.set(fieldAssumed, numbers, count);
  now.drop(fieldAssumed);
  return true;
}

bool merge(const Draft& base, const Draft& wanted, Draft& now) {
  // The start, the end, whether it runs and the sides are one thing: when it happened.
  if (!sameWhen(base, wanted) && !sameWhen(wanted, now)) {
    if (!sameWhen(base, now)) return false;
    const uint32_t logged = loggedAt(now);
    now.at = wanted.at;
    now.flags = uint8_t((now.flags & ~flagRunning) | (wanted.flags & flagRunning));
    if (!copyField(wanted, now, fieldLength)) return false;
    if (now.kind == kinds::kindBreast && !copyField(wanted, now, fieldSides)) return false;
    if (logged) setLogged(now, logged);
  }
  if (base.zone != wanted.zone && wanted.zone != now.zone) {
    if (base.zone != now.zone) return false;
    now.zone = wanted.zone;
  }
  for (uint8_t number = 1; number < 128; ++number) {
    if (isStamp(number) || number == fieldLength || number == fieldLoggedOffset) continue;
    if (number == fieldSides && now.kind == kinds::kindBreast) continue;
    const Field* was = base.find(number);
    const Field* want = wanted.find(number);
    const Field* is = now.find(number);
    if (sameField(was, want) || sameField(want, is)) continue;
    if (number == fieldAssumed) {
      if (!mergeAssumed(was, want, now)) return false;
      continue;
    }
    if (!sameField(was, is) || !copyField(wanted, now, number)) return false;
  }
  return true;
}

bool holds(const Draft& base, const Draft& wanted, const Draft& is) {
  if (!sameWhen(base, wanted) && !sameWhen(wanted, is)) return false;
  if (base.zone != wanted.zone && wanted.zone != is.zone) return false;
  for (uint8_t number = 1; number < 128; ++number) {
    if (isStamp(number) || number == fieldLength || number == fieldLoggedOffset || number == fieldAssumed) continue;
    if (number == fieldSides && wanted.kind == kinds::kindBreast) continue;
    const Field* want = wanted.find(number);
    if (!sameField(base.find(number), want) && !sameField(want, is.find(number))) return false;
  }
  return true;
}

bool sameEntry(const Draft& first, const Draft& again) {
  const KindSpec* kind = kinds::byNumber(first.kind);
  const bool numbered = kind && kind->shape == Shape::Numbered;
  return first.kind == again.kind && first.zone == again.zone && first.by == again.by && sameWhen(first, again) &&
         sameFields(first, again, [&](uint8_t number) {
           return isStamp(number) || number == fieldLoggedOffset || number == fieldTimeQuality ||
                  number == fieldSource || (numbered && number == kinds::fieldNumber);
         });
}

bool sameContent(const Draft& a, const Draft& b) {
  return a.kind == b.kind && a.flags == b.flags && a.at == b.at && a.zone == b.zone && sameFields(a, b, isStamp);
}

bool sameVersion(const Record& a, const Record& b, Buffer& forA, Buffer& forB) {
  forA.clear();
  forB.clear();
  JsonOut outA(forA), outB(forB);
  writeEntry(outA, a, 0);
  writeEntry(outB, b, 0);
  return forA.ok() && forB.ok() && forA.size() == forB.size() && memcmp(forA.data(), forB.data(), forA.size()) == 0;
}

bool sameOrigin(const Record& a, const Record& b) {
  Field f;
  if (a.kind() != b.kind()) return false;
  return !a.find(fieldLoggedOffset, f) || !b.find(fieldLoggedOffset, f) || loggedAt(a) == loggedAt(b);
}

Step stopEntry(Draft& entry, uint32_t end) {
  if (!(entry.flags & flagRunning)) return endOf(entry) == end ? Step::Same : Step::Conflict;
  Sides sides;
  if (end < entry.at || end > latestTime || !sidesOf(entry, sides)) return Step::Wrong;
  if (sides.count) {
    Sides::Side& last = sides.side[sides.count - 1];
    if (end < last.at || end < last.end) return Step::Wrong;
    if (!last.end) last.end = end;
    if (!sides.write(entry)) return Step::Wrong;
  }
  entry.flags &= uint8_t(~flagRunning);
  entry.set(fieldLength, end - entry.at + 1);
  return Step::Changed;
}

Step switchSide(Draft& entry, bool right, uint32_t at) {
  Sides sides;
  if (!sidesOf(entry, sides)) return Step::Wrong;
  for (uint8_t i = 0; i < sides.count; ++i) {
    if (sides.side[i].right == right && sides.side[i].at == at) return Step::Same;  // Sent twice
  }
  if (!(entry.flags & flagRunning)) return Step::Conflict;
  if (at < entry.at || at > latestTime || sides.count == maxSides) return Step::Wrong;
  if (sides.count) {
    Sides::Side& last = sides.side[sides.count - 1];
    if (!last.end && last.right == right) return Step::Same;  // Two phones said it at once.
    if (at < last.at || at < last.end) return Step::Wrong;
    if (!last.end) last.end = at;
  }
  sides.side[sides.count++] = {at, 0, right};
  return sides.write(entry) ? Step::Changed : Step::Wrong;
}

}  // namespace clover
