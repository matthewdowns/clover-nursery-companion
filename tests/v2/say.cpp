// Host tests for what Clover says: a tap that's answered with a sentence, a question from the next room, and how
// times and amounts are said. tools/v2.py lists the files this needs.
#include "api.h"
#include <math.h>
#include <stdlib.h>
#include "store/Kinds.h"
#include "web/Speech.h"

namespace {

constexpr uint32_t noon = 1797958800;  // On December 22, 2026, in New York
constexpr uint32_t twoTen = noon + 130 * 60;
constexpr uint32_t minute = 60, hour = 3600, day = 86400;
constexpr const char* newYork = R"({"zone":{"name":"America/New_York","rule":"EST5EDT,M3.2.0,M11.1.0"}})";

constexpr uint32_t maskOf(uint8_t kind) { return 1u << kind; }
constexpr uint32_t everyKind = (2u << kinds::lastCare) - 2;
const Who siri = {Role::Key, 0, 5, everyKind | mayCare | mayRoom};
const Who sticker = {Role::Key, 0, 6, everyKind};  // It can't see what others wrote.
const Who jo = {Role::Helper, 2, 7, everyKind};

// Prints what Clover said, or a failed test would only tell that it was something else.
void is(const string& said, const char* wanted) {
  if (said == wanted) return;
  fprintf(stderr, "Clover said: %s\nand not:     %s\n", said.c_str(), wanted);
  abort();
}

// What every sentence keeps to, whoever hears it
void soundsRight(const string& said) {
  assert(!said.empty() && said.size() <= 250 && said.back() == '.' && said.find("  ") == string::npos);
  assert(said.find_first_of("{}[]()!\"\n") == string::npos && said.find(" .") == string::npos && said.find("..") == string::npos);
  for (const char* word : {"should", "only", "still hasn't", "missed", "overdue", "too much", "too little", "at risk",
                           "next dose", "safe", "due", "too soon", " ml.", " oz", " hrs", " min."}) {
    assert(said.find(word) == string::npos);
  }
}

struct Nursery : Board {
  uint32_t puts = 0;

  // It's 2:10 in the afternoon.
  explicit Nursery(const char* child = "Wren", bool timed = true) : Board(timed) {
    if (timed) setTime(twoTen, TimeQuality::Clock);
    assert(post("settings", newYork) == 200);
    if (child) baby(child);
  }
  void pass(uint32_t seconds) { now += seconds * 1000; }

  string heard(int status) {
    soundsRight(body);
    return status == 200 ? body : std::to_string(status) + " " + body;
  }
  // What one tap is answered with, after its status if that isn't 200. `rest` is what comes after the word.
  string tap(const char* what, const Who& who = siri, const string& rest = "") {
    return heard(post("log", string("{\"what\":\"") + what + "\"" + rest + "}", who));
  }
  string ask(const string& about, const Who& who = siri) { return heard(get(("say?about=" + about).c_str(), who)); }

