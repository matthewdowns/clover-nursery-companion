// Entries between JSON and the log, and the rules for changing one.
#pragma once
#include "../store/CareLog.h"
#include "../store/Kinds.h"
#include "Json.h"

namespace clover {

constexpr uint32_t earliestTime = 1500000000;  // An entry's time must be between these.
constexpr uint32_t latestTime = 4000000000;
constexpr const char* sourceChoices = "app|nfc|shortcut|import|api";
constexpr const char* timeQualityChoices = "unknown|phone|clock|synced";  // In TimeQuality's order

using FieldName = char[24];

const char* kindName(uint8_t kind);  // Of one that this firmware knows

enum class Entered : uint8_t {
  Whole,   // A new entry: `kind` and `at` must be there.
  Change,  // Only what an edit may set
};

// Puts what `json` holds into the draft. False, with the name of the field that's wrong, if any of it
// can't be stored. A name that isn't known is wrong too, so nothing a phone sends is lost in silence.
bool readEntry(const Json& json, Draft& out, Entered how, FieldName& wrong);

// Reads one version as a backup holds it: just what writeEntry sends in full. It's for this Clover to
// keep as it is, so `by`, `phone` and every stamp are the entry's own. Only `seq` is left out.
bool readKept(const Json& json, Draft& out, FieldName& wrong);

enum class Detail : uint8_t {
  Full,   // Everything, with what this firmware doesn't know in `raw`
  Short,  // For a summary: long texts are cut, and `short` says so.
  Care,   // For a helper: what happened and when, without who, notes or a family's own words
};
void writeEntry(JsonOut& out, const Record& record, uint32_t seq, Detail detail = Detail::Full);

// Applies the changes from `base` to `wanted` to `now`. If someone else changed one of the same fields
// to something else since `base`, or the two don't fit into one entry together, the result is false and `now` is
// only half changed. Guesses never conflict.
bool merge(const Draft& base, const Draft& wanted, Draft& now);
// Whether `is` already has everything that changed from `base` to `wanted`, apart from which values are guesses.
bool holds(const Draft& base, const Draft& wanted, const Draft& is);
// Whether a new entry says the same as one's first version. Leaves out what Clover adds itself.
bool sameEntry(const Draft& first, const Draft& again);
// Whether two versions of an entry differ in anything but who changed it and when.
bool sameContent(const Draft& a, const Draft& b);

// Whether a backup would say the same of both. Uses the buffers for what it says.
bool sameVersion(const Record& a, const Record& b, Buffer& forA, Buffer& forB);
// Whether both can be versions of one entry: its kind and when it was logged never change.
bool sameOrigin(const Record& a, const Record& b);

enum class Step : uint8_t { Changed, Same, Conflict, Wrong };
// Ends a running entry, and with it the side that's open. Wrong if that's before it began.
Step stopEntry(Draft& entry, uint32_t end);
// Ends the open side of a running breast feed and opens another.
Step switchSide(Draft& entry, bool right, uint32_t at);

void setLogged(Draft& entry, uint32_t loggedAt);
uint32_t loggedAt(const Record& record);  // Its start, if that isn't known

bool readId(const Json& json, uint64_t& out);
bool readId(const char* text, uint64_t& out);  // Exactly 16 digits
void writeId(JsonOut& out, uint64_t id);
// The place of `word` in "a|b|c", or -1.
int placeOf(const char* word, const char* choices);
void writeChoice(JsonOut& out, uint32_t place, const char* choices);

}  // namespace clover
