// Which phones may use Clover, and what each may do. A phone holds a random token; flash holds only its
// SHA-256.
//
// Nobody becomes a parent because this list is empty. The first phone needs the setup code, which
// only someone at the board can see, and a Clover with an entry isn't open. After that a parent lets
// each one in: by answering its request, or with a code made for one helper.
//
// If every parent's phone is lost, a 10-second hold of the button lets in one new parent, with a code from the
// setup hotspot. It deletes nothing.
//
// Any answer that carries a token may be lost on the way. So whatever let a phone in lets it in again,
// in its own place, until its token has been used once.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <atomic>
#include <mutex>

namespace clover {

enum class Role : uint8_t { None, Helper, Parent, Key };

// What a helper or a key may do: a bit for each kind of entry it may log, by the kind's number, and
// these. A parent may do everything.
constexpr uint32_t mayRoom = 1u << 28;    // See the room. Every helper may.
constexpr uint32_t mayCare = 1u << 29;    // See the last feed, diaper and sleep. Every helper may.
constexpr uint32_t mayLights = 1u << 30;
// Its time was up once, by a time that Clover knew. That's all there is to go by after a power cut without the clock chip.
constexpr uint32_t mayNoMore = 1u << 31;

struct Who {
  Role role = Role::None;
  uint8_t person = 0;
  uint32_t phone = 0;  // Never used again, even after the phone is removed
  uint32_t may = 0;
  uint32_t ends = 0;   // UTC, or 0. Kept once it has ended.
  bool ended = false;  // It was let in until a time that has passed. Its role is then None.

  bool parent() const { return role == Role::Parent; }
  bool uses(uint32_t what) const { return role == Role::Parent || (may & what); }
  bool sees(uint32_t what) const { return role == Role::Parent || role == Role::Helper || (may & what); }
};

class Access {
 public:
  static constexpr uint8_t maxPhones = 16;
  static constexpr uint8_t maxPlaces = maxPhones + 1;  // The last is only for a hold's new parent.
  static constexpr uint8_t maxRequests = 4;
  static constexpr size_t tokenDigits = 32;
  static constexpr size_t codeDigits = 8;
  static constexpr size_t nameBytes = 60;
  static constexpr uint8_t maxGuesses = 5;  // Wrong codes before a wait. A wait without any clears them.
  static constexpr uint32_t guessWaitMs = 60000;
  static constexpr uint32_t requestMs = 600000;
  static constexpr uint32_t codeSeconds = 7 * 86400;  // A helper's code nobody has used by then is over.
  static constexpr uint32_t handoverMs = 600000;      // The setup hotspot's code
  using Token = char[tokenDigits + 1];
  using Code = char[codeDigits + 1];
  using Name = char[nameBytes + 1];

  enum class State : uint8_t {
    Open,      // New: the setup code lets in the first phone.
    Claimed,
    Recovery,  // It has been claimed or has entries, but no parent's phone can be read.
  };
  enum class Outcome : uint8_t {
    Done,
    Waiting,     // For a parent's answer
    WrongCode,
    TooMany,     // Wrong codes, or requests at once
    Refused,     // By a parent
    Closed,      // Not in this state
    Full,        // Every place is taken
    NotFound,
    LastParent,  // With nobody left, nobody could let anyone in.
    NotSaved,
    NoTime,      // A code couldn't be made to run out.
  };
  struct Grant {
    Role role = Role::None;
    uint8_t person = 0;
    uint32_t may = 0;
    uint32_t ends = 0;  // UTC, or 0 for until it's removed
    Name name = "";     // The phone's, such as "Ash's phone"
  };
  struct Phone {
    Grant grant;
    uint32_t phone = 0;
    bool waiting = false;  // Its code hasn't been used.
    bool ended = false;
    bool seen = false;     // Since the last restart
    uint32_t seenAt = 0;   // millis()
  };
  struct Request {
    uint32_t id = 0;
    uint32_t at = 0;       // millis() when it asked, then when it was answered
    Token secret = "";     // Only the phone that asked has it.
    char phrase[24] = "";  // Shown on both phones, so a parent answers the right one
    Name name = "";
    enum : uint8_t { Asked, Allowed, Refused } answer = Asked;
    Grant grant;
    uint32_t phone = 0;    // Its place, once it has been given a token
  };

  void begin();
  // hasEntries: the family log holds something, or something unreadable.
  State state(bool hasEntries) const;
  // utc: now, or 0 if it isn't known. A helper's end then can't be judged, and it stays in unless it was out before.
  Who who(const char* token, uint32_t now, uint32_t utc);
  // Whether this phone is still let in, for a stream that began earlier.
  bool stillIn(uint32_t phone, uint32_t utc) const;
  // Goes up with every change to the phones or their requests.
  uint32_t version() const { return version_; }

