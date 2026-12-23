// What each kind of entry holds: the one table behind storing, checking and sending it.
// Numbers are what flash holds. They never change meaning and are never used again. Names are what
// the API uses.
#pragma once
#include <stdint.h>
#include "Record.h"

namespace clover {

enum class FieldType : uint8_t {
  Number,  // `most` in stored units, `decimals` of them after the point
  Choice,  // One of `choices`, stored as its place in the list
  Flag,
  Text,    // `most` bytes of UTF-8
  Sides,   // A breast feed's segments
  Entry,   // Another entry's id
  // These hold numbers that belong to this Clover, so putting a backup on another one must change them.
  Person,
  Phone,
  Children,  // A bit for each child
};

struct FieldSpec {
  uint8_t number;
  const char* name;
  FieldType type;
  uint32_t most;
  uint8_t decimals;
  const char* choices;
};

enum class Shape : uint8_t {
  Moment,
  Timed,
  Alone,     // One running at a time for each child
  Numbered,  // Clover gives it the next free number, in field `fieldNumber`
  Single,    // The only one of its kind. Its id is its kind's number, so two phones can't make two.
};

struct KindSpec {
  uint8_t number;
  const char* name;
  Shape shape;
  const FieldSpec* fields;
  uint8_t count;
};

namespace kinds {

constexpr uint32_t anyTime = 4294967295u;
constexpr uint8_t fieldNumber = 17;  // Of people and children
constexpr uint8_t fieldJson = 16;    // What the app keeps in one text
constexpr uint64_t firstFreeId = 0x10000;  // Lower ids are for Single kinds

// The fields every kind shares that are plain numbers. With each kind's own fields and a record's `by`
// and `phone`, this is every place that holds a person, a phone or a child.
constexpr FieldSpec common[] = {
    {fieldRev, "rev", FieldType::Number, anyTime, 0, nullptr},
    {fieldChildren, "child", FieldType::Children, 255, 0, nullptr},
    {fieldEditedAt, "editedAt", FieldType::Number, anyTime, 0, nullptr},
    {fieldEditedBy, "editedBy", FieldType::Person, maxPeople, 0, nullptr},
    {fieldEditedPhone, "editedPhone", FieldType::Phone, anyTime, 0, nullptr},
    {fieldRemovedAt, "removedAt", FieldType::Number, anyTime, 0, nullptr},
};

constexpr const char* contents = "unknown|milk|formula|mixed|donor";

constexpr FieldSpec breast[] = {
    {16, "sides", FieldType::Sides, 32, 0, nullptr},
    {17, "latch", FieldType::Text, 240, 0, nullptr},
};
constexpr FieldSpec bottle[] = {
    {16, "ml", FieldType::Number, 9999, 1, nullptr},
    {17, "contents", FieldType::Choice, 5, 0, contents},
    {18, "from", FieldType::Entry, 8, 0, nullptr},
};
constexpr FieldSpec solids[] = {
    {16, "foods", FieldType::Text, 240, 0, nullptr},
    {17, "liked", FieldType::Choice, 4, 0, "unknown|liked|unsure|not today"},
    {18, "reaction", FieldType::Text, 960, 0, nullptr},
};
constexpr FieldSpec pump[] = {
    {16, "leftMl", FieldType::Number, 9999, 1, nullptr},
    {17, "rightMl", FieldType::Number, 9999, 1, nullptr},
    {18, "kept", FieldType::Flag, 1, 0, nullptr},
};
constexpr FieldSpec diaper[] = {
    {16, "what", FieldType::Choice, 4, 0, "unknown|wet|dirty|both"},
    {17, "colour", FieldType::Choice, 9, 0, "unknown|yellow|brown|green|orange|black|red|white|grey"},
    {18, "size", FieldType::Choice, 4, 0, "unknown|small|medium|large"},
    {19, "rash", FieldType::Flag, 1, 0, nullptr},
};
constexpr FieldSpec sleep[] = {
    {16, "place", FieldType::Text, 80, 0, nullptr},
};
constexpr FieldSpec medicine[] = {
    {16, "name", FieldType::Text, 160, 0, nullptr},
    {17, "amount", FieldType::Text, 40, 0, nullptr},  // As written on the label, never a number to add up
    {18, "unit", FieldType::Text, 40, 0, nullptr},
    {19, "reason", FieldType::Text, 240, 0, nullptr},
    {20, "givenBy", FieldType::Person, maxPeople, 0, nullptr},
    {21, "unsent", FieldType::Flag, 1, 0, nullptr},
};
constexpr FieldSpec temperature[] = {
    {16, "value", FieldType::Number, 1100, 1, nullptr},
    {17, "unit", FieldType::Choice, 2, 0, "C|F"},
    {18, "how", FieldType::Choice, 6, 0, "unknown|underarm|ear|forehead|rectal|mouth"},
};
constexpr FieldSpec note[] = {
    {16, "question", FieldType::Flag, 1, 0, nullptr},
    {17, "pinned", FieldType::Flag, 1, 0, nullptr},
};
constexpr FieldSpec custom[] = {
    {16, "what", FieldType::Entry, 8, 0, nullptr},  // An `item`
    {17, "value", FieldType::Number, 999999, 1, nullptr},
};
constexpr FieldSpec growth[] = {
    {16, "grams", FieldType::Number, 99999, 0, nullptr},
    {17, "lengthMm", FieldType::Number, 1999, 0, nullptr},
    {18, "headMm", FieldType::Number, 999, 0, nullptr},
    {19, "where", FieldType::Choice, 2, 0, "home|visit"},
    {20, "percentile", FieldType::Text, 160, 0, nullptr},
    {21, "visit", FieldType::Entry, 8, 0, nullptr},
};
constexpr FieldSpec letter[] = {
    {16, "text", FieldType::Text, 8000, 0, nullptr},
    {17, "opens", FieldType::Number, anyTime, 0, nullptr},
    {18, "to", FieldType::Text, 80, 0, nullptr},
    {19, "openedAt", FieldType::Number, anyTime, 0, nullptr},
};
constexpr FieldSpec first[] = {
    {16, "title", FieldType::Text, 160, 0, nullptr},
    {17, "timeUnknown", FieldType::Flag, 1, 0, nullptr},  // Only the day of `at` counts
};
constexpr FieldSpec heart[] = {
    {16, "text", FieldType::Text, 320, 0, nullptr},
    {17, "on", FieldType::Entry, 8, 0, nullptr},
};
constexpr FieldSpec pressed[] = {
    {16, "on", FieldType::Entry, 8, 0, nullptr},
    {17, "text", FieldType::Text, 320, 0, nullptr},
};
constexpr FieldSpec month[] = {
    {16, "month", FieldType::Text, 7, 0, nullptr},  // Such as 2026-12
    {17, "text", FieldType::Text, 8000, 0, nullptr},
};
constexpr FieldSpec turn[] = {
    {16, "text", FieldType::Text, 960, 0, nullptr},
    {17, "takenAt", FieldType::Number, anyTime, 0, nullptr},
    {18, "takenBy", FieldType::Person, maxPeople, 0, nullptr},
};
constexpr FieldSpec visit[] = {
    {16, "said", FieldType::Text, 4000, 0, nullptr},
    {17, "next", FieldType::Number, anyTime, 0, nullptr},
    {18, "with", FieldType::Text, 160, 0, nullptr},
};
constexpr FieldSpec photo[] = {  // A marker only: the picture stays on the phone
    {16, "on", FieldType::Entry, 8, 0, nullptr},
    {17, "text", FieldType::Text, 320, 0, nullptr},
    {18, "file", FieldType::Text, 160, 0, nullptr},
};
constexpr FieldSpec milk[] = {
    {16, "ml", FieldType::Number, 9999, 1, nullptr},
    {17, "where", FieldType::Choice, 3, 0, "unknown|fridge|freezer"},
    {18, "state", FieldType::Choice, 3, 0, "ready|used|gone"},
    {19, "from", FieldType::Entry, 8, 0, nullptr},
    {20, "until", FieldType::Number, anyTime, 0, nullptr},
};
constexpr FieldSpec item[] = {
    {16, "name", FieldType::Text, 160, 0, nullptr},
    {17, "symbol", FieldType::Text, 40, 0, nullptr},
    {18, "unit", FieldType::Text, 40, 0, nullptr},
    {19, "timed", FieldType::Flag, 1, 0, nullptr},
};
constexpr FieldSpec numbered[] = {
    {16, "json", FieldType::Text, 4000, 0, nullptr},  // The app owns what's in it.
    {fieldNumber, "number", FieldType::Number, maxPeople, 0, nullptr},
};
constexpr FieldSpec single[] = {
    {16, "json", FieldType::Text, 4000, 0, nullptr},
};

#define CLOVER_KIND(number, name, shape, fields) {number, name, Shape::shape, fields, sizeof fields / sizeof fields[0]}
constexpr KindSpec all[] = {
    CLOVER_KIND(1, "breast", Alone, breast),
    CLOVER_KIND(2, "bottle", Alone, bottle),
    CLOVER_KIND(3, "tube", Alone, bottle),
    CLOVER_KIND(4, "solids", Moment, solids),
    CLOVER_KIND(5, "pump", Alone, pump),
    CLOVER_KIND(6, "diaper", Moment, diaper),
    CLOVER_KIND(7, "sleep", Alone, sleep),
    CLOVER_KIND(8, "medicine", Moment, medicine),
    CLOVER_KIND(9, "temperature", Moment, temperature),
    {10, "bath", Shape::Timed, nullptr, 0},
    {11, "tummy", Shape::Timed, nullptr, 0},
    CLOVER_KIND(12, "note", Moment, note),
    CLOVER_KIND(13, "custom", Timed, custom),
    CLOVER_KIND(14, "growth", Moment, growth),
    CLOVER_KIND(15, "letter", Moment, letter),
    CLOVER_KIND(16, "first", Moment, first),
    CLOVER_KIND(17, "heart", Moment, heart),
    CLOVER_KIND(18, "pressed", Moment, pressed),
    CLOVER_KIND(19, "month", Moment, month),
    CLOVER_KIND(20, "turn", Moment, turn),
    CLOVER_KIND(21, "visit", Moment, visit),
    CLOVER_KIND(22, "photo", Moment, photo),
    CLOVER_KIND(23, "milk", Moment, milk),
    CLOVER_KIND(24, "item", Moment, item),
    CLOVER_KIND(32, "person", Numbered, numbered),
    CLOVER_KIND(33, "child", Numbered, numbered),
    // What the family shares, one record for each group, so changing two of them never clashes.
    CLOVER_KIND(34, "family", Single, single),
    // 35 is reserved for naming a phone after it has been removed.
    CLOVER_KIND(36, "units", Single, single),
    CLOVER_KIND(37, "howTo", Single, single),
    CLOVER_KIND(38, "contacts", Single, single),
    CLOVER_KIND(39, "display", Single, single),
};
#undef CLOVER_KIND

constexpr uint8_t kindBreast = 1, kindBottle = 2, kindTube = 3, kindPump = 5, kindDiaper = 6, kindSleep = 7;
constexpr uint8_t kindMedicine = 8, kindBath = 10, kindTummy = 11, kindNote = 12, kindCustom = 13, kindItem = 24;
constexpr uint8_t kindPerson = 32, kindChild = 33, kindFamily = 34, kindUnits = 36, kindHowTo = 37, kindContacts = 38;
// A helper may be let log the kinds up to this one. The rest are the family's own.
constexpr uint8_t lastCare = kindCustom;

// Kinds that can't run at the same time for the same child share a group.
enum Group : uint8_t { noGroup, feeds, sleeps, pumps };
inline Group groupOf(uint8_t kind) {
  switch (kind) {
    case kindBreast:
    case kindBottle:
    case kindTube: return feeds;
    case kindSleep: return sleeps;
    case kindPump: return pumps;
  }
  return noGroup;
}

inline const KindSpec* byNumber(uint8_t number) {
  for (const KindSpec& kind : all) {
    if (kind.number == number) return &kind;
  }
  return nullptr;
}

// Whether an entry's text goes for good some time after it's removed. A person's, a child's or an item's
// name stays, because other entries still show it. An entry of a kind from newer firmware is left alone.
inline bool textGoes(uint8_t number) {
  const KindSpec* kind = byNumber(number);
  return kind && kind->shape != Shape::Numbered && kind->shape != Shape::Single && number != kindItem;
}

}  // namespace kinds
}  // namespace clover
