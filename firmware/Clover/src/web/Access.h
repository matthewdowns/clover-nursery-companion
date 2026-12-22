// Which phones may use Clover. A phone holds a random token; flash holds only its SHA-256.
//
// Nobody becomes a parent because this list is empty. The first phone needs the setup code, which
// only someone at the board can see, and a Clover with an entry isn't open.
//
// The first phone may never get its token, if Wi-Fi drops just then. So Clover stays open until that
// token is used once, and joining again with the code takes the lost one's place.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <mutex>

namespace clover {

enum class Role : uint8_t { None, Helper, Parent, Key };

struct Who {
  Role role = Role::None;
  uint8_t person = 0;
  uint32_t phone = 0;  // Never used again, even after the phone is removed
};

class Access {
 public:
  static constexpr uint8_t maxPhones = 16;
  static constexpr size_t tokenDigits = 32;
  static constexpr size_t codeDigits = 8;
  static constexpr uint8_t maxGuesses = 5;  // Wrong codes in a row before a wait
  static constexpr uint32_t guessWaitMs = 60000;
  using Token = char[tokenDigits + 1];

  enum class State : uint8_t {
    Open,      // New: the setup code lets in the first phone.
    Claimed,
    Recovery,  // It has been claimed or has entries, but no parent's phone can be read.
  };
  enum class Claim : uint8_t { Joined, WrongCode, Wait, Closed, NotSaved };

  void begin();
  // hasEntries: the family log holds something, or something unreadable.
  State state(bool hasEntries) const;
  Who who(const char* token);

  // The code for the first phone, new at each start. A later step may show it during the setup
  // hotspot, or after a button press. False unless Clover is open.
  bool setupCode(bool hasEntries, char (&out)[codeDigits + 1]) const;
  Claim claim(const char* code, bool hasEntries, uint32_t now, Token& token, Who& who);

  // Makes a phone's token. The token is never stored or shown again. False if all places are taken
  // or it couldn't be saved.
  bool add(Role role, uint8_t person, Token& token, Who& who);
  // False for the last parent's phone: then nobody could get back in.
  bool remove(uint32_t phone);
  // Forgets every phone, so the setup code works again. For the USB console, on a Clover with no
  // entries. Only on the main loop, which holds the flash gate.
  bool forget();

 private:
  struct Place {
    uint8_t hash[32];
    Who who;
  };
  bool addLocked(Role role, uint8_t person, Token& token, Who& who);
  State stateLocked(bool hasEntries) const;
  void setClaimed();

  mutable std::mutex lock_;
  Place places_[maxPhones] = {};
  uint32_t next_ = 1;    // The next phone's number
  bool broken_ = true;   // Something in the list couldn't be read.
  bool claimed_ = false;  // A parent's token has been used.
  char code_[codeDigits + 1] = "";
  uint8_t guesses_ = 0;
  uint32_t guessedAt_ = 0;
};

}  // namespace clover
