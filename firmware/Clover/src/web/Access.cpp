#include "Access.h"
#include <Preferences.h>
#include <esp_random.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <algorithm>
#include "../core/FlashGate.h"
#include "../store/Record.h"
#include "../store/Settings.h"
#include "../update/Sha256.h"

namespace clover {

namespace {

constexpr const char* space = "access";
constexpr const char* nextKey = "next";
constexpr const char* claimedKey = "claimed";
constexpr size_t placeText = 256;

// Short, unlike each other, and nothing a tired parent could misread.
constexpr const char* firstWord[] = {
    "amber",  "autumn", "brave",  "bright", "busy",   "calm",   "cheery", "clever", "cloudy", "copper", "cosy",
    "curly",  "dancing", "dusty", "early",  "fancy",  "fluffy", "gentle", "giant",  "golden", "happy",  "hidden",
    "humble", "jolly",  "kind",   "lazy",   "little", "lucky",  "merry",  "misty",  "mossy",  "patient", "plucky",
    "polite", "proud",  "purple", "quick",  "quiet",  "rosy",   "royal",  "rusty",  "sandy",  "shiny",  "silver",
    "sleepy", "snowy",  "spotted", "steady", "striped", "sunny", "swift", "tall",   "tidy",   "tiny",   "velvet",
    "violet", "warm",   "wavy",   "wild",   "windy",  "winter", "wise",   "woolly", "yellow"};
constexpr const char* secondWord[] = {
    "acorn",  "apple",  "badger", "basket", "bear",   "beetle", "button", "candle", "canoe",  "castle", "cherry",
    "clover", "comet",  "daisy",  "dolphin", "drum",  "eagle",  "feather", "fern",  "finch",  "fox",    "garden",
    "guitar", "harbor", "hedgehog", "island", "jacket", "kettle", "kite", "ladder", "lantern", "lemon", "maple",
    "meadow", "mitten", "moon",   "mountain", "otter", "owl",   "panda",  "pebble", "penguin", "piano", "planet",
    "pocket", "pumpkin", "puppy", "rabbit", "river",  "robin",  "rocket", "saddle", "spoon",  "squirrel", "star",
    "teapot", "tiger",  "tulip",  "turtle", "umbrella", "walnut", "whale", "willow", "window"};
constexpr uint32_t words = 64;
static_assert(sizeof firstWord / sizeof firstWord[0] == words && sizeof secondWord / sizeof secondWord[0] == words,
              "Each phrase takes one of 64 words from each list");

uint32_t random32() {
  uint32_t random;
  esp_fill_random(&random, sizeof random);
  return random;
}

void hashOf(const char* text, uint8_t (&out)[32]) {
  Sha256 hash;
  hash.update(reinterpret_cast<const uint8_t*>(text), strlen(text));
  hash.finish(out);
}

bool same(const uint8_t (&a)[32], const uint8_t (&b)[32]) { return sameBytes(a, b, 32); }

bool isSet(const uint8_t (&hash)[32]) {
  for (uint8_t byte : hash) {
    if (byte) return true;
  }
  return false;
}

void hexOf(const uint8_t* bytes, size_t size, char* out) {
  for (size_t i = 0; i < size; ++i) snprintf(out + 2 * i, 3, "%02x", bytes[i]);
}

bool readHash(const char* text, uint8_t (&out)[32]) {
  if (strspn(text, "0123456789abcdef") != 64) return false;
  for (int b = 0; b < 32; ++b) {
    const char pair[3] = {text[2 * b], text[2 * b + 1], '\0'};
    out[b] = uint8_t(strtoul(pair, nullptr, 16));
  }
  return true;
}

void makeCode(Access::Code& out) { snprintf(out, sizeof out, "%08lu", (unsigned long)(random32() % 100000000)); }

void keyOf(uint8_t place, char (&out)[8]) { snprintf(out, sizeof out, "p%u", unsigned(place + 1)); }

template <size_t size>
void copyText(char (&out)[size], const char* text) { snprintf(out, size, "%s", text); }

}  // namespace

void Access::makeToken(Token& out) {
  uint8_t random[tokenDigits / 2];
  esp_fill_random(random, sizeof random);
  hexOf(random, sizeof random, out);
}

// The main loop holds the flash gate for its whole turn, so the gate always comes before lock_ here.

// "<token's hash> <code's hash> <role> <person> <phone> <may> <ends> <codeEnds> <name>"
bool Access::readPlace(const char* text, Place& out) {
  if (strlen(text) < 130 || !readHash(text, out.token) || text[64] != ' ' || !readHash(text + 65, out.code)) return false;
  unsigned role, person;
  unsigned long phone, may, ends, codeEnds;
  int name = 0;
  if (sscanf(text + 129, " %u %u %lu %lu %lu %lu%n", &role, &person, &phone, &may, &ends, &codeEnds, &name) != 6) return false;
  if (role < 1 || role > 3 || person > maxPeople || phone < 1 || phone > UINT32_MAX) return false;
  text += 129 + name;
  if (*text != ' ' || strlen(text + 1) > nameBytes) return false;
  out.phone = uint32_t(phone);
  out.codeEnds = uint32_t(codeEnds);
  out.grant.role = Role(role);
  out.grant.person = uint8_t(person);
  out.grant.may = uint32_t(may);
  out.grant.ends = uint32_t(ends);
  copyText(out.grant.name, text + 1);
  return true;
}

bool Access::savePlace(uint8_t i, const Place& place) {
  char key[8], text[placeText];
  keyOf(i, key);
  hexOf(place.token, 32, text);
  text[64] = ' ';
  hexOf(place.code, 32, text + 65);
  const Grant& grant = place.grant;
  snprintf(text + 129, sizeof text - 129, " %u %u %lu %lu %lu %lu %s", unsigned(grant.role), unsigned(grant.person),
           (unsigned long)place.phone, (unsigned long)grant.may, (unsigned long)grant.ends, (unsigned long)place.codeEnds,
           grant.name);
  Preferences flash;
  const bool saved = flash.begin(space, false, Settings::partition) && flash.putString(key, text) == strlen(text);
  flash.end();
  return saved;
}

void Access::begin() {
  std::lock_guard<std::mutex> hold(lock_);
  makeCode(code_);
  // Opened for writing, so a new Clover's empty list and a list that can't be read are told apart.
  Preferences flash;
  if (!flash.begin(space, false, Settings::partition)) return;
  broken_ = false;
  claimed_ = flash.isKey(claimedKey);
  char text[placeText];
  if (flash.isKey(nextKey)) {
    flash.getString(nextKey, text, sizeof text);
    next_ = uint32_t(strtoul(text, nullptr, 10));
    if (!next_) {
      next_ = 1;
      broken_ = true;
    }
  }
  for (uint8_t i = 0; i < maxPlaces; ++i) {
    char key[8];
    keyOf(i, key);
    if (!flash.isKey(key)) continue;
    text[0] = '\0';
    flash.getString(key, text, sizeof text);
    if (!readPlace(text, places_[i])) {
      places_[i] = Place();
      broken_ = true;
    } else if (places_[i].phone >= next_) {
      next_ = places_[i].phone + 1;
    }
  }
  flash.end();
}

Access::State Access::stateLocked(bool hasEntries) const {
  const bool open = !broken_ && !hasEntries && !claimed_;
  for (const Place& place : places_) {
    if (place.grant.role == Role::Parent && !open) return State::Claimed;
  }
  return open ? State::Open : State::Recovery;
}

Access::State Access::state(bool hasEntries) const {
  std::lock_guard<std::mutex> hold(lock_);
  return stateLocked(hasEntries);
}

bool Access::over(const Place& place, uint32_t utc) {
  if (!utc) return place.grant.may & mayNoMore;
  return (place.grant.ends && utc >= place.grant.ends) || (!isSet(place.token) && place.codeEnds && utc >= place.codeEnds);
}

Who Access::whoOf(const Place& place) {
  Who who;
  who.role = place.grant.role;
  who.person = place.grant.person;
  who.phone = place.phone;
  who.may = place.grant.may;
  who.ends = place.grant.ends;
  return who;
}

Who Access::who(const char* token, uint32_t now, uint32_t utc) {
  if (strlen(token) != tokenDigits) return Who();
  Hash hash;
  hashOf(token, hash);
  Who who;
  bool first = false, ended = false;
  {
    std::lock_guard<std::mutex> hold(lock_);
    for (Place& place : places_) {
      if (place.grant.role == Role::None) continue;
      ended |= over(place, utc) && !(place.grant.may & mayNoMore);
      if (!isSet(place.token) || !same(place.token, hash)) continue;
      if (over(place, utc)) {
        who.ended = true;
        who.ends = place.grant.ends;
        continue;
      }
      who = whoOf(place);
      place.seen = true;
      place.seenAt = now;
      first = isSet(place.code) || (who.parent() && !claimed_);
      for (const Request& request : requests_) first |= request.id && request.phone == place.phone;
      first |= handover_.phone == place.phone;
    }
  }
  if (first) firstUse(who.phone);
  if (ended) noteEnds(utc);
  return who;
}

// The phone has its token, so what let it in stops working. If that can't be saved, it holds until a
// restart, and the next use of the token tries again after that.
void Access::firstUse(uint32_t phone) {
  std::lock_guard<std::mutex> burst(flashGate());
  std::lock_guard<std::mutex> hold(lock_);
  for (Request& request : requests_) {
    if (request.phone == phone) request = Request();
  }
  if (handover_.phone == phone) handover_ = Handover();
  const int i = placeOf(phone);
  if (i < 0) return;
  if (isSet(places_[i].code)) {
    memset(places_[i].code, 0, sizeof places_[i].code);
    savePlace(uint8_t(i), places_[i]);
  }
  if (places_[i].grant.role == Role::Parent && !claimed_) {
    claimed_ = true;
    Preferences flash;
    if (flash.begin(space, false, Settings::partition)) flash.putString(claimedKey, "1");
    flash.end();
  }
  ++version_;
}

// With any phone's request, not only the one whose time is up. If it can't be saved, it holds until a restart.
void Access::noteEnds(uint32_t utc) {
  std::lock_guard<std::mutex> burst(flashGate());
  std::lock_guard<std::mutex> hold(lock_);
  for (uint8_t i = 0; i < maxPlaces; ++i) {
    Place& place = places_[i];
    if (place.grant.role == Role::None || !over(place, utc) || (place.grant.may & mayNoMore)) continue;
    place.grant.may |= mayNoMore;
    savePlace(i, place);
  }
}

bool Access::stillIn(uint32_t phone, uint32_t utc) const {
  std::lock_guard<std::mutex> hold(lock_);
  const int i = placeOf(phone);
  return i >= 0 && !over(places_[i], utc);
}

bool Access::setupCode(bool hasEntries, Code& out) const {
  std::lock_guard<std::mutex> hold(lock_);
  if (stateLocked(hasEntries) != State::Open) return false;
  memcpy(out, code_, sizeof out);
  return true;
}

Access::Outcome Access::handover(uint32_t hold, bool hasEntries, uint32_t now, Code& out, uint32_t& leftMs) {
  std::lock_guard<std::mutex> lock(lock_);
  const bool open = stateLocked(hasEntries) == State::Open;
  if (!open && !hold) return Outcome::Closed;
  const bool fresh = hold > usedHold_;  // It hasn't let in a phone yet.
  const bool live = handover_.code[0] && now - handover_.at < handoverMs;
  if (!live || (!open && handover_.hold != hold)) {
    if (!open && !fresh) return Outcome::Closed;
    handover_ = Handover();
    makeCode(handover_.code);
    handover_.at = now;
  }
  // A code from before the hold takes it on, so it can't let in one phone and leave the hold for another.
  if (fresh) handover_.hold = hold;
  memcpy(out, handover_.code, sizeof out);
  leftMs = handoverMs - (now - handover_.at);
  return Outcome::Done;
}

Access::Outcome Access::join(const char* code, const char* name, bool hasEntries, uint32_t now, uint32_t utc, Token& token,
                             Who& who, uint32_t hold) {
  std::lock_guard<std::mutex> burst(flashGate());
  std::lock_guard<std::mutex> lock(lock_);
  const State state = stateLocked(hasEntries);
  const bool handed = handover_.code[0] && now - handover_.at < handoverMs && (state == State::Open || handover_.hold);
  if (state == State::Recovery && !handed) return Outcome::Closed;
  if (now - guessedAt_ >= guessWaitMs) guesses_ = 0;
  if (guesses_ >= maxGuesses) return Outcome::TooMany;
  Hash given, setup;
  hashOf(code, given);
  hashOf(code_, setup);
  Hash wanted;
  hashOf(handover_.code, wanted);
  const bool byHandover = handed && same(given, wanted);
  if (byHandover || (state == State::Open && same(given, setup))) {
    if (state == State::Open) {
      places_[0] = Place();  // One whose token was never used
    } else if (handover_.phone) {  // The last answer was lost.
      const int i = placeOf(handover_.phone);
      return i < 0 ? Outcome::WrongCode : renewLocked(uint8_t(i), token, who);
    }
    Grant grant;
    grant.role = Role::Parent;
    grant.person = 1;
    copyText(grant.name, name);
    makeToken(token);
    const Outcome added = addLocked(grant, utc, token, nullptr, who, maxPlaces);
    if (added != Outcome::Done) token[0] = '\0';
    if (added == Outcome::Done && byHandover) {
      handover_.phone = who.phone;
      // The hold in progress is used up even if the code was made before it.
      usedHold_ = std::max(usedHold_, handover_.hold ? handover_.hold : hold);
    }
    return added;
  }
  for (uint8_t i = 0; i < maxPlaces; ++i) {
    const Place& place = places_[i];
    if (place.grant.role == Role::None || !isSet(place.code) || !same(place.code, given) || over(place, utc)) continue;
    // The wrong guesses still count. With its own code, a helper could otherwise go on guessing a parent's.
    if (*name) copyText(places_[i].grant.name, name);
    return renewLocked(i, token, who);
  }
  ++guesses_;
  guessedAt_ = now;
  return Outcome::WrongCode;
}

int Access::placeOf(uint32_t phone) const {
  for (int i = 0; phone && i < maxPlaces; ++i) {
    if (places_[i].grant.role != Role::None && places_[i].phone == phone) return i;
  }
  return -1;
}

// An empty one, or else one that's over. A phone whose time is up keeps its place until it's needed, so
// a parent can give it more time.
int Access::freePlace(uint32_t utc, uint8_t places) const {
  int found = -1;
  for (int i = 0; i < places; ++i) {
    if (places_[i].grant.role == Role::None) return i;
    if (over(places_[i], utc) && (found < 0 || places_[i].phone < places_[found].phone)) found = i;
  }
  return found;
}

Access::Outcome Access::addLocked(const Grant& grant, uint32_t utc, const char* token, const char* code, Who& who,
                                  uint8_t places) {
  const int i = freePlace(utc, places);
  if (i < 0 || next_ == UINT32_MAX) return Outcome::Full;
  Place place;
  place.grant = grant;
  place.phone = next_;
  if (token) hashOf(token, place.token);
  if (code) {
    hashOf(code, place.code);
    place.codeEnds = utc + codeSeconds;
  }
  // The number is used up first, so a power cut between the two can't give it to another phone.
  if (!saveNext(next_ + 1)) return Outcome::NotSaved;
  ++next_;
  if (!savePlace(uint8_t(i), place)) return Outcome::NotSaved;
  places_[i] = place;
  who = whoOf(place);
  ++version_;
  return Outcome::Done;
}

bool Access::saveNext(uint32_t next) {
  char text[12];
  snprintf(text, sizeof text, "%lu", (unsigned long)next);
  Preferences flash;
  const bool saved = flash.begin(space, false, Settings::partition) && flash.putString(nextKey, text) == strlen(text);
  flash.end();
  return saved;
}

// Every stored place but this one, ones that couldn't be read too
bool Access::removePlaces(int but) {
  Preferences flash;
  bool removed = flash.begin(space, false, Settings::partition);
  for (int i = 0; removed && i < maxPlaces; ++i) {
    char key[8];
    keyOf(uint8_t(i), key);
    if (i != but && flash.isKey(key)) removed = flash.remove(key);
  }
  flash.end();
  return removed;
}

// A new token in a place whose last one, if any, never reached its phone
Access::Outcome Access::renewLocked(uint8_t i, Token& token, Who& who) {
  Place place = places_[i];
  makeToken(token);
  hashOf(token, place.token);
  if (!savePlace(i, place)) {
    token[0] = '\0';
    return Outcome::NotSaved;
  }
  places_[i] = place;
  who = whoOf(place);
  ++version_;
  return Outcome::Done;
}

Access::Request* Access::requestLocked(uint32_t id, uint32_t now) {
  for (Request& request : requests_) {
    if (id && request.id == id && now - request.at < requestMs) return &request;
  }
  return nullptr;
}

// For the phone that asked. Only that one has the secret.
Access::Request* Access::requestLocked(uint32_t id, const char* secret, uint32_t now) {
  Request* request = requestLocked(id, now);
  if (!request || strlen(secret) != tokenDigits) return nullptr;
  const bool same = sameBytes(reinterpret_cast<const uint8_t*>(secret), reinterpret_cast<const uint8_t*>(request->secret), tokenDigits);
  return same ? request : nullptr;
}

Access::Outcome Access::ask(const char* name, bool hasEntries, uint32_t now, Request& out) {
  std::lock_guard<std::mutex> hold(lock_);
  if (stateLocked(hasEntries) != State::Claimed) return Outcome::Closed;
  Request* free = nullptr;
  for (Request& request : requests_) {
    if (!request.id || request.answer == Request::Refused || now - request.at >= requestMs) free = &request;
  }
  if (!free) return Outcome::TooMany;
  *free = Request();
  // No two waiting phones show the same phrase.
  bool taken;
  do {
    const uint32_t random = random32();
    snprintf(free->phrase, sizeof free->phrase, "%s %s", firstWord[random % words], secondWord[random / words % words]);
    taken = false;
    for (const Request& request : requests_) taken |= &request != free && strcmp(request.phrase, free->phrase) == 0;
  } while (taken);
  free->id = nextRequest_++;
  free->at = now;
  makeToken(free->secret);
  copyText(free->name, name);
  out = *free;
  ++version_;
  return Outcome::Done;
}

Access::Outcome Access::collect(uint32_t id, const char* secret, uint32_t now, uint32_t utc, Token& token, Who& who) {
  std::lock_guard<std::mutex> burst(flashGate());
  std::lock_guard<std::mutex> hold(lock_);
  Request* request = requestLocked(id, secret, now);
  if (!request) return Outcome::NotFound;
  if (request->answer == Request::Asked) return Outcome::Waiting;
  if (request->answer == Request::Refused) return Outcome::Refused;
  if (request->phone) {  // The last answer was lost.
    const int i = placeOf(request->phone);
    return i < 0 ? Outcome::NotFound : renewLocked(uint8_t(i), token, who);
  }
  makeToken(token);
  const Outcome added = addLocked(request->grant, utc, token, nullptr, who);
  if (added == Outcome::Done) request->phone = who.phone;
  else token[0] = '\0';
  return added;
}

Access::Outcome Access::takeBack(uint32_t id, const char* secret, uint32_t now) {
  std::lock_guard<std::mutex> hold(lock_);
  Request* request = requestLocked(id, secret, now);
  if (!request || request->phone) return Outcome::NotFound;
  *request = Request();
  ++version_;
  return Outcome::Done;
}

Access::Outcome Access::allow(uint32_t id, const Grant& grant, uint32_t now, uint32_t utc) {
  std::lock_guard<std::mutex> hold(lock_);
  Request* request = requestLocked(id, now);
  // Both parents may tap at once. The first answer stands.
  if (!request || request->answer == Request::Refused) return Outcome::NotFound;
  if (request->answer == Request::Allowed) return Outcome::Done;
  if (freePlace(utc) < 0) return Outcome::Full;
  request->answer = Request::Allowed;
  request->at = now;
  request->grant = grant;
  if (!*grant.name) copyText(request->grant.name, request->name);
  ++version_;
  return Outcome::Done;
}

Access::Outcome Access::refuse(uint32_t id, uint32_t now) {
  std::lock_guard<std::mutex> hold(lock_);
  Request* request = requestLocked(id, now);
  if (!request || request->answer == Request::Allowed) return Outcome::NotFound;
  request->answer = Request::Refused;
  ++version_;
  return Outcome::Done;
}

Access::Outcome Access::add(const Grant& grant, uint32_t utc, Token& token, Who& who) {
  std::lock_guard<std::mutex> burst(flashGate());
  std::lock_guard<std::mutex> hold(lock_);
  makeToken(token);
  const Outcome added = addLocked(grant, utc, token, nullptr, who);
  if (added != Outcome::Done) token[0] = '\0';
  return added;
}

Access::Outcome Access::invite(const Grant& grant, uint32_t utc, Code& code, Who& who) {
  if (!utc) return Outcome::NoTime;
  std::lock_guard<std::mutex> burst(flashGate());
  std::lock_guard<std::mutex> hold(lock_);
  makeCode(code);
  return addLocked(grant, utc, nullptr, code, who);
}

Access::Outcome Access::change(uint32_t phone, const Grant& grant) {
  std::lock_guard<std::mutex> burst(flashGate());
  std::lock_guard<std::mutex> hold(lock_);
  const int i = placeOf(phone);
  if (i < 0) return Outcome::NotFound;
  Place place = places_[i];
  const Role role = place.grant.role;
  place.grant = grant;
  place.grant.role = role;
  place.grant.may &= ~mayNoMore;
  if (!savePlace(uint8_t(i), place)) return Outcome::NotSaved;
  places_[i] = place;
  ++version_;
  return Outcome::Done;
}

Access::Outcome Access::remove(uint32_t phone) {
  std::lock_guard<std::mutex> burst(flashGate());
  std::lock_guard<std::mutex> hold(lock_);
  // One whose token may never have reached it doesn't count: it couldn't let anyone in.
  int parents = 0;
  for (const Place& place : places_) {
    bool used = place.grant.role == Role::Parent;
    for (const Request& request : requests_) used &= !request.id || request.phone != place.phone;
    used &= handover_.phone != place.phone;
    parents += used && place.phone != phone;
  }
  const int i = placeOf(phone);
  if (i < 0) return Outcome::NotFound;
  if (places_[i].grant.role == Role::Parent && !parents) return Outcome::LastParent;
  char key[8];
  keyOf(uint8_t(i), key);
  Preferences flash;
  const bool removed = flash.begin(space, false, Settings::partition) && flash.remove(key);
  flash.end();
  if (!removed) return Outcome::NotSaved;
  places_[i] = Place();
  for (Request& request : requests_) {
    if (request.phone == phone) request = Request();
  }
  ++version_;
  return Outcome::Done;
}

uint32_t Access::wrote(uint32_t phone, uint32_t now, uint32_t bytes) {
  std::lock_guard<std::mutex> hold(lock_);
  const int i = placeOf(phone);
  if (i < 0) return 0;
  Place& place = places_[i];
  const uint32_t past = (now - place.wroteAt) / wroteMs;
  place.wroteAt += past * wroteMs;
  return place.wrote = (place.wrote > past ? place.wrote - past : 0) + bytes;
}

Access::Phone Access::phoneOf(const Place& place, uint32_t utc) {
  Phone out;
  out.grant = place.grant;
  out.phone = place.phone;
  out.waiting = !isSet(place.token);
  out.ended = over(place, utc);
  out.seen = place.seen;
  out.seenAt = place.seenAt;
  return out;
}

bool Access::at(uint8_t place, uint32_t utc, Phone& out) const {
  std::lock_guard<std::mutex> hold(lock_);
  if (place >= maxPlaces || places_[place].grant.role == Role::None) return false;
  out = phoneOf(places_[place], utc);
  return true;
}

bool Access::find(uint32_t phone, uint32_t utc, Phone& out) const {
  std::lock_guard<std::mutex> hold(lock_);
  const int i = placeOf(phone);
  if (i >= 0) out = phoneOf(places_[i], utc);
  return i >= 0;
}

bool Access::request(uint8_t place, uint32_t now, Request& out) const {
  std::lock_guard<std::mutex> hold(lock_);
  if (place >= maxRequests) return false;
  const Request& request = requests_[place];
  if (!request.id || request.answer != Request::Asked || now - request.at >= requestMs) return false;
  out = request;
  return true;
}

bool Access::keepOnly(uint32_t phone) {
  std::lock_guard<std::mutex> burst(flashGate());
  std::lock_guard<std::mutex> hold(lock_);
  const int kept = placeOf(phone);
  for (int i = 0; i < maxPlaces; ++i) {
    if (i != kept) places_[i] = Place();
  }
  for (Request& request : requests_) request = Request();
  handover_ = Handover();
  claimed_ = true;
  ++version_;
  if (kept >= 0) places_[kept].grant.person = 1;
  // First what the places also showed: the numbers given out, and that this Clover isn't new.
  if (!saveNext(next_)) return false;
  Preferences flash;
  const bool claimed = flash.begin(space, false, Settings::partition) && flash.putString(claimedKey, "1") == 1;
  flash.end();
  if (!claimed || (kept >= 0 && !savePlace(uint8_t(kept), places_[kept])) || !removePlaces(kept)) return false;
  broken_ = false;
  return true;
}

bool Access::forget() {
  std::lock_guard<std::mutex> hold(lock_);
  if (!saveNext(next_) || !removePlaces(-1)) return false;
  Preferences flash;
  const bool cleared = flash.begin(space, false, Settings::partition) && (!flash.isKey(claimedKey) || flash.remove(claimedKey));
  flash.end();
  if (!cleared) return false;
  for (Place& place : places_) place = Place();
  for (Request& request : requests_) request = Request();
  handover_ = Handover();
  claimed_ = broken_ = false;
  ++version_;
  return true;
}

}  // namespace clover
