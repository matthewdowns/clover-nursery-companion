// A word in, a sentence out: what a sticker, a button or Siri tells Clover, and the questions that they ask it. Siri
// reads the sentences aloud. Each change is written as a phone would send it and goes through apply(), so its rules
// and rights are those of `changes`.
#include <esp_random.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <algorithm>
#include "../store/Sides.h"
#include "Api.h"
#include "Speech.h"

namespace clover {

namespace {

constexpr const char* whats = "wet|dirty|both|bottle|left|right|stop|feed|asleep|awake|sleep|pump|bath|tummy|note";
enum What : int { Wet, Dirty, Both, Bottle, Left, Right, Stop, Feed, Asleep, Awake, Sleep, Pump, Bath, Tummy, Note };
// The kind that each is about. 0 if that depends on what's running
constexpr uint8_t kindsOf[] = {
    kinds::kindDiaper, kinds::kindDiaper, kinds::kindDiaper, kinds::kindBottle, kinds::kindBreast,
    kinds::kindBreast, 0,                 0,                 kinds::kindSleep,  kinds::kindSleep,
    kinds::kindSleep,  kinds::kindPump,   kinds::kindBath,   kinds::kindTummy,  kinds::kindNote};
constexpr const char* questions = "feed|diaper|sleep|medicine|day|room";
enum About : int { AboutFeed, AboutDiaper, AboutSleep, AboutMedicine, AboutDay, AboutRoom };
constexpr const char* fields = "what|child|ml|oz|text|source";
enum GivenField : int { GivenWhat, GivenChild, GivenMl, GivenOz, GivenText, GivenSource, givenCount };

constexpr uint32_t minute = 60, hour = 3600, day = 86400;
constexpr uint32_t oneTap = minute;  // For so many seconds, the same again is the same tap.
constexpr uint32_t mostAwake = 12 * hour;  // Nobody stays awake for so long. A sleep wasn't written down.
constexpr uint32_t turnHolds = 12 * hour;  // After that, nobody can say which side's turn it is.
constexpr int nobodyKnows = -1;            // Which side, or how much
constexpr int mostTenths = 9999;           // Of a milliliter
constexpr size_t noteMost = 960;

constexpr uint8_t fieldMl = 16, fieldContents = 17, fieldWhat = 16, fieldName = 16, fieldAmount = 17, fieldUnit = 18;
constexpr const char* diaperTitles[] = {"Diaper", "Wet diaper", "Dirty diaper", "Wet and dirty diaper"};
constexpr const char* diaperWords[] = {"", "wet, ", "dirty, ", "wet and dirty, "};
// By kind, for what a key can't log
constexpr const char* plurals[] = {"", "breastfeeds", "bottles", "tube feeds", "solids", "pumping", "diapers", "sleep",
                                   "medicine", "temperatures", "baths", "tummy time", "notes"};

// Where English writes 15:12, by the same data that browsers use. Everywhere else it's 3:12.
constexpr const char* by24 =
    "AI|AT|BE|BI|BW|BZ|CC|CH|CK|CM|CX|CZ|DE|DK|EE|ES|FI|FK|FR|GB|GE|GG|GI|HU|ID|IE|IL|IM|IO|IT|JE|JP|KE|LT|LV|MG|MS|MT|"
    "MU|MV|NF|NG|NL|NO|NR|NU|PL|PN|PT|RO|RW|SC|SE|SH|SI|SK|SX|TK|TV|TZ|UA|UG|ZA|ZW";

constexpr uint32_t maskOf(uint8_t kind) { return 1u << kind; }
constexpr uint32_t feeds = maskOf(kinds::kindBreast) | maskOf(kinds::kindBottle) | maskOf(kinds::kindTube);
constexpr uint32_t sleeps = maskOf(kinds::kindSleep), pumps = maskOf(kinds::kindPump);

constexpr const char* noTimeSay = "Clover's clock isn't set. Open the Clover app on a phone, then try again.";

// A phone's keyboard likes to end a word with a space.
void trim(char* text) {
  size_t size = strlen(text);
  while (size && text[size - 1] == ' ') text[--size] = '\0';
  const size_t from = strspn(text, " ");
  memmove(text, text + from, size + 1 - from);
}

// And to begin it with a capital
int wordOf(char* text, const char* choices) {
  trim(text);
  for (char* p = text; *p; ++p) *p = *p >= 'A' && *p <= 'Z' ? char(*p + 32) : *p;
  return placeOf(text, choices);
}

// Whoever says "the baby" names nobody.
void nameOf(char* text) {
  trim(text);
  if (strcasecmp(text, "the baby") == 0 || strcasecmp(text, "baby") == 0) text[0] = '\0';
}

// A number, or a text that is one. Some families write it as 3,5.
bool hundredthsOf(const Json& json, int64_t& out) {
  char text[16];
  if (json.text(text, sizeof text)) {
    trim(text);
    if (char* comma = strchr(text, ',')) *comma = '.';
    return Json::parse(text, strlen(text)).number(out, 2) && out >= 0;
  }
  return json.number(out, 2) && out >= 0;
}

// When it ended, or began if nobody wrote down an end
uint32_t endOf(const Record& entry) {
  const uint32_t length = entry.value(fieldLength);
  return entry.at() + (length ? length - 1 : 0);
}

// Nothing ends by itself. After so long, somebody has most likely forgotten to say so.
bool forgotten(const Record& entry, uint32_t utc) {
  return entry.running() && entry.at() + (entry.kind() == kinds::kindSleep ? 14 : 2) * hour <= utc;
}

bool assumes(const Record& entry, uint8_t number) {
  Field guesses;
  return entry.find(fieldAssumed, guesses) && guesses.bytes && memchr(guesses.data, number, guesses.value);
}

// How long a breastfeed took on each side, up to now if it's still running
struct Nursing {
  Sides sides;
  uint32_t seconds[2] = {};  // Left and right. At least one for a side that was used

