#include "Access.h"
#include <Preferences.h>
#include <esp_random.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "../core/FlashGate.h"
#include "../store/Record.h"
#include "../store/Settings.h"
#include "../update/Sha256.h"

namespace clover {

namespace {

constexpr const char* space = "access";
constexpr const char* nextKey = "next";
constexpr const char* claimedKey = "claimed";

void hashOf(const char* token, uint8_t (&out)[32]) {
  Sha256 hash;
  hash.update(reinterpret_cast<const uint8_t*>(token), strlen(token));
  hash.finish(out);
}

void hexOf(const uint8_t* bytes, size_t size, char* out) {
  for (size_t i = 0; i < size; ++i) snprintf(out + 2 * i, 3, "%02x", bytes[i]);
}

void keyOf(uint8_t place, char (&out)[8]) { snprintf(out, sizeof out, "p%u", unsigned(place + 1)); }

// "<64 hex digits> <role> <person> <phone>"
bool readPlace(const char* text, uint8_t (&hash)[32], Who& who) {
  if (strspn(text, "0123456789abcdef") != 64) return false;
  for (int b = 0; b < 32; ++b) {
    const char pair[3] = {text[2 * b], text[2 * b + 1], '\0'};
    hash[b] = uint8_t(strtoul(pair, nullptr, 16));
  }
  unsigned role, person;
  unsigned long phone;
  if (sscanf(text + 64, " %u %u %lu", &role, &person, &phone) != 3) return false;
  if (role < 1 || role > 3 || person > maxPeople || phone < 1 || phone > UINT32_MAX) return false;
  who = {Role(role), uint8_t(person), uint32_t(phone)};
  return true;
}

}  // namespace

// The main loop holds the flash gate for its whole turn, so the gate always comes before lock_ here.

void Access::begin() {
  std::lock_guard<std::mutex> hold(lock_);
  uint32_t random;
  esp_fill_random(&random, sizeof random);
  snprintf(code_, sizeof code_, "%08lu", (unsigned long)(random % 100000000));
  // Opened for writing, so a new Clover's empty list and a list that can't be read are told apart.
  Preferences flash;
  if (!flash.begin(space, false, Settings::partition)) return;
  broken_ = false;
  claimed_ = flash.isKey(claimedKey);
  char text[96];
  if (flash.isKey(nextKey)) {
    flash.getString(nextKey, text, sizeof text);
    next_ = uint32_t(strtoul(text, nullptr, 10));
    if (!next_) {
      next_ = 1;
      broken_ = true;
    }
  }
  for (uint8_t i = 0; i < maxPhones; ++i) {
    char key[8];
    keyOf(i, key);
    if (!flash.isKey(key)) continue;
    text[0] = '\0';
    flash.getString(key, text, sizeof text);
    if (!readPlace(text, places_[i].hash, places_[i].who)) {
      places_[i] = Place();
      broken_ = true;
    } else if (places_[i].who.phone >= next_) {
      next_ = places_[i].who.phone + 1;
    }
  }
  flash.end();
}

Access::State Access::stateLocked(bool hasEntries) const {
  const bool open = !broken_ && !hasEntries && !claimed_;
  for (const Place& place : places_) {
    if (place.who.role == Role::Parent && !open) return State::Claimed;
  }
  return open ? State::Open : State::Recovery;
}

Access::State Access::state(bool hasEntries) const {
  std::lock_guard<std::mutex> hold(lock_);
  return stateLocked(hasEntries);
}

Who Access::who(const char* token) {
  if (strlen(token) != tokenDigits) return Who();
  uint8_t hash[32];
  hashOf(token, hash);
  Who who;
  bool first = false;
  {
    std::lock_guard<std::mutex> hold(lock_);
    for (const Place& place : places_) {
      if (place.who.role != Role::None && sameBytes(place.hash, hash, sizeof hash)) who = place.who;
    }
    first = who.role == Role::Parent && !claimed_;
  }
  if (first) setClaimed();
  return who;
}

// If it can't be saved, it holds until a restart, and the next use of the token tries again after that.
void Access::setClaimed() {
  std::lock_guard<std::mutex> burst(flashGate());
  std::lock_guard<std::mutex> hold(lock_);
  claimed_ = true;
  Preferences flash;
  if (flash.begin(space, false, Settings::partition)) flash.putString(claimedKey, "1");
  flash.end();
}

bool Access::setupCode(bool hasEntries, char (&out)[codeDigits + 1]) const {
  std::lock_guard<std::mutex> hold(lock_);
  if (stateLocked(hasEntries) != State::Open) return false;
  memcpy(out, code_, sizeof out);
  return true;
}

Access::Claim Access::claim(const char* code, bool hasEntries, uint32_t now, Token& token, Who& who) {
  std::lock_guard<std::mutex> burst(flashGate());
  std::lock_guard<std::mutex> hold(lock_);
  if (stateLocked(hasEntries) != State::Open) return Claim::Closed;
  if (guesses_ >= maxGuesses) {
    if (now - guessedAt_ < guessWaitMs) return Claim::Wait;
    guesses_ = 0;
  }
  if (strlen(code) != codeDigits ||
      !sameBytes(reinterpret_cast<const uint8_t*>(code), reinterpret_cast<const uint8_t*>(code_), codeDigits)) {
    ++guesses_;
    guessedAt_ = now;
    return Claim::WrongCode;
  }
  guesses_ = 0;
  places_[0] = Place();  // One whose token was never used
  return addLocked(Role::Parent, 1, token, who) ? Claim::Joined : Claim::NotSaved;
}

bool Access::add(Role role, uint8_t person, Token& token, Who& who) {
  std::lock_guard<std::mutex> burst(flashGate());
  std::lock_guard<std::mutex> hold(lock_);
  return addLocked(role, person, token, who);
}

bool Access::addLocked(Role role, uint8_t person, Token& token, Who& who) {
  uint8_t i = 0;
  while (i < maxPhones && places_[i].who.role != Role::None) ++i;
  if (i == maxPhones || next_ == UINT32_MAX) return false;
  uint8_t random[tokenDigits / 2];
  esp_fill_random(random, sizeof random);
  Token made;
  hexOf(random, sizeof random, made);
  Place place;
  place.who = {role, person, next_};
  hashOf(made, place.hash);
  char key[8], text[96], next[12];
  keyOf(i, key);
  hexOf(place.hash, 32, text);
  snprintf(text + 64, sizeof text - 64, " %u %u %lu", unsigned(role), unsigned(person), (unsigned long)next_);
  snprintf(next, sizeof next, "%lu", (unsigned long)next_ + 1);
  Preferences flash;
  // The number is used up first, so a power cut between the two can't give it to another phone.
  bool saved = flash.begin(space, false, Settings::partition) && flash.putString(nextKey, next) == strlen(next);
  if (saved) {
    ++next_;
    saved = flash.putString(key, text) == strlen(text);
  }
  flash.end();
  if (!saved) return false;
  places_[i] = place;
  memcpy(token, made, sizeof made);
  who = place.who;
  return true;
}

bool Access::forget() {
  std::lock_guard<std::mutex> hold(lock_);
  Preferences flash;
  const bool cleared = flash.begin(space, false, Settings::partition) && flash.clear();
  flash.end();
  if (!cleared) return false;
  for (Place& place : places_) place = Place();
  next_ = 1;
  claimed_ = broken_ = false;
  return true;
}

bool Access::remove(uint32_t phone) {
  std::lock_guard<std::mutex> burst(flashGate());
  std::lock_guard<std::mutex> hold(lock_);
  int found = -1, parents = 0;
  for (int i = 0; i < maxPhones; ++i) {
    if (places_[i].who.role == Role::None) continue;
    parents += places_[i].who.role == Role::Parent;
    if (places_[i].who.phone == phone) found = i;
  }
  if (found < 0 || (places_[found].who.role == Role::Parent && parents == 1)) return false;
  char key[8];
  keyOf(uint8_t(found), key);
  Preferences flash;
  const bool removed = flash.begin(space, false, Settings::partition) && flash.remove(key);
  flash.end();
  if (removed) places_[found] = Place();
  return removed;
}

}  // namespace clover