  // An entry from the app, so many seconds after noon. Returns its id.
  string put(int32_t at, const string& rest) {
    char id[17];
    snprintf(id, sizeof id, "%016x", unsigned(0xb0000 + puts++));
    is(save(string(R"({"op":"create","entry":{"id":")") + id + "\",\"at\":" + std::to_string(noon + at) + "," + rest + "}}"), "saved");
    return id;
  }
  string put(int32_t at, int32_t end, const string& rest) { return put(at, "\"end\":" + std::to_string(noon + end) + "," + rest); }
  string baby(const char* name) {
    return put(0, string(R"("kind":"child","d":{"json":"{\"name\":\")") + name + R"(\"}"})");
  }
  void family(const char* id, const char* kind, const string& json) {
    assert(save(string(R"({"op":"create","entry":{"id":")") + id + R"(","at":1797958800,"kind":")" + kind +
                R"(","d":{"json":")" + json + "\"}}}") == "saved");
  }
  void feeds(const char* how) { family("0000000000000022", "family", string(R"({\"feeds\":\")") + how + R"(\"})"); }
  void country(const char* code) { family("0000000000000022", "family", string(R"({\"country\":\")") + code + R"(\"})"); }
  void ounces() { family("0000000000000024", "units", R"({\"volume\":\"oz\",\"temperature\":\"F\"})"); }

  // Whether the version that was saved last has this in it
  bool saved(const string& text) {
    assert(get(("changes?since=" + std::to_string(care.seq() - 1)).c_str()) == 200);
    return says(text.c_str());
  }
};

string sideAt(const char* side, uint32_t from, uint32_t to = 0) {
  return string("{\"side\":\"") + side + "\",\"at\":" + std::to_string(from) + (to ? ",\"end\":" + std::to_string(to) : "") + "}";
}
string breast(const string& sides) { return "\"kind\":\"breast\",\"d\":{\"sides\":[" + sides + "]}"; }
const string bottle90 = R"("kind":"bottle","d":{"ml":90,"contents":"milk"})";
const string asleep = R"("kind":"sleep")";

void tapTests() {
  board::blank();
  Nursery clover;
  const uint32_t before = clover.care.entries();
  is(clover.tap("wet"), "Saved. Wet diaper, 2:10 pm.");
  assert(clover.saved("\"kind\":\"diaper\"") && clover.saved("\"what\":\"wet\"") && clover.saved("\"source\":\"api\""));
  assert(clover.saved("\"at\":" + std::to_string(twoTen)) && clover.saved("\"zone\":-300"));
  assert(clover.saved("\"phone\":5") && clover.care.entries() == before + 1);
  clover.pass(2 * minute);
  is(clover.tap("dirty"), "Saved. Dirty diaper, 2:12 pm.");
  clover.pass(2 * minute);
  is(clover.tap("both"), "Saved. Wet and dirty diaper, 2:14 pm.");
  is(clover.tap("bath"), "Saved. Bath, 2:14 pm.");
  is(clover.tap("tummy"), "Saved. Tummy time, 2:14 pm.");
  assert(clover.saved("\"kind\":\"tummy\"") && !clover.saved("\"running\""));
  is(clover.tap("pump"), "Pumping started, 2:14 pm.");
  assert(clover.saved("\"kind\":\"pump\"") && clover.saved("\"running\":true"));
  clover.pass(18 * minute);
  is(clover.tap("pump"), "Pumping ended after 18 minutes. No amount logged.");
  // From a parent's phone or a helper's, the entry is theirs.
  is(clover.tap("wet", wren), "Saved. Wet diaper, 2:32 pm.");
  assert(clover.saved("\"source\":\"app\"") && clover.saved("\"by\":1") && clover.saved("\"phone\":1"));
  is(clover.tap("dirty", jo), "Saved. Dirty diaper, 2:32 pm.");
  assert(clover.saved("\"by\":2") && clover.saved("\"phone\":7"));
  is(clover.tap("wet", siri, R"(,"source":"nfc")"), "Saved. Wet diaper, 2:32 pm.");
  assert(clover.saved("\"source\":\"nfc\""));
  assert(clover.care.entries() == before + 9);
  // As a phone's keyboard may write it, with a capital first and a space last
  clover.pass(hour);
  assert(clover.post("log", R"({"What ":" Wet ", "child": "", "ml": null})", siri) == 200);
  is(clover.body, "Saved. Wet diaper, 3:32 pm.");
}

// Stickers get read twice, and Siri gets asked again.
void twiceTests() {
  board::blank();
  Nursery clover;
  is(clover.tap("wet"), "Saved. Wet diaper, 2:10 pm.");
  const uint32_t before = clover.care.entries();
  clover.pass(20);
  is(clover.tap("wet"), "Already saved. Wet diaper, 2:10 pm.");
  // Wet and then dirty is one diaper.
  is(clover.tap("dirty"), "Saved. Wet and dirty diaper, 2:10 pm.");
  assert(clover.saved("\"what\":\"both\"") && clover.saved("\"rev\":2"));
  for (const char* what : {"wet", "dirty", "both"}) {
    is(clover.tap(what), "Already saved. Wet and dirty diaper, 2:10 pm.");
  }
  assert(clover.care.entries() == before);
  // Another phone's is another diaper, for all that Clover knows. A minute later, so is one's own.
  is(clover.tap("wet", sticker), "Saved. Wet diaper, 2:10 pm.");
  clover.pass(40);
  is(clover.tap("wet"), "Saved. Wet diaper, 2:11 pm.");
  assert(clover.care.entries() == before + 2);

  is(clover.tap("bath"), "Saved. Bath, 2:11 pm.");
  is(clover.tap("bath"), "Already saved. Bath, 2:11 pm.");
  is(clover.tap("tummy"), "Saved. Tummy time, 2:11 pm.");
  is(clover.tap("tummy"), "Already saved. Tummy time, 2:11 pm.");
  is(clover.tap("pump"), "Pumping started, 2:11 pm.");
  is(clover.tap("pump"), "Already saved. Pumping started, 2:11 pm.");
  is(clover.tap("feed"), "Feed started, 2:11 pm. No side logged.");
  is(clover.tap("feed"), "Already saved. Feed started, 2:11 pm. No side logged.");
  is(clover.tap("sleep"), "Sleep started, 2:11 pm.");
  clover.pass(59);
  is(clover.tap("sleep"), "Already saved. Sleep started, 2:11 pm.");
  clover.pass(1);
  is(clover.tap("sleep"), "Sleep ended after 1 minute.");
  is(clover.tap("sleep"), "Already saved. Sleep ended after 1 minute.");
  // Someone took it back in the app, so it isn't there any more.
  clover.pass(5 * minute);
  is(clover.tap("sleep"), "Sleep started, 2:17 pm.");
  assert(clover.saved("\"kind\":\"sleep\""));
  const string id = clover.body.substr(clover.body.find("\"id\":\"") + 6, 16);
  assert(clover.save(only("remove", id.c_str())) == "saved");
  is(clover.tap("sleep"), "Sleep started, 2:17 pm.");
  // The answer was lost with Clover's power. The next start still knows.
  Nursery again(nullptr);
  again.setTime(twoTen + 7 * minute + 30, TimeQuality::Clock);
  is(again.tap("sleep"), "Already saved. Sleep started, 2:17 pm.");
  is(again.tap("sleep", sticker), "Sleep ended, 2:17 pm.");
}

void sideTests() {
  board::blank();
  Nursery clover;
  is(clover.tap("left"), "Feed started, left side, 2:10 pm.");
  assert(clover.saved("\"running\":true") && clover.saved(sideAt("left", twoTen)) && !clover.saved("assumed"));
  is(clover.tap("left"), "Already saved. Feed started, left side, 2:10 pm.");
  clover.pass(8 * minute);
  is(clover.tap("left"), "The left side already started 8 minutes ago.");
  is(clover.tap("right"), "Switched to the right side after 8 minutes on the left.");
  assert(clover.saved(sideAt("left", twoTen, twoTen + 8 * minute) + "," + sideAt("right", twoTen + 8 * minute)));
  is(clover.tap("right"), "Already saved. Feed started, 2:10 pm. Now on the right side.");
  clover.pass(10 * minute);
  is(clover.tap("stop"), "Feed ended: 8 minutes on the left, 10 minutes on the right.");
  assert(clover.saved("\"end\":" + std::to_string(twoTen + 18 * minute)));
  is(clover.tap("stop"), "Already saved. Feed ended: 8 minutes on the left, 10 minutes on the right.");
  clover.pass(minute);
  is(clover.tap("stop"), "No feed is running.");

  // The wrong sticker, and then the right one: the side is put right, not changed.
  is(clover.tap("right"), "Feed started, right side, 2:29 pm.");
  clover.pass(20);
  is(clover.tap("left"), "Feed started, left side, 2:29 pm.");
  assert(clover.saved("[" + sideAt("left", twoTen + 19 * minute) + "]"));
  clover.pass(minute);
  is(clover.tap("right"), "Switched to the right side after 1 minute on the left.");
  // Both the side and the feed ended in the app, where one side can be stopped by itself.
  clover.pass(5 * minute);
  is(clover.tap("stop"), "Feed ended: 1 minute on the left, 5 minutes on the right.");

  // A feed that somebody else began. Without a side, it began on this one.
  clover.pass(hour);
  const string id = clover.put(203 * 60, R"("kind":"breast","running":true)");
  is(clover.tap("left", jo), "Feed started, left side, 3:23 pm.");
  assert(clover.saved("[" + sideAt("left", noon + 203 * minute) + "]") && clover.saved("\"editedPhone\":7"));
  clover.pass(4 * minute);
  is(clover.tap("right", jo), "Switched to the right side after 16 minutes on the left.");
  is(clover.tap("stop", jo), "Feed ended: 16 minutes on the left, 1 minute on the right.");
  assert(clover.saved(id));
}

// One sticker for the whole feed: the side whose turn it is, and then the end.
void turnTests() {
  board::blank();
  Nursery clover;
  // Each side has its turn at being first. One that was left within a minute was only the wrong button.
  const uint32_t before = noon - 90 * minute;
  clover.put(-90 * 60, -78 * 60, breast(sideAt("right", before, before + 59) + "," + sideAt("left", before + 59, before + 6 * minute) +
                                        "," + sideAt("right", before + 6 * minute, before + 12 * minute)));
  is(clover.tap("feed"), "Feed started, right side, 2:10 pm. The last feed started on the left side.");
  assert(clover.saved("\"assumed\":[\"sides\"]") && clover.saved(sideAt("right", twoTen)));
  clover.pass(14 * minute);
  is(clover.tap("feed"), "Feed ended: 14 minutes on the right.");
  clover.pass(hour);
  is(clover.tap("feed"), "Feed started, left side, 3:24 pm. The last feed started on the right side.");
  // It was the other side after all, and now nothing about it is a guess.
  is(clover.tap("right"), "Feed started, right side, 3:24 pm.");
  assert(!clover.saved("assumed"));
  clover.pass(3 * hour);
  // Nobody eats for so long. Only a person knows when it ended.
  for (const char* what : {"feed", "left"}) {
    is(clover.tap(what), "409 Last feed started 3:24 pm, 3 hours ago, and has no end time. Add the end time in Clover, then try again.");
  }
  is(clover.tap("feed", sticker), "409 Last feed has no end time. Add the end time in Clover, then try again.");
  is(clover.tap("stop"), "Feed ended: 3 hours on the right. You can edit the end time in Clover.");
  clover.pass(13 * hour);
  is(clover.tap("feed"), "Feed started, 7:24 am. No side logged.");
  assert(!clover.saved("sides") && !clover.saved("assumed"));
  is(clover.tap("right"), "Feed started, right side, 7:24 am.");
  clover.pass(hour);
  clover.tap("stop");
  clover.pass(hour);
  is(clover.tap("feed", sticker), "Feed started, left side, 9:24 am.");
}

// For a baby who has bottles, it's a bottle.
void bottleTests() {
  board::blank();
  Nursery clover;
  is(clover.tap("bottle"), "Saved. Bottle, 2:10 pm. No amount logged.");
  assert(!clover.saved("\"ml\"") && !clover.saved("assumed"));
  is(clover.tap("bottle"), "Already saved. Bottle, 2:10 pm. No amount logged.");
  is(clover.tap("bottle", siri, ",\"ml\":120"), "Saved. Bottle, 120 milliliters, 2:10 pm.");
  assert(clover.saved("\"ml\":120") && clover.saved("\"rev\":2"));
  is(clover.tap("bottle", siri, ",\"ml\":\"120\""), "Already saved. Bottle, 120 milliliters, 2:10 pm.");
  clover.pass(hour);
  clover.put(180 * 60, bottle90);
  is(clover.tap("bottle"), "Saved. Bottle, 90 milliliters, 3:10 pm. Same amount as last time.");
  assert(clover.saved("\"ml\":90") && clover.saved("\"contents\":\"milk\"") && clover.saved("\"assumed\":[\"ml\",\"contents\"]"));
  is(clover.tap("bottle", siri, ",\"oz\":\"3,5\""), "Saved. Bottle, 103.5 milliliters, 3:10 pm.");
  assert(clover.saved("\"ml\":103.5") && clover.saved("\"assumed\":[\"contents\"]"));
  clover.pass(hour);
  clover.ounces();
  is(clover.tap("bottle"), "Saved. Bottle, 3 and a half ounces, 4:10 pm. Same amount as last time.");
  is(clover.tap("bottle", siri, ",\"oz\":4"), "Saved. Bottle, 4 ounces, 4:10 pm.");
  assert(clover.saved("\"ml\":118.3"));

  clover.feeds("bottle");
  clover.pass(hour);
  is(clover.tap("feed"), "Saved. Bottle, 4 ounces, 5:10 pm. Same amount as last time.");
  is(clover.tap("feed"), "Already saved. Bottle, 4 ounces, 5:10 pm. Same amount as last time.");
  is(clover.tap("stop"), "No feed is running.");
  clover.pass(hour);
  is(clover.tap("bottle", siri, ",\"oz\":\" 5 \""), "Saved. Bottle, 5 ounces, 6:10 pm.");
  is(clover.tap("bottle", sticker), "Saved. Bottle, 6:10 pm. Same amount as last time.");
  assert(clover.saved("\"ml\":147.9"));
}

void howTheyFeedTests() {
  for (const char* how : {"breast", "both", "see", "tube"}) {
    board::blank();
    Nursery clover;
    clover.feeds(how);
    const string first = clover.tap("feed");
    if (strcmp(how, "tube") == 0) is(first, "Saved. Tube feed, 2:10 pm. No amount logged.");
    else is(first, "Feed started, 2:10 pm. No side logged.");
  }
  // Nobody has said how, so it's as it was last time.
  board::blank();
  Nursery clover;
  clover.put(0, R"("kind":"tube","d":{"ml":40})");
  is(clover.tap("feed"), "Saved. Tube feed, 40 milliliters, 2:10 pm. Same amount as last time.");
}

// A key that can't see care doesn't hear how much somebody else gave, or on which side they began.
void unseenTests() {
  board::blank();
  Nursery clover;
  clover.put(0, bottle90);
  is(clover.tap("bottle", sticker), "Saved. Bottle, 2:10 pm. Same amount as last time.");
  is(clover.tap("bottle", sticker), "Already saved. Bottle, 2:10 pm. Same amount as last time.");
  assert(clover.saved("\"ml\":90"));

  board::blank();
  Nursery other;
  other.put(-90 * 60, -78 * 60, breast(sideAt("right", noon - 90 * minute, noon - 78 * minute)));
  is(other.tap("feed", sticker), "Feed started, left side, 2:10 pm.");
  assert(other.saved("\"assumed\":[\"sides\"]"));
}

// The phone shows 11:23 to 12:43 and 1 h 20 min. Clover says no other length, whatever the seconds were.
void clockTests() {
  board::blank();
  Nursery clover;
  clover.put(-37 * 60 + 50, 43 * 60 + 10, R"("kind":"sleep")");
  clover.pass(17 * minute + 5);
  is(clover.ask("sleep"), "Awake for 1 hour 44 minutes, since 12:43 pm. The last sleep was 1 hour 20 minutes.");
}

void sleepTests() {
  board::blank();
  Nursery clover;
  is(clover.tap("awake"), "No sleep is running.");
  is(clover.tap("asleep"), "Sleep started, 2:10 pm.");
  is(clover.tap("asleep"), "Sleep already started, 2:10 pm.");
  clover.pass(25 * minute);
  is(clover.tap("asleep", sticker), "Sleep already started.");
  is(clover.tap("awake"), "Sleep ended after 25 minutes.");
  is(clover.tap("awake"), "Already saved. Sleep ended after 25 minutes.");
  clover.pass(35 * minute);
  is(clover.tap("awake"), "Sleep already ended, 2:35 pm.");
  is(clover.tap("sleep"), "Sleep started, 3:10 pm.");
  clover.pass(70 * minute);
  // Whoever picks the baby up may say so, and hears no more than that.
  is(clover.tap("sleep", sticker), "Sleep ended, 4:20 pm.");
  assert(clover.saved("\"editedPhone\":6"));
  is(clover.tap("awake", sticker), "Already saved. Sleep ended, 4:20 pm.");
  is(clover.tap("asleep"), "Sleep started, 4:20 pm.");
  clover.pass(15 * hour);
  for (const char* what : {"asleep", "sleep"}) {
    is(clover.tap(what), "409 Last sleep started 4:20 pm, 15 hours ago, and has no end time. Add the end time in Clover, then try again.");
  }
  is(clover.tap("awake"), "Sleep ended after 15 hours. You can edit the end time in Clover.");
}

void noteTests() {
  board::blank();
  Nursery clover;
  auto note = [&](const string& text) {
    const int status = clover.post("log", "{\"what\":\"note\",\"text\":" + text + "}", siri);
    return status == 200 ? clover.body : std::to_string(status) + " " + clover.body;
  };
  is(note(R"("smiled at the cat")"), "Saved: smiled at the cat");
  assert(clover.saved("\"kind\":\"note\"") && clover.saved("\"note\":\"smiled at the cat\""));
  is(note(R"("smiled at the cat")"), "Already saved: smiled at the cat");
  is(note(R"("Said \"ba\" \u2013 twice \ud83d\ude0a")"), "Saved: Said \"ba\" – twice 😊");
  const uint32_t before = clover.care.entries();
  const string longest(960, 'x');
  is(note("\"" + longest + "\""), "Note saved.");
  assert(clover.saved(longest));
  is(note("\"" + longest + "\""), "Note already saved.");
  is(note("\"" + longest + "x\""), "400 This note is too long.");
  is(note("\"\""), "400 Add a field named text with the note.");
  is(note("7"), "400 Add a field named text with the note.");
  assert(clover.care.entries() == before + 1);
}

void childTests() {
  board::blank();
  {
    // Nobody has written down a name, or not even a child.
    Nursery clover(nullptr);
    is(clover.tap("wet"), "Saved. Wet diaper, 2:10 pm.");
    is(clover.tap("asleep"), "Sleep started, 2:10 pm.");
    clover.baby("");
    is(clover.tap("awake"), "Sleep ended after 1 minute.");
    is(clover.tap("wet", siri, ",\"child\":2"), "400 No child named 2.");
  }
  board::blank();
  Nursery clover;
  clover.baby("Robin");
  is(clover.tap("wet"), "Saved. Wet diaper for Wren, 2:10 pm.");
  for (const char* child : {"2", "\"2\"", "\"Robin\"", "\"robin \"", "\" ROBIN\""}) {
    is(clover.tap("dirty", siri, string(",\"child\":") + child), child[0] == '2' ? "Saved. Dirty diaper for Robin, 2:10 pm."
                                                                                : "Already saved. Dirty diaper for Robin, 2:10 pm.");
  }
  assert(clover.saved("\"child\":[2]"));
  is(clover.tap("dirty", siri, ",\"child\":\"The baby\""), "Saved. Wet and dirty diaper for Wren, 2:10 pm.");
  is(clover.tap("wet", siri, ",\"child\":\"Ren\""), "400 No child named Ren. Use Wren or Robin.");
  is(clover.tap("wet", siri, ",\"child\":3"), "400 No child named 3. Use Wren or Robin.");
  is(clover.tap("wet", siri, ",\"child\":[2]"), "400 Invalid child. Use one name or number.");
  // Each has their own sleep and their own feed.
  is(clover.tap("sleep"), "Sleep started for Wren, 2:10 pm.");
  is(clover.tap("sleep", siri, ",\"child\":2"), "Sleep started for Robin, 2:10 pm.");
  clover.pass(10 * minute);
  is(clover.tap("awake", siri, ",\"child\":2"), "Sleep ended for Robin after 10 minutes.");
  is(clover.ask("sleep"), "Wren has been asleep for 10 minutes, since 2:10 pm. Robin has been awake for less than a minute, since 2:20 pm.");
  is(clover.ask("sleep&child=robin"), "Robin has been awake for less than a minute, since 2:20 pm. The last sleep was 10 minutes.");
  is(clover.ask("sleep&child=2"), "Robin has been awake for less than a minute, since 2:20 pm. The last sleep was 10 minutes.");
  is(clover.ask("sleep&child=Ren"), "400 No child named Ren. Use Wren or Robin.");
  // A name that's too long is cut between two letters, and what's no text is no name.
  string sent = "sleep&child=", said = "400 No child named ";
  for (int i = 0; i < 20; ++i) sent += "%C3%A9%E2%82%AC", said += i < 12 ? "é€" : "";
  is(clover.ask(sent), (said + "é. Use Wren or Robin.").c_str());
  is(clover.ask("sleep&child=%FF%C0%80"), clover.ask("sleep").c_str());
  is(clover.ask("diaper"), "Wren's last diaper 2:10 pm, wet and dirty, 10 minutes ago. Robin's last diaper 2:10 pm, dirty, 10 minutes ago.");
  is(clover.ask("diaper&child=the+baby"), "Wren's last diaper 2:10 pm, wet and dirty, 10 minutes ago. Robin's last diaper 2:10 pm, dirty, 10 minutes ago.");
  // The first is gone, so the second is all there is.
  assert(clover.save(only("remove", "00000000000b0000")) == "saved");
  is(clover.tap("wet"), "Saved. Wet diaper, 2:20 pm.");

  // One of them has no name yet, so it has the app's.
  board::blank();
  Nursery three;
  three.baby("");
  three.baby("Robin");
  is(three.tap("wet", siri, ",\"child\":2"), "Saved. Wet diaper for Baby 2, 2:10 pm.");
  is(three.tap("wet", siri, ",\"child\":\"baby 2\""), "Already saved. Wet diaper for Baby 2, 2:10 pm.");
  is(three.tap("wet", siri, ",\"child\":\"Ren\""), "400 No child named Ren. Use Wren, Baby 2 or Robin.");
  is(three.ask("feed"), "No feeds for Wren yet. No feeds for Baby 2 yet. No feeds for Robin yet.");
  is(three.ask("diaper&child=2"), "Baby 2's last diaper 2:10 pm, wet, just now.");
}

void rightTests() {
  board::blank();
  Nursery clover;
  const uint32_t before = clover.care.entries();
  const Who room = {Role::Key, 0, 8, mayRoom}, care = {Role::Key, 0, 9, mayCare}, stranger = {}, one = {Role::Key, 0, 10, 1u << 9};
  is(clover.tap("wet", one), "403 This key can't log diapers. Change this in Clover, under Settings, 'Siri, stickers, smart home'.");
  is(clover.tap("bottle", one), "403 This key can't log bottles. Change this in Clover, under Settings, 'Siri, stickers, smart home'.");
  is(clover.tap("left", one), "403 This key can't log breastfeeds. Change this in Clover, under Settings, 'Siri, stickers, smart home'.");
  is(clover.tap("feed", one), "403 This key can't log breastfeeds. Change this in Clover, under Settings, 'Siri, stickers, smart home'.");
  is(clover.tap("stop", one), "403 This key can't log feeds. Change this in Clover, under Settings, 'Siri, stickers, smart home'.");
  for (const char* what : {"asleep", "awake", "sleep"}) {
    is(clover.tap(what, one), "403 This key can't log sleep. Change this in Clover, under Settings, 'Siri, stickers, smart home'.");
  }
  is(clover.tap("pump", one), "403 This key can't log pumping. Change this in Clover, under Settings, 'Siri, stickers, smart home'.");
  is(clover.tap("bath", one), "403 This key can't log baths. Change this in Clover, under Settings, 'Siri, stickers, smart home'.");
  is(clover.tap("tummy", one), "403 This key can't log tummy time. Change this in Clover, under Settings, 'Siri, stickers, smart home'.");
  is(clover.tap("note", one, ",\"text\":\"hello\""), "403 This key can't log notes. Change this in Clover, under Settings, 'Siri, stickers, smart home'.");
  const Who helper = {Role::Helper, 2, 11, maskOf(kinds::kindNote)};
  is(clover.tap("wet", helper), "403 This phone can't log diapers. Change this in Clover, under People and phones.");
  for (const Who& who : {room, care}) {
    is(clover.tap("wet", who), "403 This key can't log entries. Change this in Clover, under Settings, 'Siri, stickers, smart home'.");
  }
  is(clover.tap("wet", stranger), "401 The key is missing. Add a header named Authorization with your key.");
  is(clover.ask("feed", stranger), "401 The key is missing. Add a header named Authorization with your key.");
  assert(clover.care.entries() == before);

  // Someone else's bottle feed is running, and this key may only end what it may begin.
  clover.put(130 * 60, R"("kind":"bottle","running":true)");
  const Who breastOnly = {Role::Key, 0, 12, maskOf(kinds::kindBreast)};
  is(clover.tap("stop", breastOnly), "403 This key can't log bottles. Change this in Clover, under Settings, 'Siri, stickers, smart home'.");
  is(clover.tap("left", breastOnly), "409 Last feed has no end time. Add the end time in Clover, then try again.");
  is(clover.tap("stop", sticker), "Feed ended, 2:10 pm.");
  is(clover.tap("stop", sticker), "Already saved. Feed ended, 2:10 pm.");

  // A backup may say that anything runs, such as the family's settings. That's no feed.
  assert(clover.post("restore", R"({"entries":[{"id":"0000000000000022","kind":"family","at":1797958800,"zone":0,)"
                                R"("running":true,"by":0,"phone":0,"rev":1,"d":{"json":"{}"}}]})") == 200);
  assert(clover.says("\"saved\""));
  clover.pass(hour);
  is(clover.tap("stop"), "No feed is running.");

  for (const char* about : {"feed", "diaper", "sleep", "medicine", "day"}) {
    is(clover.ask(about, room), "403 This key has no access to care. Turn on Care in Clover, under Settings, 'Siri, stickers, smart home'.");
  }
  is(clover.ask("room", care), "403 This key has no access to the room. Turn on Room in Clover, under Settings, 'Siri, stickers, smart home'.");
  assert(clover.get("say?about=room", jo) == 200 && clover.get("say?about=feed", jo) == 200);  // Every helper sees both.
}

void refusedTests() {
  board::blank();
  Nursery clover;
  const uint32_t before = clover.care.entries();
  constexpr const char* words = "wet, dirty, both, bottle, left, right, stop, feed, asleep, awake, sleep, pump, bath, tummy or note.";
  is(clover.tap("wett"), (string("400 Unknown word: wett. Use ") + words).c_str());
  is(clover.tap(""), (string("400 Choose what to log: ") + words).c_str());
  assert(clover.post("log", "{}", siri) == 400);
  is(clover.body, (string("Choose what to log: ") + words).c_str());
  is(clover.tap("medicine"), "400 Not saved. Log medicine in the Clover app.");
  is(clover.tap("wet", siri, ",\"children\":2"), "400 Unknown field: children.");
  is(clover.tap("wet", siri, ",\"source\":\"carrier pigeon\""), "400 Unknown source. Remove it.");
  is(clover.tap("wet", siri, ",\"ml\":90"), "400 The amount is for bottles. Remove it.");
  for (const char* amount : {"\"lots\"", "-3", "true", "\"4 oz\""}) {
    is(clover.tap("bottle", siri, string(",\"oz\":") + amount), "400 Invalid amount. Use a number.");
  }
  is(clover.tap("bottle", siri, ",\"ml\":1000"), "400 This amount is too large.");
  is(clover.tap("bottle", siri, ",\"oz\":100000"), "400 This amount is too large.");
  assert(clover.care.entries() == before);
  assert(clover.get("log", siri) == 400);
  is(clover.body, "The address is correct. Change the method to POST.");
  for (const char* query : {"say", "say?about=", "say?about=weather", "say?child=1"}) {
    assert(clover.get(query, siri) == 400);
    is(clover.body, "Ask about feed, diaper, sleep, medicine, day or room.");
  }

  board::blank();
  Nursery timeless("Wren", false);
  is(timeless.tap("wet"), "409 Clover's clock isn't set. Open the Clover app on a phone, then try again.");
  is(timeless.ask("feed"), "409 Clover's clock isn't set. Open the Clover app on a phone, then try again.");

  board::blank();
  Nursery failing;
  board::chip.failFrom = 0;
  board::chip.failCount = 1000000;
  is(failing.tap("wet"), "507 Not saved. Try again.");
  board::power();
  is(failing.tap("wet"), "Saved. Wet diaper, 2:10 pm.");
}

void fullTests() {
  board::blank(100);
  Nursery clover;
  const string letter = "\"kind\":\"letter\",\"d\":{\"text\":\"" + string(8000, 'x') + "\"}";
  uint32_t count = 0;
  char id[17];
  do snprintf(id, sizeof id, "%016x", unsigned(0xf0000 + count++));
  while (clover.save(create(id, letter.c_str())) == "saved");
  string said;
  do said = clover.tap("note", siri, ",\"text\":\"" + string(900, 'y') + std::to_string(count++) + "\"").substr(0, 4);
  while (said != "409 ");
  is(clover.body, "Not saved. Clover's storage is full.");
}

void aboutFeedTests() {
  board::blank();
  Nursery clover;
  is(clover.ask("feed"), "No feeds yet.");
  clover.put(90 * 60, 104 * 60, breast(sideAt("left", noon + 90 * minute, noon + 104 * minute)));
  is(clover.ask("feed"), "Last feed 1:30 pm, left side, 40 minutes ago. It lasted 14 minutes.");
  is(clover.ask("Feed%20"), "Last feed 1:30 pm, left side, 40 minutes ago. It lasted 14 minutes.");
  clover.put(110 * 60, 126 * 60, breast(sideAt("left", noon + 110 * minute, noon + 118 * minute) + "," +
                                        sideAt("right", noon + 118 * minute, noon + 126 * minute)));
  is(clover.ask("feed"), "Last feed 1:50 pm, both sides, right side last, 20 minutes ago. It lasted 16 minutes.");
  clover.put(120 * 60, bottle90);
  is(clover.ask("feed"), "Last feed 2:00 pm, bottle, 90 milliliters, 10 minutes ago.");
  clover.put(121 * 60, R"("kind":"bottle")");
  is(clover.ask("feed"), "Last feed 2:01 pm, bottle, 9 minutes ago.");
  clover.put(122 * 60, R"("kind":"tube","d":{"ml":40})");
  is(clover.ask("feed"), "Last feed 2:02 pm, tube, 40 milliliters, 8 minutes ago.");
  clover.put(123 * 60, 125 * 60, R"("kind":"breast")");
  is(clover.ask("feed"), "Last feed 2:03 pm, 7 minutes ago. It lasted 2 minutes.");
  clover.put(130 * 60, R"("kind":"breast")");
  is(clover.ask("feed"), "Last feed 2:10 pm, just now.");
  // What a phone with a wrong clock wrote for next week says nothing about today.
  clover.put(7 * 86400, bottle90);
  is(clover.ask("feed"), "Last feed 2:10 pm, just now.");

  is(clover.tap("left"), "Feed started, left side, 2:10 pm.");
  clover.pass(6 * minute);
  is(clover.ask("feed"), "Current feed started 2:10 pm, left side, 6 minutes ago.");
  clover.tap("right");
  clover.pass(2 * minute);
  is(clover.ask("feed"), "Current feed started 2:10 pm, 8 minutes ago. On the right side for 2 minutes.");
  clover.pass(2 * hour);
  is(clover.ask("feed"), "Last feed started 2:10 pm, 2 hours 8 minutes ago, and has no end time.");
  clover.tap("stop");
  clover.pass(13 * hour);
  is(clover.ask("feed"), "Last feed 2:10 pm, both sides, right side last, 15 hours 8 minutes ago. It lasted 2 hours 8 minutes.");
  clover.pass(24 * hour);
  is(clover.ask("feed"), "Last feed 2:10 pm, both sides, right side last, 1 day ago. It lasted 2 hours 8 minutes.");
}

void aboutSleepTests() {
  board::blank();
  Nursery clover;
  is(clover.ask("sleep"), "No sleep yet.");
  is(clover.ask("diaper"), "No diapers yet.");
  clover.put(-3600, 600, asleep);
  is(clover.ask("sleep"), "Awake for 2 hours, since 12:10 pm. The last sleep was 1 hour 10 minutes.");
  clover.pass(11 * hour);
  is(clover.ask("sleep"), "Last sleep ended 12:10 pm, 13 hours ago.");
  clover.tap("asleep");
  clover.pass(25 * minute);
  is(clover.ask("sleep"), "Asleep for 25 minutes, since 1:10 am.");
  clover.pass(15 * hour);
  is(clover.ask("sleep"), "Last sleep started 1:10 am, 15 hours 25 minutes ago, and has no end time.");
  clover.tap("dirty");
  clover.pass(3 * 86400);
  is(clover.ask("diaper"), "Last diaper 4:35 pm, dirty, 3 days ago.");
  clover.put(130 * 60 + 11 * 3600 + 25 * 60 + 15 * 3600 + 3 * 86400, R"("kind":"diaper")");
  is(clover.ask("diaper"), "Last diaper 4:35 pm, just now.");
}

// As the family wrote it: nothing counted, nothing worked out, nothing advised.
void aboutMedicineTests() {
  board::blank();
  Nursery clover;
  auto dose = [&](int32_t minutes, const char* d) { clover.put(minutes * 60, string("\"kind\":\"medicine\",\"d\":{") + d + "}"); };
  is(clover.ask("medicine"), "No medicine in the last 24 hours.");
  dose(-25 * 60, R"("name":"Tylenol")");
  is(clover.ask("medicine"), "No medicine in the last 24 hours.");
  dose(-10, R"("name":"Tylenol","amount":"2.5","unit":"ml")");
  is(clover.ask("medicine"), "Last medicine: Tylenol, 2.5 ml, 11:50 am, 2 hours 20 minutes ago.");
  dose(-270, R"("name":"Tylenol","amount":"2.5","unit":"ml")");
  is(clover.ask("medicine"), "Last medicine: Tylenol, 2.5 ml, 11:50 am, 2 hours 20 minutes ago. Before that: Tylenol at 7:30 am.");
  dose(-345, R"("name":"vitamin D")");
  is(clover.ask("medicine"), "Last medicine: Tylenol, 2.5 ml, 11:50 am, 2 hours 20 minutes ago. Before that: Tylenol at 7:30 am, "
                             "vitamin D at 6:15 am.");
  dose(-16 * 60, R"("name":"vitamin D")");
  is(clover.ask("medicine"), "Last medicine: Tylenol, 2.5 ml, 11:50 am, 2 hours 20 minutes ago. Before that: Tylenol at 7:30 am, "
                             "vitamin D at 6:15 am, vitamin D at 8:00 pm.");
  for (int i = 0; i < 3; ++i) dose(-17 * 60, R"("name":"vitamin D")");
  assert(clover.ask("medicine").find("at 8:00 pm, vitamin D at 7:00 pm. See all in Clover.") != string::npos);
  dose(129, R"("name":"Gripe water","unit":"drops")");
  assert(clover.ask("medicine").find("Last medicine: Gripe water, 2:09 pm, 1 minute ago. Before that: ") == 0);
  dose(130, R"("amount":"half a spoon")");
  assert(clover.ask("medicine").find("Last medicine: half a spoon, 2:10 pm, just now. Before that: Gripe water at 2:09 pm, ") == 0);
}

// Milk by tube isn't called a bottle.
void tubeDayTests() {
  board::blank();
  Nursery clover;
  clover.put(-5 * 3600, R"("kind":"tube","d":{"ml":60})");
  is(clover.ask("day"), "Today: 1 feed, 60 milliliters by tube.");
  clover.put(0, 600, breast(sideAt("left", noon, noon + 10 * minute)));
  is(clover.ask("day"), "Today: 2 feeds, 60 milliliters by tube.");
  clover.put(-3 * 3600, bottle90);
  is(clover.ask("day"), "Today: 3 feeds, 150 milliliters by bottle and tube.");
}

void aboutDayTests() {
  board::blank();
  Nursery clover;
  is(clover.ask("day"), "No feeds, diapers or sleep today.");
  clover.put(-6 * 3600 - 1, R"("kind":"diaper")");  // A second before six in the morning, so it's yesterday's.
  is(clover.ask("day"), "No feeds, diapers or sleep today.");
  clover.put(-6 * 3600, R"("kind":"diaper")");
  is(clover.ask("day"), "Today: 1 diaper.");
  clover.put(-5 * 3600, bottle90);
  is(clover.ask("day"), "Today: 1 feed, 90 milliliters by bottle, 1 diaper.");
  clover.put(-4 * 3600, bottle90);
  clover.put(-3 * 3600, R"("kind":"diaper")");
  is(clover.ask("day"), "Today: 2 feeds, 180 milliliters by bottle, 2 diapers.");
  clover.put(-3 * 3600, -3 * 3600 + 130 * 60, asleep);
  clover.put(3600, 7200, asleep);
  is(clover.ask("day"), "Today: 2 feeds, 180 milliliters by bottle, 2 diapers. Longest sleep 2 hours 10 minutes.");
  clover.put(0, 600, breast(sideAt("left", noon, noon + 10 * minute)));
  is(clover.ask("day"), "Today: 3 feeds, 180 milliliters by bottle, 2 diapers. Longest sleep 2 hours 10 minutes.");
  // One bottle's amount isn't known, and a sum that leaves it out would mislead. It tops up the feed before.
  clover.put(60, R"("kind":"bottle")");
  is(clover.ask("day"), "Today: 3 feeds, 2 diapers. Longest sleep 2 hours 10 minutes.");
  // The family's day begins at noon, so that was all yesterday but the last feed and the nap since.
  clover.family("0000000000000022", "family", R"({\"dayStart\":720})");
  is(clover.ask("day"), "Today: 1 feed. Longest sleep 1 hour.");
  // Within half an hour of the end of the one before it's the same feed, as on the app's page.
  for (const int at : {600 + 1799, 600 + 2 * 1799}) {
    clover.put(at, bottle90);
    is(clover.ask("day"), "Today: 1 feed. Longest sleep 1 hour.");
  }
  clover.put(600 + 2 * 1799 + 1800, bottle90);
  is(clover.ask("day"), "Today: 2 feeds. Longest sleep 1 hour.");
  clover.baby("Robin");
  is(clover.ask("day"), "Wren today: 2 feeds. No feeds, diapers or sleep for Robin today.");
  clover.tap("asleep", siri, ",\"child\":2");
  clover.pass(20 * minute);
  is(clover.ask("day"), "Wren today: 2 feeds. Robin today: longest sleep 20 minutes.");
  // The clocks go back on the night to November 1, 2026, so the day that began the morning before has 25 hours.
  board::blank();
  Nursery autumn;
  constexpr uint32_t six = 1793530800;  // In the morning
  auto diaper = [&](uint32_t at) { autumn.put(int32_t(at - noon), R"("kind":"diaper")"); };
  autumn.setTime(six - 1, TimeQuality::Clock);
  diaper(six - 25 * hour - 1);
  is(autumn.ask("day"), "No feeds, diapers or sleep today.");
  diaper(six - 25 * hour);
  is(autumn.ask("day"), "Today: 1 diaper.");
  autumn.setTime(six, TimeQuality::Clock);
  is(autumn.ask("day"), "No feeds, diapers or sleep today.");
}

void aboutRoomTests() {
  board::blank();
  Nursery clover;
  auto room = [&](float temperature, Quality quality, Quality co2) {
    clover.state.update([&](Readings& r) {
      r.temperature = {temperature, quality, clover.now};
      r.co2 = {600, co2, clover.now};
    });
    return clover.ask("room");
  };
  is(room(21.6f, Quality::Good, Quality::Good), "22 degrees, fresh air.");
  is(room(21.6f, Quality::Good, Quality::Missing), "22 degrees.");
  is(room(-1.2f, Quality::Reduced, Quality::Missing), "About -1 degrees.");
  is(room(0, Quality::Warming, Quality::Warming), "The air sensor is warming up. This takes less than a minute.");
  is(room(0, Quality::Missing, Quality::Warming), "The air sensor is warming up. This takes less than a minute.");
  is(room(0, Quality::Missing, Quality::Missing), "The air sensor isn't responding.");
  clover.ounces();
  is(room(21.6f, Quality::Good, Quality::Good), "71 degrees, fresh air.");
  BoardReport report;
  report.time.offer(TimeQuality::Clock, twoTen, clover.now);
  report.stuffy = true;
  clover.state.setBoard(report);
  is(room(21.6f, Quality::Good, Quality::Good), "71 degrees, stuffy air.");
}

// Until somebody chooses, the family's country says how they measure and how they read a clock.
void countryTests() {
  for (const char* code : {"US", "GB", "CA", ""}) {
    board::blank();
    Nursery clover;
    clover.country(code);
    clover.put(90 * 60, bottle90);
    clover.state.update([&](Readings& r) { r.temperature = {20, Quality::Good, clover.now}; });
    const string feed = clover.ask("feed"), room = clover.ask("room");
    if (strcmp(code, "US") == 0) {
      is(feed, "Last feed 1:30 pm, bottle, 3 ounces, 40 minutes ago.");
      is(room, "68 degrees.");
    } else {
      is(feed, strcmp(code, "GB") == 0 ? "Last feed 13:30, bottle, 90 milliliters, 40 minutes ago."
                                       : "Last feed 1:30 pm, bottle, 90 milliliters, 40 minutes ago.");
      is(room, "20 degrees.");
    }
  }
}

string filled(const char* sentence, const Facts& facts, bool ounces = false, bool twelve = true) {
  Speech speech;
  speech.now = twoTen;
  speech.ounces = ounces;
  speech.twelve = twelve;
  assert(speech.zone.parse("EST5EDT,M3.2.0,M11.1.0"));
  Buffer out;
  JsonOut json(out);
  speech.say(json, sentence, facts);
  return string(out.data(), out.size());
}

void speechTests() {
  auto length = [](uint32_t seconds) {
    Facts facts;
    facts.seconds = seconds;
    return filled("{long}", facts);
  };
  is(length(0), "less than a minute");
  is(length(59), "less than a minute");
  is(length(60), "1 minute");
  is(length(119), "1 minute");
  is(length(120), "2 minutes");
  is(length(3600), "1 hour");
  is(length(3660), "1 hour 1 minute");
  is(length(7200), "2 hours");
  is(length(26 * hour + 5 * minute), "26 hours 5 minutes");
  auto ago = [](uint32_t seconds, bool twelve = true) {
    Facts facts;
    facts.at = twoTen - seconds;
    return filled("{time}, {ago}", facts, false, twelve);
  };
  is(ago(0), "2:10 pm, just now");
  is(ago(uint32_t(-30)), "2:10 pm, just now");  // Another phone's clock is a little ahead.
  is(ago(59), "2:09 pm, just now");
  is(ago(60), "2:09 pm, 1 minute ago");
  is(ago(12 * hour - 61), "2:11 am, 11 hours 59 minutes ago");
  is(ago(12 * hour - 1), "2:10 am, 12 hours ago");
  is(ago(12 * hour), "2:10 am, 12 hours ago");
  is(ago(2 * hour + 10 * minute), "12:00 pm, 2 hours 10 minutes ago");
  is(ago(14 * hour + 10 * minute), "12:00 am, 14 hours 10 minutes ago");
  is(ago(day), "2:10 pm, 1 day ago");
  is(ago(3 * day), "2:10 pm, 3 days ago");
  is(ago(0, false), "14:10, just now");
  is(ago(12 * hour, false), "02:10, 12 hours ago");

  auto milk = [](uint32_t tenths, bool ounces) {
    Facts facts;
    facts.tenths = tenths;
    return filled("{much}", facts, ounces);
  };
  is(milk(0, false), "0 milliliters");
  is(milk(10, false), "1 milliliter");
  is(milk(25, false), "2.5 milliliters");
  is(milk(900, false), "90 milliliters");
  is(milk(1183, false), "118 milliliters");
  is(milk(1185, false), "118.5 milliliters");
  is(milk(74, true), "a quarter of an ounce");
  is(milk(148, true), "half an ounce");
  is(milk(222, true), "three quarters of an ounce");
  is(milk(296, true), "1 ounce");
  is(milk(370, true), "1 and a quarter ounces");
  is(milk(1035, true), "3 and a half ounces");
  is(milk(1109, true), "3 and three-quarter ounces");
  is(milk(1183, true), "4 ounces");
  is(milk(798, true), "2.7 ounces");
  is(milk(900, true), "3 ounces");
  // Whatever can be typed in ounces is said as it was typed.
  for (uint32_t hundredths = 5; hundredths <= 3300; hundredths += 5) {
    if (hundredths % 10 && hundredths % 25) continue;
    assert(ouncesOf(uint32_t(lround(hundredths * 2.95735295625))) == hundredths);
  }

  // Only a family with more than one child hears a name.
  Facts facts;
  facts.count = 2;
  is(filled("{last} feed. Bath{for}, {count} feeds", facts), "Last feed. Bath, 2 feeds");
  facts.who = "Wren";
  facts.right = true;
  is(filled("{last} feed. Bath{for}, {who}, {side} and {other}", facts), "Wren's last feed. Bath for Wren, Wren, right and left");
}

}  // namespace

int main() {
  speechTests();
  tapTests();
  twiceTests();
  sideTests();
  turnTests();
  bottleTests();
  howTheyFeedTests();
  unseenTests();
  clockTests();
  sleepTests();
  noteTests();
  childTests();
  rightTests();
  refusedTests();
  fullTests();
  aboutFeedTests();
  aboutSleepTests();
  aboutMedicineTests();
  aboutDayTests();
  tubeDayTests();
  aboutRoomTests();
  countryTests();
  puts("Everything Clover says is as it was meant");
}