  Nursing(const Record& feed, uint32_t now) {
    Field field;
    if (feed.kind() != kinds::kindBreast || !feed.find(fieldSides, field) || !sides.read(field, feed.at())) sides.count = 0;
    for (uint8_t i = 0; i < sides.count; ++i) {
      const Sides::Side& one = sides.side[i];
      seconds[one.right] += std::max<uint32_t>(1, minutesFrom(one.at, one.end ? one.end : now) * minute);
    }
  }
  bool any() const { return sides.count; }
  bool both() const { return seconds[0] && seconds[1]; }
  const Sides::Side& last() const { return sides.side[sides.count - 1]; }
  // The side it began on. One that was left within a minute was only the wrong button.
  bool beganRight() const {
    for (uint8_t i = 0; i < sides.count; ++i) {
      const Sides::Side& one = sides.side[i];
      if (!one.end || one.end >= one.at + minute) return one.right;
    }
    return sides.side[0].right;
  }
};

}  // namespace

struct Api::Talk {
  Talk(Api& api, const ApiRequest& request, JsonOut& out);
  int tap();
  int say();

 private:
  // Who and what it's about
  Json shared(uint8_t kind) const;
  Record nextChild(uint32_t after) const;
  void take(const Record& entry);
  bool pick(const char* wanted);
  int stranger(const char* wanted);
  bool isTheirs(const Record& entry) const { return entry.value(fieldChildren, 1) >> (child - 1) & 1; }
  Record running(uint32_t wanted) const;
  Record newest(uint32_t wanted, uint8_t having = 0, uint32_t phone = 0) const;
  Record justNow(uint8_t kind) const;
  bool told(const Record& entry) const;

  // One tap
  int read();
  int may(uint32_t wanted, const char* what);
  int may(uint8_t kind) { return may(maskOf(kind), plurals[kind]); }
  void add(uint8_t kind, bool runs = false);
  void change(const char* op, const Record& entry);
  int send(int open);
  int save(int open);
  int confirm();
  int already(const Record& entry);
  void recite(const Record& entry);
  void recite(const Nursing& feed, const Record& entry);
  int diaper(uint32_t what);
  int milk(uint8_t kind);
  void guess(bool ml, bool contents);
  int moment(uint8_t kind);
  int note();
  int nurse(int side, bool guessed);
  int side(bool right);
  int feedByTurn();
  int stopFeed();
  int asleep();
  int awake();
  int begin(uint32_t wanted);
  int end(const Record& entry);
  bool isTwice(const Record& entry) const;
  int toggle(uint32_t wanted);
  int busy(const Record& entry);
  void unended(const Record& entry);

  // One question
  void answer(int about, bool brief);
  void aboutFeed(bool brief);
  void aboutDiaper();
  void aboutSleep(bool brief);
  void aboutMedicine();
  void aboutDay(bool brief);
  int room();
  bool nothing(const Record& entry, const char* what);
  uint32_t dayStart() const;

  int tell(const char* sentence, int status = 200) {
    speech.say(out, sentence, is);
    return status;
  }
  void list(const char* choices);

  Api& api;
  const ApiRequest& request;
  const Who& who;
  JsonOut& out;
  JsonOut json;  // The change, written as a phone would send it
  const uint32_t utc;
  Speech speech;
  Facts is;
  bool fahrenheit = false;