  // The code for the first phone, new at each start, for the USB console. False unless Clover is open.
  bool setupCode(bool hasEntries, Code& out) const;
  // The setup hotspot's code for one new parent's phone, and how long it has left. hold: which hold of
  // the button started the hotspot, or 0. Without one, only while Clover is open, and the code stops
  // working once it isn't. A hold's code works on any Clover, and each hold lets in one phone. Until it's
  // used up, asking again gives the same one.
  Outcome handover(uint32_t hold, bool hasEntries, uint32_t now, Code& out, uint32_t& leftMs);
  // With the setup code while Clover is open, the setup hotspot's, or a helper's. hold: as above.
  Outcome join(const char* code, const char* name, bool hasEntries, uint32_t now, uint32_t utc, Token& token, Who& who,
               uint32_t hold = 0);

  // A phone asks to be let in, then asks for the answer until it comes.
  Outcome ask(const char* name, bool hasEntries, uint32_t now, Request& out);
  Outcome collect(uint32_t id, const char* secret, uint32_t now, uint32_t utc, Token& token, Who& who);
  Outcome takeBack(uint32_t id, const char* secret, uint32_t now);  // Until it's in

  // What a parent's phone does.
  Outcome allow(uint32_t id, const Grant& grant, uint32_t now, uint32_t utc);
  Outcome refuse(uint32_t id, uint32_t now);
  // Makes a phone's place with a token, which is never stored or shown again.
  Outcome add(const Grant& grant, uint32_t utc, Token& token, Who& who);
  // Makes one with a code instead, for the phone that uses it. Only once the time is known, since the code
  // runs out.
  Outcome invite(const Grant& grant, uint32_t utc, Code& code, Who& who);
  Outcome change(uint32_t phone, const Grant& grant);  // All but its role
  Outcome remove(uint32_t phone);
  // What a helper's phone or a key wrote lately, in bytes, with these. One is forgotten every five seconds. Nobody
  // comes near the most by hand, but a lost sticker or an automation gone wrong would fill the log.
  static constexpr uint32_t wroteMost = 65536;
  static constexpr uint32_t wroteMs = 5000;
  uint32_t wrote(uint32_t phone, uint32_t now, uint32_t bytes = 0);
  // The phone in this place, from 0 to maxPlaces - 1. False if there's none.
  bool at(uint8_t place, uint32_t utc, Phone& out) const;
  bool find(uint32_t phone, uint32_t utc, Phone& out) const;
  // The same for those waiting for an answer
  bool request(uint8_t place, uint32_t now, Request& out) const;

  // When Clover starts over: this phone stays, as person 1, and every other phone, code and request goes,
  // at once. False if flash wouldn't take that, and then it's to be asked again.
  bool keepOnly(uint32_t phone);
  static void makeToken(Token& out);

  // Forgets every phone, so the setup code works again. The next still gets a number of its own. For the USB console, on a Clover with no
  // entries. Only on the main loop, which holds the flash gate.
  bool forget();

 private:
  using Hash = uint8_t[32];
  struct Place {
    Hash token = {};  // Of its token, or zeros until it has one
    Hash code = {};   // Of the code that lets it in, or zeros once its token has been used
    uint32_t codeEnds = 0;
    uint32_t phone = 0;
    Grant grant;
    bool seen = false;
    uint32_t seenAt = 0;
    uint32_t wrote = 0;
    uint32_t wroteAt = 0;
  };
  struct Handover {
    Code code = "";
    uint32_t hold = 0;   // 0 if it's only good while Clover is open
    uint32_t at = 0;
    uint32_t phone = 0;  // The one it let in, until that uses its token
  };
  static bool readPlace(const char* text, Place& out);
  static bool savePlace(uint8_t i, const Place& place);
  static bool saveNext(uint32_t next);
  static bool removePlaces(int but);
  static bool over(const Place& place, uint32_t utc);
  static Phone phoneOf(const Place& place, uint32_t utc);
  static Who whoOf(const Place& place);
  int freePlace(uint32_t utc, uint8_t places = maxPhones) const;
  int placeOf(uint32_t phone) const;
  Outcome addLocked(const Grant& grant, uint32_t utc, const char* token, const char* code, Who& who,
                    uint8_t places = maxPhones);
  Outcome renewLocked(uint8_t i, Token& token, Who& who);
  State stateLocked(bool hasEntries) const;
  Request* requestLocked(uint32_t id, uint32_t now);
  Request* requestLocked(uint32_t id, const char* secret, uint32_t now);
  void firstUse(uint32_t phone);
  void noteEnds(uint32_t utc);

  mutable std::mutex lock_;
  Place places_[maxPlaces];
  Request requests_[maxRequests];
  uint32_t nextRequest_ = 1;
  uint32_t next_ = 1;     // The next phone's number
  bool broken_ = true;    // Something in the list couldn't be read.
  bool claimed_ = false;  // A parent's token has been used.
  std::atomic<uint32_t> version_ {0};
  Code code_ = "";
  Handover handover_;
  uint32_t usedHold_ = 0;  // The last hold that let in a phone
  uint8_t guesses_ = 0;
  uint32_t guessedAt_ = 0;
};

}  // namespace clover