  char word[64] = "";  // The last one that was read
  int what = 0;
  int tenths = nobodyKnows;  // Of a milliliter
  Json text;
  char source[16] = "";
  bool several = false;  // Children. Only then do the answers name one, as in the app.
  uint8_t child = 1;
  char name[128] = "";
  Record done;  // What was saved
};

int Api::tap(const ApiRequest& request, JsonOut& out) {
  const int allowed = allowWriting(request, out);
  return allowed == 200 ? Talk(*this, request, out).tap() : allowed;
}

int Api::say(const ApiRequest& request, JsonOut& out) { return Talk(*this, request, out).say(); }

Api::Talk::Talk(Api& api, const ApiRequest& request, JsonOut& out)
    : api(api), request(request), who(request.who), out(out), json(api.scratch_->held), utc(api.utc(request.now)) {
  api.scratch_->held.clear();
  api.digest(request.now);
  const Record first = nextChild(0);
  several = first.present() && nextChild(first.value(kinds::fieldNumber)).present();
  if (several) is.who = name;
  speech.now = utc;
  speech.zone.parse(api.settings_.values().zoneRule);
  char country[3] = "";
  shared(kinds::kindFamily)["country"].text(country, sizeof country);
  speech.twelve = placeOf(country, by24) < 0;
  // Until somebody chooses, the country does, as in the app.
  const bool american = placeOf(country, "US|LR|MM") >= 0;
  const Json units = shared(kinds::kindUnits), volume = units["volume"], temperature = units["temperature"];
  speech.ounces = volume.present() ? volume.is("oz") : american;
  fahrenheit = temperature.present() ? temperature.is("F") : american;
}

// ---- Who and what it's about ----

// One of the settings that the family shares, as the app wrote it
Json Api::Talk::shared(uint8_t kind) const {
  const Record entry = api.log_.latest(kind);
  Field json;
  if (!entry.present() || entry.removed() || !entry.find(kinds::fieldJson, json) || !json.bytes) return Json();
  return Json::parse(reinterpret_cast<const char*>(json.data), json.value);
}

Record Api::Talk::nextChild(uint32_t after) const {
  Record next;
  uint32_t lowest = maxChildren + 1;
  api.log_.all([&](uint32_t, const Record& entry) {
    const uint32_t number = entry.kind() == kinds::kindChild && !entry.removed() ? entry.value(kinds::fieldNumber) : 0;
    if (number <= after || number >= lowest) return;
    lowest = number;
    next = entry;
  });
  return next;
}

void Api::Talk::take(const Record& entry) {
  child = uint8_t(entry.value(kinds::fieldNumber));
  Field json;
  if (!entry.find(kinds::fieldJson, json) || !json.bytes ||
      !Json::parse(reinterpret_cast<const char*>(json.data), json.value)["name"].text(name, sizeof name)) {
    name[0] = '\0';
  }
  trim(name);
  if (several && !*name) snprintf(name, sizeof name, "Baby %u", unsigned(child));
}

// By name, by number, or the first one if it's empty
bool Api::Talk::pick(const char* wanted) {
  const long number = strtol(wanted, nullptr, 10);
  Record entry = nextChild(0);
  if (!entry.present()) return !*wanted || number == 1;  // Nobody has written down a child yet.
  for (; entry.present(); entry = nextChild(child)) {
    take(entry);
    if (!*wanted || number == child || (*name && strcasecmp(wanted, name) == 0)) return true;
  }
  return false;
}

int Api::Talk::stranger(const char* wanted) {
  is.what = wanted;
  tell("No child named {what}.");
  const char* before = " Use ";
  for (Record entry = nextChild(0); entry.present();) {
    take(entry);
    if (!*name) break;  // The only child, and without a name
    out.append(before, strlen(before));
    out.append(name, strlen(name));
    entry = nextChild(child);
    before = entry.present() && nextChild(entry.value(kinds::fieldNumber)).present() ? ", " : " or ";
    if (!entry.present()) tell(".");
  }
  return 400;
}

Record Api::Talk::running(uint32_t wanted) const {
  for (uint8_t i = 0; i < api.runningCount_; ++i) {
    const Record entry = api.log_.latest(api.scratch_->running[i]);
    if (entry.kind() > kinds::lastCare || !(wanted >> entry.kind() & 1)) continue;  // A backup may say that anything runs.
    // Whose tab was open when somebody began to pump says nothing.
    if (wanted == pumps || isTheirs(entry)) return entry;
  }
  return Record();
}

// Their newest entry of these kinds, perhaps with a certain field, or by a certain phone. What a phone with a wrong
// clock put in the future is left out.
Record Api::Talk::newest(uint32_t wanted, uint8_t having, uint32_t phone) const {
  Record best;
  Field field;
  api.log_.all([&](uint32_t, const Record& entry) {
    if (entry.kind() > kinds::lastCare || !(wanted >> entry.kind() & 1) || entry.removed() || !isTheirs(entry)) return;
    if (entry.at() > utc + aheadSeconds || (best.present() && entry.at() < best.at())) return;
    if ((having && !entry.find(having, field)) || (phone && entry.phone() != phone)) return;
    best = entry;
  });
  return best;
}

// What this phone wrote down a moment ago
Record Api::Talk::justNow(uint8_t kind) const {
  const Record entry = newest(maskOf(kind), 0, who.phone);
  return entry.present() && utc - loggedAt(entry) < oneTap ? entry : Record();
}

// A key that can't see the family's care hears nothing from what others wrote.
bool Api::Talk::told(const Record& entry) const { return who.sees(mayCare) || own(entry, who, utc); }

void Api::Talk::list(const char* choices) {
  for (const char* p = choices;;) {
    const size_t size = strcspn(p, "|");
    out.append(p, size);
    if (!p[size]) return;
    p += size + 1;
    tell(strchr(p, '|') ? ", " : " or ");
  }
}

// ---- One tap ----

int Api::Talk::tap() {
  int status = read();
  if (status == 200 && kindsOf[what]) status = may(kindsOf[what]);
  if (status != 200) return status;
  switch (what) {
    case Wet: return diaper(1);
    case Dirty: return diaper(2);
    case Both: return diaper(3);
    case Bottle: return milk(kinds::kindBottle);
    case Left: return side(false);
    case Right: return side(true);
    case Stop: return stopFeed();
    case Feed: return toggle(feeds);
    case Asleep: return asleep();
    case Awake: return awake();
    case Sleep: return toggle(sleeps);
    case Pump: return toggle(pumps);
    case Bath: return moment(kinds::kindBath);
    case Tummy: return moment(kinds::kindTummy);
  }
  return note();
}

// 200, or the refusal's status with the refusal written, like most of what follows
int Api::Talk::read() {
  Json given[givenCount];
  is.what = word;
  for (Json member = request.body.first(); member.present(); member = member.next()) {
    const int field = member.key(word, sizeof word) ? wordOf(word, fields) : -1;
    if (field < 0) return tell("Unknown field: {what}.", 400);
    if (!member.is("") && !member.isNull()) given[field] = member;
  }
  word[0] = '\0';
  what = given[GivenWhat].text(word, sizeof word) ? wordOf(word, whats) : -1;
  if (strcmp(word, "medicine") == 0) {
    return tell("Not saved. Log medicine in the Clover app.", 400);
  }
  if (what < 0) {
    tell(*word ? "Unknown word: {what}. Use " : "Choose what to log: ");
    list(whats);
    return tell(".", 400);
  }
  text = given[GivenText];
  if (text.present() && what != Note) return tell("The text field is for notes. Remove it.", 400);
  const Json ml = given[GivenMl], oz = given[GivenOz];
  if (ml.present() || oz.present()) {
    if (what != Bottle) return tell("The amount is for bottles. Remove it.", 400);
    int64_t hundredths;
    if (!hundredthsOf(ml.present() ? ml : oz, hundredths)) return tell("Invalid amount. Use a number.", 400);
    // A hundredth of a US fluid ounce is 2.95735295625 tenths of a milliliter.
    const int64_t all = ml.present() ? (hundredths + 5) / 10 : (std::min(hundredths, int64_t(mostTenths)) * 295735296 + 50000000) / 100000000;
    if (all > mostTenths) return tell("This amount is too large.", 400);
    tenths = int(all);
  }
  if (given[GivenSource].present() && !given[GivenSource].text(source, sizeof source)) source[0] = '?';
  if (!utc) return tell(noTimeSay, 409);
  int64_t number;
  const Json wanted = given[GivenChild];
  word[0] = '\0';
  if (wanted.number(number)) snprintf(word, sizeof word, "%lld", static_cast<long long>(number));
  else if (wanted.present() && !wanted.text(word, sizeof word)) return tell("Invalid child. Use one name or number.", 400);
  nameOf(word);
  return pick(word) ? 200 : stranger(word);
}

int Api::Talk::may(uint32_t wanted, const char* what) {
  if (who.uses(wanted)) return 200;
  is.what = what;
  const bool key = who.role == Role::Key;
  tell(key ? "This key" : "This phone");
  tell(" can't log {what}. Change this in Clover, under ");
  return tell(key ? "Settings, 'Siri, stickers, smart home'." : "People and phones.", 403);
}

// A new entry, open for its own fields
void Api::Talk::add(uint8_t kind, bool runs) {
  uint64_t id;
  do esp_fill_random(&id, sizeof id);
  while (id < kinds::firstFreeId);
  json.open('{');
  json.key("op").text("create");
  json.key("entry").open('{');
  json.key("id");
  writeId(json, id);
  json.key("kind").text(kindName(kind));
  json.key("at").number(utc);
  json.key("child").open('[');
  json.number(child);
  json.close(']');
  if (runs) json.key("running").flag(true);
  if (*source) json.key("source").text(source);
}

void Api::Talk::change(const char* op, const Record& entry) {
  json.open('{');
  json.key("op").text(op);
  json.key("id");
  writeId(json, entry.id());
  json.key("base").number(entry.rev());
}

int Api::Talk::send(int open) {
  while (open--) json.close('}');
  Buffer& held = api.scratch_->held;
  Result& result = api.scratch_->results[0];
  api.apply(Json::parse(held.data(), held.size()), request, result);
  if (result.word == Result::Full) return tell(fullSay, 409);
  if (result.word == Result::Refused && strcmp(result.field, "source") == 0) {
    return tell("Unknown source. Remove it.", 400);
  }
  if (result.word != Result::Saved && result.word != Result::Same) {
    return tell("Not saved. Check the last entry in Clover.", 409);
  }
  const int saved = api.commit(request, out);
  if (saved == 200) done = api.log_.latest(result.id);
  return saved;
}

int Api::Talk::save(int open) {
  const int saved = send(open);
  return saved == 200 ? confirm() : saved;
}

int Api::Talk::confirm() {
  if (!done.running() && !done.value(fieldLength)) tell("Saved. ");
  recite(done);
  return 200;
}

int Api::Talk::already(const Record& entry) {
  tell("Already saved. ");
  recite(entry);
  return 200;
}

void Api::Talk::recite(const Record& entry) {
  const bool told = this->told(entry), runs = entry.running();
  is.at = entry.at();
  is.seconds = std::max(minute, clockSpan(is.at, endOf(entry)));
  is.tenths = entry.value(fieldMl);
  switch (entry.kind()) {
    case kinds::kindDiaper:
      is.what = diaperTitles[entry.value(fieldWhat) & 3];
      tell("{what}{for}, {time}.");
      return;
    case kinds::kindBath: tell("Bath{for}, {time}."); return;
    case kinds::kindTummy: tell("Tummy time{for}, {time}."); return;
    case kinds::kindPump:
      tell(runs ? "Pumping started, {time}." : "Pumping ended after {long}. No amount logged.");
      return;
    case kinds::kindSleep:
      if (runs) {
        tell("Sleep started{for}, {time}.");
      } else if (told) {
        tell("Sleep ended{for} after {long}.");
      } else {
        is.at = endOf(entry);
        tell("Sleep ended{for}, {time}.");
      }
      return;
    case kinds::kindBottle:
    case kinds::kindTube:
      if (runs || entry.value(fieldLength)) break;
      is.what = entry.kind() == kinds::kindTube ? "Tube feed" : "Bottle";
      if (Field ml; !entry.find(fieldMl, ml)) tell("{what}{for}, {time}. No amount logged.");
      else if (!assumes(entry, fieldMl)) tell("{what}{for}, {much}, {time}.");
      else if (who.sees(mayCare)) tell("{what}{for}, {much}, {time}. Same amount as last time.");
      else tell("{what}{for}, {time}. Same amount as last time.");  // That one may be somebody else's.
      return;
  }
  recite(Nursing(entry, utc), entry);
}

void Api::Talk::recite(const Nursing& feed, const Record& entry) {
  is.right = feed.any() && feed.last().right;
  if (entry.running()) {
    tell(!feed.any() ? "Feed started{for}, {time}." : feed.both() ? "Feed started{for}, {time}. Now on the {side} side."
                                                                 : "Feed started{for}, {side} side, {time}.");
    if (assumes(entry, fieldSides) && who.sees(mayCare)) tell(" The last feed started on the {other} side.");
    else if (!feed.any() && entry.kind() == kinds::kindBreast) tell(" No side logged.");
  } else if (!told(entry)) {
    is.at = endOf(entry);
    tell("Feed ended{for}, {time}.");
  } else if (feed.both()) {
    is.seconds = std::max(minute, feed.seconds[is.right]);
    is.others = std::max(minute, feed.seconds[!is.right]);
    tell("Feed ended{for}: {also} on the {other}, {long} on the {side}.");
  } else {
    tell(feed.any() ? "Feed ended{for}: {long} on the {side}." : "Feed ended{for} after {long}.");
  }
}

// 1 is wet, 2 is dirty and 3 is both, as an entry has them. One right after the other is one diaper.
int Api::Talk::diaper(uint32_t what) {
  const Record mine = justNow(kinds::kindDiaper);
  const uint32_t had = mine.present() ? mine.value(fieldWhat) : 0;
  if (had && (had | what) == had) return already(mine);
  if (mine.present()) {
    change("edit", mine);
    json.key("set").open('{');
  } else {
    add(kinds::kindDiaper);
  }
  json.key("d").open('{');
  json.key("what");
  writeChoice(json, had | what, "unknown|wet|dirty|both");
  return save(3);
}

void Api::Talk::guess(bool ml, bool contents) {
  json.key("assumed").open('[');
  if (ml) json.text("ml");
  if (contents) json.text("contents");
  json.close(']');
}

// Without an amount it's as large as the last one. Another amount right after it puts the first one right.
int Api::Talk::milk(uint8_t kind) {
  const Record mine = justNow(kind);
  const bool known = tenths != nobodyKnows;
  if (mine.present() && (!known || uint32_t(tenths) == mine.value(fieldMl))) return already(mine);
  const Record last = mine.present() ? mine : newest(maskOf(kind), fieldMl);
  const uint32_t contents = last.present() ? last.value(fieldContents) : 0;
  if (mine.present()) {
    change("edit", mine);
    json.key("set").open('{');
  } else {
    add(kind);
  }
  guess(!known && last.present(), contents);
  json.key("d").open('{');
  if (known || last.present()) json.key("ml").number(known ? tenths : last.value(fieldMl), 1);
  if (contents) {
    json.key("contents");
    writeChoice(json, contents, kinds::contents);
  }
  return save(3);
}

int Api::Talk::moment(uint8_t kind) {
  const Record mine = justNow(kind);
  if (mine.present()) return already(mine);
  add(kind);
  return save(2);
}

int Api::Talk::note() {
  char* words = api.scratch_->text;
  static_assert(sizeof api.scratch_->text > noteMost, "A whole note fits");
  size_t size = 0;
  if (!text.isString()) return tell("Add a field named text with the note.", 400);
  if (!text.text(words, sizeof api.scratch_->text, &size) || size > noteMost) return tell("This note is too long.", 400);
  Field had;
  const Record mine = justNow(kinds::kindNote);
  const bool again = mine.present() && mine.find(fieldNote, had) && had.value == size && memcmp(had.data, words, size) == 0;
  int saved = 200;
  if (!again) {
    add(kinds::kindNote);
    json.key("note").text(words, size);
    saved = send(2);
  }
  if (saved != 200) return saved;
  // Reading it back shows what Siri understood. A long one would take too long.
  if (size > 160) return tell(again ? "Note already saved." : "Note saved.");
  tell(again ? "Already saved: " : "Saved: ");
  out.append(words, size);
  return 200;
}

// Begins a breastfeed
int Api::Talk::nurse(int side, bool guessed) {
  add(kinds::kindBreast, true);
  if (guessed) {
    json.key("assumed").open('[');
    json.text("sides");
    json.close(']');
  }
  json.key("d").open('{');
  if (side != nobodyKnows) {
    json.key("sides").open('[');
    json.open('{');
    json.key("side").text(side ? "right" : "left");
    json.key("at").number(utc);
    json.close('}');
    json.close(']');
  }
  return save(3);
}

// Begins on this side, or changes over to it
int Api::Talk::side(bool right) {
  const Record feed = running(feeds);
  if (!feed.present()) return nurse(right, false);
  if (feed.kind() != kinds::kindBreast || forgotten(feed, utc)) return busy(feed);
  const Nursing so(feed, utc);
  const bool told = this->told(feed), first = !so.any(), same = !first && so.last().right == right;
  is.right = right;
  is.seconds = first ? 0 : clockSpan(so.last().at, utc);
  if (same && so.sides.open()) {
    if (is.seconds < oneTap) return already(feed);
    return tell(told ? "The {side} side already started{for} {long} ago." : "The {side} side already started{for}.");
  }
  // Right after it began, this puts the side right. A feed without one began on this side.
  const bool wrong = so.sides.count == 1 && feed.phone() == who.phone && is.seconds < oneTap;
  if (wrong) {
    change("edit", feed);
    json.key("set").open('{');
    json.key("assumed").null();
    json.key("d").open('{');
    json.key("sides").open('[');
    json.open('{');
  } else {
    change("switch", feed);
  }
  json.key("side").text(right ? "right" : "left");
  json.key("at").number(first || wrong ? feed.at() : std::max(utc, so.last().at));
  if (wrong) {
    json.close('}');
    json.close(']');
    json.close('}');
  }
  const int saved = send(wrong ? 2 : 1);
  if (saved != 200) return saved;
  if (first || wrong || same) return confirm();
  is.at = utc;
  return tell(told ? "Switched to the {side} side{for} after {long} on the {other}." : "Switched to the {side} side{for}, {time}.");
}

// As the large button in the app: a bottle for a baby who has those, or the side that didn't begin the last feed, so
// that each has its turn at being first
int Api::Talk::feedByTurn() {
  const Json how = shared(kinds::kindFamily)["feeds"];
  const Record last = newest(feeds);
  uint8_t kind = how.is("bottle") ? kinds::kindBottle : how.is("tube") ? kinds::kindTube : kinds::kindBreast;
  if ((!how.present() || how.is("see")) && last.present()) kind = last.kind();
  const int allowed = may(kind);
  if (allowed != 200) return allowed;
  if (kind != kinds::kindBreast) return milk(kind);
  const Record before = newest(maskOf(kinds::kindBreast));
  if (!before.present() || utc - std::min(utc, before.at()) >= turnHolds) return nurse(nobodyKnows, false);
  const Nursing had(before, utc);
  return had.any() ? nurse(!had.beganRight(), true) : nurse(nobodyKnows, false);
}

int Api::Talk::stopFeed() {
  const int allowed = may(feeds, "feeds");
  if (allowed != 200) return allowed;
  const Record feed = running(feeds);
  if (feed.present()) return end(feed);
  const Record last = newest(feeds);
  if (last.present() && last.value(fieldLength) && utc - std::min(utc, endOf(last)) < oneTap) return already(last);
  return tell("No feed is running{for}.");
}

int Api::Talk::asleep() {
  const Record sleep = running(sleeps);
  if (!sleep.present()) return begin(sleeps);
  if (forgotten(sleep, utc)) return busy(sleep);
  is.at = sleep.at();
  return tell(told(sleep) ? "Sleep already started{for}, {time}." : "Sleep already started{for}.");
}

int Api::Talk::awake() {
  const Record sleep = running(sleeps);
  if (sleep.present()) return end(sleep);
  const Record last = newest(sleeps, fieldLength);
  const uint32_t since = last.present() ? utc - std::min(utc, endOf(last)) : day;
  if (since < oneTap) return already(last);
  is.at = utc - since;
  return tell(since < mostAwake && told(last) ? "Sleep already ended{for}, {time}." : "No sleep is running{for}.");
}

int Api::Talk::begin(uint32_t wanted) {
  if (wanted == feeds) return feedByTurn();
  add(wanted == sleeps ? kinds::kindSleep : kinds::kindPump, true);
  return save(2);
}

int Api::Talk::end(const Record& entry) {
  const int allowed = may(entry.kind());
  if (allowed != 200) return allowed;
  const bool late = forgotten(entry, utc);
  const Nursing feed(entry, utc);
  change("stop", entry);
  // Another phone's clock may be a little ahead.
  json.key("end").number(std::max(utc, feed.any() ? std::max(feed.last().at, feed.last().end) : entry.at()));
  const int saved = send(1);
  if (saved != 200) return saved;
  confirm();
  return late ? tell(" You can edit the end time in Clover.") : 200;
}

// Whether this phone began it a moment ago, or ended it. A sticker that's read twice does that.
bool Api::Talk::isTwice(const Record& entry) const {
  const bool runs = entry.running();
  const uint32_t phone = runs ? entry.phone() : entry.value(fieldEditedPhone);
  return phone == who.phone && utc - (runs ? loggedAt(entry) : entry.value(fieldEditedAt)) < oneTap;
}

// One sticker for both ends: what's running stops, and otherwise it begins.
int Api::Talk::toggle(uint32_t wanted) {
  const Record now = running(wanted), last = now.present() ? now : newest(wanted, fieldLength);
  if (last.present() && isTwice(last)) return already(last);
  return !now.present() ? begin(wanted) : forgotten(now, utc) ? busy(now) : end(now);
}

// Another one can't begin beside it, and only a person knows when it ended.
int Api::Talk::busy(const Record& entry) {
  unended(entry);
  return tell(" Add the end time in Clover, then try again.", 409);
}

void Api::Talk::unended(const Record& entry) {
  is.at = entry.at();
  is.what = entry.kind() == kinds::kindSleep ? "sleep" : "feed";
  tell(entry.kind() == kinds::kindPump ? "Last pumping" : "{last} {what}");
  tell(told(entry) ? " started {time}, {ago}, and has no end time." : " has no end time.");
}

// ---- One question ----

int Api::Talk::say() {
  char asked[24] = "", wanted[64] = "";
  queryText(request.query, "about", asked, sizeof asked);
  queryText(request.query, "child", wanted, sizeof wanted);
  while (!soundUtf8(wanted, strlen(wanted))) wanted[strlen(wanted) - 1] = '\0';  // Clover says it back, and that has to be text.
  nameOf(wanted);
  const int about = wordOf(asked, questions);
  if (about < 0) {
    tell("Ask about ");
    list(questions);
    return tell(".", 400);
  }
  if (about == AboutRoom) return room();
  if (!who.sees(mayCare)) return tell("This key has no access to care. Turn on Care in Clover, under Settings, 'Siri, stickers, smart home'.", 403);
  if (!utc) return tell(noTimeSay, 409);
  if (*wanted || !several) {
    if (!pick(wanted)) return stranger(wanted);
    answer(about, false);
    return 200;
  }
  uint8_t n = 0;
  for (Record entry = nextChild(0); entry.present(); entry = nextChild(child)) {
    if (n++) tell(" ");
    take(entry);
    answer(about, true);
  }
  return 200;
}

// brief: there's more than one child to tell about.
void Api::Talk::answer(int about, bool brief) {
  switch (about) {
    case AboutFeed: return aboutFeed(brief);
    case AboutDiaper: return aboutDiaper();
    case AboutSleep: return aboutSleep(brief);
    case AboutMedicine: return aboutMedicine();
    case AboutDay: return aboutDay(brief);
  }
}

// Says so if there's nothing to tell, or if somebody may have forgotten to end it.
bool Api::Talk::nothing(const Record& entry, const char* what) {
  is.what = what;
  if (!entry.present()) return tell("No {what}{for} yet.");
  is.at = entry.at();
  is.seconds = clockSpan(is.at, utc);
  if (!forgotten(entry, utc)) return false;
  unended(entry);
  return true;
}

void Api::Talk::aboutFeed(bool brief) {
  // A bottle given during a breastfeed doesn't end it.
  const Record now = running(feeds), feed = now.present() ? now : newest(feeds);
  if (nothing(feed, "feeds")) return;
  const Nursing so(feed, utc);
  is.right = so.any() && so.last().right;
  if (now.present()) {
    tell(several ? "{who}'s current feed started {time}, " : "Current feed started {time}, ");
    if (!brief && so.any() && !so.both()) tell("{side} side, ");
    tell("{ago}.");
    // How long it has been on this side tells a parent more than the whole.
    is.seconds = std::max(minute, so.seconds[is.right]);
    if (!brief && so.both()) tell(" On the {side} side for {long}.");
    return;
  }
  tell("{last} feed {time}, ");
  if (brief) {
    tell("{ago}.");
    return;
  }
  Field ml;
  if (feed.kind() == kinds::kindBreast) {
    if (so.any()) tell(so.both() ? "both sides, {side} side last, " : "{side} side, ");
  } else {
    tell(feed.kind() == kinds::kindTube ? "tube, " : "bottle, ");
    const bool much = feed.find(fieldMl, ml);
    is.tenths = ml.value;
    if (much) tell("{much}, ");
  }
  tell("{ago}.");
  is.seconds = std::max(minute, clockSpan(is.at, endOf(feed)));
  if (feed.kind() == kinds::kindBreast && feed.value(fieldLength)) tell(" It lasted {long}.");
}

void Api::Talk::aboutDiaper() {
  const Record diaper = newest(maskOf(kinds::kindDiaper));
  if (nothing(diaper, "diapers")) return;
  is.what = diaperWords[diaper.value(fieldWhat) & 3];
  tell("{last} diaper {time}, {what}{ago}.");
}

void Api::Talk::aboutSleep(bool brief) {
  const Record now = running(sleeps), sleep = now.present() ? now : newest(sleeps, fieldLength);
  if (nothing(sleep, "sleep")) return;
  if (now.present()) {
    tell(several ? "{who} has been asleep for {long}, since {time}." : "Asleep for {long}, since {time}.");
    return;
  }
  const uint32_t slept = std::max(minute, clockSpan(sleep.at(), endOf(sleep)));
  is.at = endOf(sleep);
  is.seconds = clockSpan(is.at, utc);
  if (is.seconds >= mostAwake) {
    tell("{last} sleep ended {time}, {ago}.");
    return;
  }
  tell(several ? "{who} has been awake for {long}, since {time}." : "Awake for {long}, since {time}.");
  is.seconds = slept;
  if (!brief) tell(" The last sleep was {long}.");
}

// As the family wrote it. Nothing is counted or worked out.
void Api::Talk::aboutMedicine() {
  constexpr int most = 5;
  auto words = [&](const Record& dose, uint8_t field, const char* before) {
    Field text;
    if (!dose.find(field, text) || !text.bytes || !text.value) return false;
    out.append(before, strlen(before));
    out.append(reinterpret_cast<const char*>(text.data), text.value);
    return true;
  };
  const uint32_t count = api.newestSince(maskOf(kinds::kindMedicine), utc - day + 1);
  int told = 0;
  for (uint32_t i = 0; i < count; ++i) {
    const Record& dose = api.scratch_->found[i].record;
    if (!isTheirs(dose) || dose.at() > utc + aheadSeconds) continue;
    is.at = dose.at();
    if (++told > most) break;
    if (told == 1) {
      tell("{last} medicine: ");
      const bool named = words(dose, fieldName, ""), amount = words(dose, fieldAmount, named ? ", " : "");
      if (amount) words(dose, fieldUnit, " ");
      tell(named || amount ? ", {time}, {ago}." : "{time}, {ago}.");
    } else {
      tell(told == 2 ? " Before that: " : ", ");
      if (!words(dose, fieldName, "")) tell("medicine");
      tell(" at {time}");
    }
  }
  if (told > 1) tell(".");
  if (told > most) tell(" See all in Clover.");
  if (!told) tell("No medicine{for} in the last 24 hours.");
}

// The family's day begins at its own hour, such as six in the morning.
uint32_t Api::Talk::dayStart() const {
  int64_t minutes;
  if (!shared(kinds::kindFamily)["dayStart"].number(minutes) || minutes < 0 || minutes >= 1440) minutes = 360;
  const CivilTime t = speech.zone.local(utc);
  const uint32_t wall = t.hour * hour + t.minute * minute + t.second;
  const uint32_t from = utc - (wall + day - uint32_t(minutes) * 60) % day;
  return from + uint32_t(speech.zone.offsetAt(utc) - speech.zone.offsetAt(from));  // The clocks may have changed since.
}

// What the app's page about a day adds up, no more
void Api::Talk::aboutDay(bool brief) {
  uint32_t fed = 0, fedUntil = 0, diapers = 0, milk = 0, longest = 0;
  bool bottles = false, tubes = false, unknown = false;
  // Oldest first
  for (uint32_t i = api.newestSince(feeds | sleeps | maskOf(kinds::kindDiaper), dayStart()); i--;) {
    const Record& entry = api.scratch_->found[i].record;
    const uint8_t kind = entry.kind();
    const uint32_t end = entry.running() ? utc : endOf(entry);
    if (entry.at() > utc || !isTheirs(entry)) continue;
    if (kind == kinds::kindDiaper) {
      ++diapers;
    } else if (kind == kinds::kindSleep) {
      longest = std::max(longest, clockSpan(entry.at(), end));
    } else {
      // What begins within half an hour of the end of the one before is still the same feed: a top-up, or the other side.
      fed += !fedUntil || entry.at() >= fedUntil + hour / 2;
      fedUntil = std::max(fedUntil, end);
      if (kind == kinds::kindBreast || entry.running()) continue;
      Field ml;
      (kind == kinds::kindTube ? tubes : bottles) = true;
      unknown |= !entry.find(fieldMl, ml);
      milk += ml.value;
    }
  }
  if (!fed && !diapers && !longest) {
    tell("No feeds, diapers or sleep{for} today.");
    return;
  }
  tell(several ? "{who} today: " : "Today: ");
  is.count = fed;
  is.tenths = milk;
  is.seconds = std::max(minute, longest);
  if (fed) tell(fed == 1 ? "1 feed" : "{count} feeds");
  // A sum that leaves some out would mislead.
  if ((bottles || tubes) && !unknown && !brief) {
    tell(!tubes ? ", {much} by bottle" : bottles ? ", {much} by bottle and tube" : ", {much} by tube");
  }
  if (fed && diapers) tell(", ");
  is.count = diapers;
  if (diapers) tell(diapers == 1 ? "1 diaper" : "{count} diapers");
  if (!fed && !diapers) tell("longest sleep {long}.");
  else tell(longest && !brief ? ". Longest sleep {long}." : ".");
}

int Api::Talk::room() {
  if (!who.sees(mayRoom)) return tell("This key has no access to the room. Turn on Room in Clover, under Settings, 'Siri, stickers, smart home'.", 403);
  const Readings now = api.state_.snapshot();
  const Reading& warmth = now.temperature;
  const bool missing = warmth.quality == Quality::Missing;
  if (warmth.quality == Quality::Warming || (missing && now.co2.quality == Quality::Warming)) {
    return tell("The air sensor is warming up. This takes less than a minute.");
  }
  if (missing) return tell("The air sensor isn't responding.");
  char degrees[12];
  snprintf(degrees, sizeof degrees, "%ld", lroundf(fahrenheit ? warmth.value * 1.8f + 32 : warmth.value));
  is.what = degrees;
  tell(warmth.quality == Quality::Reduced ? "About {what} degrees" : "{what} degrees");
  if (api.state_.board().stuffy) return tell(", stuffy air.");
  return tell(now.co2.quality == Quality::Good ? ", fresh air." : ".");
}

}  // namespace clover
