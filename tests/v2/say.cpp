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
  is(clover.tap("wet"), "Got it. A wet diaper for Wren, at 2:10.");
  assert(clover.saved("\"kind\":\"diaper\"") && clover.saved("\"what\":\"wet\"") && clover.saved("\"source\":\"api\""));
  assert(clover.saved("\"at\":" + std::to_string(twoTen)) && clover.saved("\"zone\":-300"));
  assert(clover.saved("\"phone\":5") && clover.care.entries() == before + 1);
  clover.pass(2 * minute);
  is(clover.tap("dirty"), "Got it. A dirty diaper for Wren, at 2:12.");
  clover.pass(2 * minute);
  is(clover.tap("both"), "Got it. A wet and dirty diaper for Wren, at 2:14.");
  is(clover.tap("bath"), "Got it. A bath for Wren, at 2:14.");
  is(clover.tap("tummy"), "Got it. Tummy time for Wren, at 2:14.");
  assert(clover.saved("\"kind\":\"tummy\"") && !clover.saved("\"running\""));
  is(clover.tap("pump"), "Pumping, since 2:14.");
  assert(clover.saved("\"kind\":\"pump\"") && clover.saved("\"running\":true"));
  clover.pass(18 * minute);
  is(clover.tap("pump"), "That was 18 minutes of pumping. The amount can wait.");
  // From a parent's phone or a helper's, the entry is theirs.
  is(clover.tap("wet", wren), "Got it. A wet diaper for Wren, at 2:32.");
  assert(clover.saved("\"source\":\"app\"") && clover.saved("\"by\":1") && clover.saved("\"phone\":1"));
  is(clover.tap("dirty", jo), "Got it. A dirty diaper for Wren, at 2:32.");
  assert(clover.saved("\"by\":2") && clover.saved("\"phone\":7"));
  is(clover.tap("wet", siri, R"(,"source":"nfc")"), "Got it. A wet diaper for Wren, at 2:32.");
  assert(clover.saved("\"source\":\"nfc\""));
  assert(clover.care.entries() == before + 9);
  // As a phone's keyboard may write it, with a capital first and a space last
  clover.pass(hour);
  assert(clover.post("log", R"({"What ":" Wet ", "child": "", "ml": null})", siri) == 200);
  is(clover.body, "Got it. A wet diaper for Wren, at 3:32.");
}

// Stickers get read twice, and Siri gets asked again.
void twiceTests() {
  board::blank();
  Nursery clover;
  is(clover.tap("wet"), "Got it. A wet diaper for Wren, at 2:10.");
  const uint32_t before = clover.care.entries();
  clover.pass(20);
  is(clover.tap("wet"), "Already written down. A wet diaper for Wren, at 2:10.");
  // Wet and then dirty is one diaper.
  is(clover.tap("dirty"), "Got it. A wet and dirty diaper for Wren, at 2:10.");
  assert(clover.saved("\"what\":\"both\"") && clover.saved("\"rev\":2"));
  for (const char* what : {"wet", "dirty", "both"}) {
    is(clover.tap(what), "Already written down. A wet and dirty diaper for Wren, at 2:10.");
  }
  assert(clover.care.entries() == before);
  // Another phone's is another diaper, for all that Clover knows. A minute later, so is one's own.
  is(clover.tap("wet", sticker), "Got it. A wet diaper for Wren, at 2:10.");
  clover.pass(40);
  is(clover.tap("wet"), "Got it. A wet diaper for Wren, at 2:11.");
  assert(clover.care.entries() == before + 2);

  is(clover.tap("bath"), "Got it. A bath for Wren, at 2:11.");
  is(clover.tap("bath"), "Already written down. A bath for Wren, at 2:11.");
  is(clover.tap("tummy"), "Got it. Tummy time for Wren, at 2:11.");
  is(clover.tap("tummy"), "Already written down. Tummy time for Wren, at 2:11.");
  is(clover.tap("pump"), "Pumping, since 2:11.");
  is(clover.tap("pump"), "Already written down. Pumping, since 2:11.");
  is(clover.tap("feed"), "Wren's eating, since 2:11. Say left or right, and Clover adds the side.");
  is(clover.tap("feed"), "Already written down. Wren's eating, since 2:11. Say left or right, and Clover adds the side.");
  is(clover.tap("sleep"), "Wren's asleep, since 2:11.");
  clover.pass(59);
  is(clover.tap("sleep"), "Already written down. Wren's asleep, since 2:11.");
  clover.pass(1);
  is(clover.tap("sleep"), "Wren's awake, after a minute of sleep.");
  is(clover.tap("sleep"), "Already written down. Wren's awake, after a minute of sleep.");
  // Someone took it back in the app, so it isn't there any more.
  clover.pass(5 * minute);
  is(clover.tap("sleep"), "Wren's asleep, since 2:17.");
  assert(clover.saved("\"kind\":\"sleep\""));
  const string id = clover.body.substr(clover.body.find("\"id\":\"") + 6, 16);
  assert(clover.save(only("remove", id.c_str())) == "saved");
  is(clover.tap("sleep"), "Wren's asleep, since 2:17.");
  // The answer was lost with Clover's power. The next start still knows.
  Nursery again(nullptr);
  again.setTime(twoTen + 7 * minute + 30, TimeQuality::Clock);
  is(again.tap("sleep"), "Already written down. Wren's asleep, since 2:17.");
  is(again.tap("sleep", sticker), "Wren's awake, at 2:17.");
}

void sideTests() {
  board::blank();
  Nursery clover;
  is(clover.tap("left"), "Wren's eating on the left side, since 2:10.");
  assert(clover.saved("\"running\":true") && clover.saved(sideAt("left", twoTen)) && !clover.saved("assumed"));
  is(clover.tap("left"), "Already written down. Wren's eating on the left side, since 2:10.");
  clover.pass(8 * minute);
  is(clover.tap("left"), "Wren's still on the left, for 8 minutes so far.");
  is(clover.tap("right"), "Wren's on the right now, after 8 minutes on the left.");
  assert(clover.saved(sideAt("left", twoTen, twoTen + 8 * minute) + "," + sideAt("right", twoTen + 8 * minute)));
  is(clover.tap("right"), "Already written down. Wren's eating on the right side, since 2:10.");
  clover.pass(10 * minute);
  is(clover.tap("stop"), "Wren ate for 8 minutes on the left and 10 minutes on the right.");
  assert(clover.saved("\"end\":" + std::to_string(twoTen + 18 * minute)));
  is(clover.tap("stop"), "Already written down. Wren ate for 8 minutes on the left and 10 minutes on the right.");
  clover.pass(minute);
  is(clover.tap("stop"), "No feed is running for Wren, so there's nothing to stop.");

  // The wrong sticker, and then the right one: the side is put right, not changed.
  is(clover.tap("right"), "Wren's eating on the right side, since 2:29.");
  clover.pass(20);
  is(clover.tap("left"), "Wren's eating on the left side, since 2:29.");
  assert(clover.saved("[" + sideAt("left", twoTen + 19 * minute) + "]"));
  clover.pass(minute);
  is(clover.tap("right"), "Wren's on the right now, after a minute on the left.");
  // Both the side and the feed ended in the app, where one side can be stopped by itself.
  clover.pass(5 * minute);
  is(clover.tap("stop"), "Wren ate for a minute on the left and 5 minutes on the right.");

  // A feed that somebody else began. Without a side, it began on this one.
  clover.pass(hour);
  const string id = clover.put(203 * 60, R"("kind":"breast","running":true)");
  is(clover.tap("left", jo), "Wren's eating on the left side, since 3:23.");
  assert(clover.saved("[" + sideAt("left", noon + 203 * minute) + "]") && clover.saved("\"editedPhone\":7"));
  clover.pass(4 * minute);
  is(clover.tap("right", jo), "Wren's on the right now, after 16 minutes on the left.");
  is(clover.tap("stop", jo), "Wren ate for 16 minutes on the left and a minute on the right.");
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
  is(clover.tap("feed"), "Wren's eating on the right side, since 2:10. The last feed began on the left.");
  assert(clover.saved("\"assumed\":[\"sides\"]") && clover.saved(sideAt("right", twoTen)));
  clover.pass(14 * minute);
  is(clover.tap("feed"), "Wren ate for 14 minutes, on the right side.");
  clover.pass(hour);
  is(clover.tap("feed"), "Wren's eating on the left side, since 3:24. The last feed began on the right.");
  // It was the other side after all, and now nothing about it is a guess.
  is(clover.tap("right"), "Wren's eating on the right side, since 3:24.");
  assert(!clover.saved("assumed"));
  clover.pass(3 * hour);
  // Nobody eats for so long. Only a person knows when it ended.
  for (const char* what : {"feed", "left"}) {
    is(clover.tap(what), "409 Wren's last feed began 3 hours ago, at 3:24, and has no end yet. Say in Clover when it ended, then try again.");
  }
  is(clover.tap("feed", sticker), "409 Wren's last feed has no end yet. Say in Clover when it ended, then try again.");
  is(clover.tap("stop"), "Wren ate for 3 hours, on the right side. If that's not right, change it in Clover.");
  clover.pass(13 * hour);
  is(clover.tap("feed"), "Wren's eating, since 7:24. Say left or right, and Clover adds the side.");
  assert(!clover.saved("sides") && !clover.saved("assumed"));
  is(clover.tap("right"), "Wren's eating on the right side, since 7:24.");
  clover.pass(hour);
  clover.tap("stop");
  clover.pass(hour);
  is(clover.tap("feed", sticker), "Wren's eating on the left side, since 9:24.");
}

// For a baby who has bottles, it's a bottle.
void bottleTests() {
  board::blank();
  Nursery clover;
  is(clover.tap("bottle"), "Got it. A bottle for Wren, at 2:10. The amount can wait.");
  assert(!clover.saved("\"ml\"") && !clover.saved("assumed"));
  is(clover.tap("bottle"), "Already written down. A bottle for Wren, at 2:10. The amount can wait.");
  is(clover.tap("bottle", siri, ",\"ml\":120"), "Got it. A bottle for Wren, 120 milliliters, at 2:10.");
  assert(clover.saved("\"ml\":120") && clover.saved("\"rev\":2"));
  is(clover.tap("bottle", siri, ",\"ml\":\"120\""), "Already written down. A bottle for Wren, 120 milliliters, at 2:10.");
  clover.pass(hour);
  clover.put(180 * 60, bottle90);
  is(clover.tap("bottle"), "Got it. A bottle for Wren, 90 milliliters like last time, at 3:10.");
  assert(clover.saved("\"ml\":90") && clover.saved("\"contents\":\"milk\"") && clover.saved("\"assumed\":[\"ml\",\"contents\"]"));
  is(clover.tap("bottle", siri, ",\"oz\":\"3,5\""), "Got it. A bottle for Wren, 103.5 milliliters, at 3:10.");
  assert(clover.saved("\"ml\":103.5") && clover.saved("\"assumed\":[\"contents\"]"));
  clover.pass(hour);
  clover.ounces();
  is(clover.tap("bottle"), "Got it. A bottle for Wren, 3 and a half ounces like last time, at 4:10.");
  is(clover.tap("bottle", siri, ",\"oz\":4"), "Got it. A bottle for Wren, 4 ounces, at 4:10.");
  assert(clover.saved("\"ml\":118.3"));

  clover.feeds("bottle");
  clover.pass(hour);
  is(clover.tap("feed"), "Got it. A bottle for Wren, 4 ounces like last time, at 5:10.");
  is(clover.tap("feed"), "Already written down. A bottle for Wren, 4 ounces like last time, at 5:10.");
  is(clover.tap("stop"), "No feed is running for Wren, so there's nothing to stop.");
  clover.pass(hour);
  is(clover.tap("bottle", siri, ",\"oz\":\" 5 \""), "Got it. A bottle for Wren, 5 ounces, at 6:10.");
  is(clover.tap("bottle", sticker), "Got it. A bottle for Wren, as large as the last one, at 6:10.");
  assert(clover.saved("\"ml\":147.9"));
}

void howTheyFeedTests() {
  for (const char* how : {"breast", "both", "see", "tube"}) {
    board::blank();
    Nursery clover;
    clover.feeds(how);
    const string first = clover.tap("feed");
    if (strcmp(how, "tube") == 0) is(first, "Got it. A tube feed for Wren, at 2:10. The amount can wait.");
    else is(first, "Wren's eating, since 2:10. Say left or right, and Clover adds the side.");
  }
  // Nobody has said how, so it's as it was last time.
  board::blank();
  Nursery clover;
  clover.put(0, R"("kind":"tube","d":{"ml":40})");
  is(clover.tap("feed"), "Got it. A tube feed for Wren, 40 milliliters like last time, at 2:10.");
}

// A key that can't see care doesn't hear how much somebody else gave, or on which side they began.
void unseenTests() {
  board::blank();
  Nursery clover;
  clover.put(0, bottle90);
  is(clover.tap("bottle", sticker), "Got it. A bottle for Wren, as large as the last one, at 2:10.");
  is(clover.tap("bottle", sticker), "Already written down. A bottle for Wren, as large as the last one, at 2:10.");
  assert(clover.saved("\"ml\":90"));

  board::blank();
  Nursery other;
  other.put(-90 * 60, -78 * 60, breast(sideAt("right", noon - 90 * minute, noon - 78 * minute)));
  is(other.tap("feed", sticker), "Wren's eating on the left side, since 2:10.");
  assert(other.saved("\"assumed\":[\"sides\"]"));
}

// The phone shows 11:23 to 12:43 and 1 h 20 min. Clover says no other length, whatever the seconds were.
void clockTests() {
  board::blank();
  Nursery clover;
  clover.put(-37 * 60 + 50, 43 * 60 + 10, R"("kind":"sleep")");
  clover.pass(17 * minute + 5);
  is(clover.ask("sleep"), "Wren has been awake since 12:43, so an hour and 44 minutes. The last sleep took an hour and 20 minutes.");
}

void sleepTests() {
  board::blank();
  Nursery clover;
  is(clover.tap("awake"), "Wren's awake already.");
  is(clover.tap("asleep"), "Wren's asleep, since 2:10.");
  is(clover.tap("asleep"), "Wren's asleep already, since 2:10.");
  clover.pass(25 * minute);
  is(clover.tap("asleep", sticker), "Wren's asleep already.");
  is(clover.tap("awake"), "Wren's awake, after 25 minutes of sleep.");
  is(clover.tap("awake"), "Already written down. Wren's awake, after 25 minutes of sleep.");
  clover.pass(35 * minute);
  is(clover.tap("awake"), "Wren's awake already, since 2:35.");
  is(clover.tap("sleep"), "Wren's asleep, since 3:10.");
  clover.pass(70 * minute);
  // Whoever picks the baby up may say so, and hears no more than that.
  is(clover.tap("sleep", sticker), "Wren's awake, at 4:20.");
  assert(clover.saved("\"editedPhone\":6"));
  is(clover.tap("awake", sticker), "Already written down. Wren's awake, at 4:20.");
  is(clover.tap("asleep"), "Wren's asleep, since 4:20.");
  clover.pass(15 * hour);
  for (const char* what : {"asleep", "sleep"}) {
    is(clover.tap(what), "409 Wren's last sleep began 15 hours ago, at 4:20 pm, and has no end yet. Say in Clover when it ended, then try again.");
  }
  is(clover.tap("awake"), "Wren's awake, after 15 hours of sleep. If that's not right, change it in Clover.");
}

void noteTests() {
  board::blank();
  Nursery clover;
  auto note = [&](const string& text) {
    const int status = clover.post("log", "{\"what\":\"note\",\"text\":" + text + "}", siri);
    return status == 200 ? clover.body : std::to_string(status) + " " + clover.body;
  };
  is(note(R"("smiled at the cat")"), "Written down: smiled at the cat");
  assert(clover.saved("\"kind\":\"note\"") && clover.saved("\"note\":\"smiled at the cat\""));
  is(note(R"("smiled at the cat")"), "Already written down: smiled at the cat");
  is(note(R"("Said \"ba\" \u2013 twice \ud83d\ude0a")"), "Written down: Said \"ba\" – twice 😊");
  const uint32_t before = clover.care.entries();
  const string longest(960, 'x');
  is(note("\"" + longest + "\""), "Written down, word for word.");
  assert(clover.saved(longest));
  is(note("\"" + longest + "\""), "Already written down, word for word.");
  is(note("\"" + longest + "x\""), "400 That's too long for one note.");
  is(note("\"\""), "400 Say the note in a field called text.");
  is(note("7"), "400 Say the note in a field called text.");
  assert(clover.care.entries() == before + 1);
}

void childTests() {
  board::blank();
  {
    // Nobody has written down a name, or not even a child.
    Nursery clover(nullptr);
    is(clover.tap("wet"), "Got it. A wet diaper for the baby, at 2:10.");
    is(clover.tap("asleep"), "The baby's asleep, since 2:10.");
    clover.baby("");
    is(clover.tap("awake"), "The baby's awake, after a minute of sleep.");
    is(clover.tap("wet", siri, ",\"child\":2"), "400 Clover doesn't know a child called 2. It knows the baby.");
  }
  board::blank();
  Nursery clover;
  clover.baby("Robin");
  is(clover.tap("wet"), "Got it. A wet diaper for Wren, at 2:10.");
  for (const char* child : {"2", "\"2\"", "\"Robin\"", "\"robin \"", "\" ROBIN\""}) {
    is(clover.tap("dirty", siri, string(",\"child\":") + child), child[0] == '2' ? "Got it. A dirty diaper for Robin, at 2:10."
                                                                                : "Already written down. A dirty diaper for Robin, at 2:10.");
  }
  assert(clover.saved("\"child\":[2]"));
  is(clover.tap("dirty", siri, ",\"child\":\"The baby\""), "Got it. A wet and dirty diaper for Wren, at 2:10.");
  is(clover.tap("wet", siri, ",\"child\":\"Ren\""), "400 Clover doesn't know a child called Ren. It knows Wren and Robin.");
  is(clover.tap("wet", siri, ",\"child\":3"), "400 Clover doesn't know a child called 3. It knows Wren and Robin.");
  is(clover.tap("wet", siri, ",\"child\":[2]"), "400 Name one child, or send a number.");
  // Each has their own sleep and their own feed.
  is(clover.tap("sleep"), "Wren's asleep, since 2:10.");
  is(clover.tap("sleep", siri, ",\"child\":2"), "Robin's asleep, since 2:10.");
  clover.pass(10 * minute);
  is(clover.tap("awake", siri, ",\"child\":2"), "Robin's awake, after 10 minutes of sleep.");
  is(clover.ask("sleep"), "Wren has been asleep since 2:10, so 10 minutes. Robin has been awake since 2:20.");
  is(clover.ask("sleep&child=robin"), "Robin has been awake since 2:20. The last sleep took 10 minutes.");
  is(clover.ask("sleep&child=2"), "Robin has been awake since 2:20. The last sleep took 10 minutes.");
  is(clover.ask("sleep&child=Ren"), "400 Clover doesn't know a child called Ren. It knows Wren and Robin.");
  // A name that's too long is cut between two letters, and what's no text is no name.
  string sent = "sleep&child=", said = "400 Clover doesn't know a child called ";
  for (int i = 0; i < 20; ++i) sent += "%C3%A9%E2%82%AC", said += i < 12 ? "é€" : "";
  is(clover.ask(sent), (said + "é. It knows Wren and Robin.").c_str());
  is(clover.ask("sleep&child=%FF%C0%80"), clover.ask("sleep").c_str());
  is(clover.ask("diaper"), "Wren had a wet and dirty diaper 10 minutes ago, at 2:10. Robin had a dirty diaper 10 minutes ago, at 2:10.");
  is(clover.ask("diaper&child=the+baby"), "Wren had a wet and dirty diaper 10 minutes ago, at 2:10. Robin had a dirty diaper 10 minutes ago, at 2:10.");
  // The first is gone, so the second is all there is.
  assert(clover.save(only("remove", "00000000000b0000")) == "saved");
  is(clover.tap("wet"), "Got it. A wet diaper for Robin, at 2:20.");
}

void rightTests() {
  board::blank();
  Nursery clover;
  const uint32_t before = clover.care.entries();
  const Who room = {Role::Key, 0, 8, mayRoom}, care = {Role::Key, 0, 9, mayCare}, stranger = {}, one = {Role::Key, 0, 10, 1u << 9};
  is(clover.tap("wet", one), "403 This key can't log diapers. Tick it in Clover, under People and phones.");
  is(clover.tap("bottle", one), "403 This key can't log bottles. Tick it in Clover, under People and phones.");
  is(clover.tap("left", one), "403 This key can't log breast feeds. Tick it in Clover, under People and phones.");
  is(clover.tap("feed", one), "403 This key can't log breast feeds. Tick it in Clover, under People and phones.");
  is(clover.tap("stop", one), "403 This key can't log feeds. Tick it in Clover, under People and phones.");
  for (const char* what : {"asleep", "awake", "sleep"}) {
    is(clover.tap(what, one), "403 This key can't log sleep. Tick it in Clover, under People and phones.");
  }
  is(clover.tap("pump", one), "403 This key can't log pumping. Tick it in Clover, under People and phones.");
  is(clover.tap("bath", one), "403 This key can't log baths. Tick it in Clover, under People and phones.");
  is(clover.tap("tummy", one), "403 This key can't log tummy time. Tick it in Clover, under People and phones.");
  is(clover.tap("note", one, ",\"text\":\"hello\""), "403 This key can't log notes. Tick it in Clover, under People and phones.");
  const Who helper = {Role::Helper, 2, 11, maskOf(kinds::kindNote)};
  is(clover.tap("wet", helper), "403 This phone can't log diapers. Tick it in Clover, under People and phones.");
  for (const Who& who : {room, care}) {
    is(clover.tap("wet", who), "403 This key can't log anything. Tick what it may log in Clover, under People and phones.");
  }
  is(clover.tap("wet", stranger), "401 There's no key in this. Add a header called Authorization, with your key in it.");
  is(clover.ask("feed", stranger), "401 There's no key in this. Add a header called Authorization, with your key in it.");
  assert(clover.care.entries() == before);

  // Someone else's bottle feed is running, and this key may only end what it may begin.
  clover.put(130 * 60, R"("kind":"bottle","running":true)");
  const Who breastOnly = {Role::Key, 0, 12, maskOf(kinds::kindBreast)};
  is(clover.tap("stop", breastOnly), "403 This key can't log bottles. Tick it in Clover, under People and phones.");
  is(clover.tap("left", breastOnly), "409 Wren's last feed has no end yet. Say in Clover when it ended, then try again.");
  is(clover.tap("stop", sticker), "Wren has finished eating, at 2:10.");
  is(clover.tap("stop", sticker), "Already written down. Wren has finished eating, at 2:10.");

  // A backup may say that anything runs, such as the family's settings. That's no feed.
  assert(clover.post("restore", R"({"entries":[{"id":"0000000000000022","kind":"family","at":1797958800,"zone":0,)"
                                R"("running":true,"by":0,"phone":0,"rev":1,"d":{"json":"{}"}}]})") == 200);
  assert(clover.says("\"saved\""));
  clover.pass(hour);
  is(clover.tap("stop"), "No feed is running for Wren, so there's nothing to stop.");

  for (const char* about : {"feed", "diaper", "sleep", "medicine", "day"}) {
    is(clover.ask(about, room), "403 This key can't see feeds, diapers or sleep. Tick Care in Clover, under People and phones.");
  }
  is(clover.ask("room", care), "403 This key can't see the room. Tick it in Clover, under People and phones.");
  assert(clover.get("say?about=room", jo) == 200 && clover.get("say?about=feed", jo) == 200);  // Every helper sees both.
}

void refusedTests() {
  board::blank();
  Nursery clover;
  const uint32_t before = clover.care.entries();
  constexpr const char* words = "wet, dirty, both, bottle, left, right, stop, feed, asleep, awake, sleep, pump, bath, tummy or note.";
  is(clover.tap("wett"), (string("400 Clover doesn't know wett. Say ") + words).c_str());
  is(clover.tap(""), (string("400 Say ") + words).c_str());
  assert(clover.post("log", "{}", siri) == 400);
  is(clover.body, (string("Say ") + words).c_str());
  is(clover.tap("medicine"), "400 Nothing is written down: a dose needs eyes. Log medicine in Clover, on your phone.");
  is(clover.tap("wet", siri, ",\"children\":2"), "400 Clover doesn't know a field called children here.");
  is(clover.tap("wet", siri, ",\"source\":\"carrier pigeon\""), "400 Clover doesn't know that source. Leave it out.");
  is(clover.tap("wet", siri, ",\"ml\":90"), "400 An amount goes with a bottle. Leave it out here.");
  for (const char* amount : {"\"lots\"", "-3", "true", "\"4 oz\""}) {
    is(clover.tap("bottle", siri, string(",\"oz\":") + amount), "400 Clover can't read that amount. Send a number.");
  }
  is(clover.tap("bottle", siri, ",\"ml\":1000"), "400 That's more than Clover can write down for one bottle.");
  is(clover.tap("bottle", siri, ",\"oz\":100000"), "400 That's more than Clover can write down for one bottle.");
  assert(clover.care.entries() == before);
  assert(clover.get("log", siri) == 400);
  is(clover.body, "That's the right address. Now choose POST as its method.");
  for (const char* query : {"say", "say?about=", "say?about=weather", "say?child=1"}) {
    assert(clover.get(query, siri) == 400);
    is(clover.body, "Ask about feed, diaper, sleep, medicine, day or room.");
  }

  board::blank();
  Nursery timeless("Wren", false);
  is(timeless.tap("wet"), "409 Clover doesn't know the time yet. Open its app on a phone, then try again.");
  is(timeless.ask("feed"), "409 Clover doesn't know the time yet. Open its app on a phone, then try again.");

  board::blank();
  Nursery failing;
  board::chip.failFrom = 0;
  board::chip.failCount = 1000000;
  is(failing.tap("wet"), "507 Not saved. Try again in a moment.");
  board::power();
  is(failing.tap("wet"), "Got it. A wet diaper for Wren, at 2:10.");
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
  is(clover.ask("feed"), "No feed is written down for Wren yet.");
  clover.put(90 * 60, 104 * 60, breast(sideAt("left", noon + 90 * minute, noon + 104 * minute)));
  is(clover.ask("feed"), "Wren ate 40 minutes ago, at 1:30. The left side, for 14 minutes.");
  is(clover.ask("Feed%20"), "Wren ate 40 minutes ago, at 1:30. The left side, for 14 minutes.");
  clover.put(110 * 60, 126 * 60, breast(sideAt("left", noon + 110 * minute, noon + 118 * minute) + "," +
                                        sideAt("right", noon + 118 * minute, noon + 126 * minute)));
  is(clover.ask("feed"), "Wren ate 20 minutes ago, at 1:50. Both sides, the right one last, for 16 minutes.");
  clover.put(120 * 60, bottle90);
  is(clover.ask("feed"), "Wren ate 10 minutes ago, at 2:00. A bottle, 90 milliliters.");
  clover.put(121 * 60, R"("kind":"bottle")");
  is(clover.ask("feed"), "Wren ate 9 minutes ago, at 2:01. A bottle.");
  clover.put(122 * 60, R"("kind":"tube","d":{"ml":40})");
  is(clover.ask("feed"), "Wren ate 8 minutes ago, at 2:02. By tube, 40 milliliters.");
  clover.put(123 * 60, 125 * 60, R"("kind":"breast")");
  is(clover.ask("feed"), "Wren ate 7 minutes ago, at 2:03. It took 2 minutes.");
  clover.put(130 * 60, R"("kind":"breast")");
  is(clover.ask("feed"), "Wren ate just now, at 2:10.");
  // What a phone with a wrong clock wrote for next week says nothing about today.
  clover.put(7 * 86400, bottle90);
  is(clover.ask("feed"), "Wren ate just now, at 2:10.");

  is(clover.tap("left"), "Wren's eating on the left side, since 2:10.");
  clover.pass(6 * minute);
  is(clover.ask("feed"), "Wren has been eating since 2:10, so 6 minutes. The left side.");
  clover.tap("right");
  clover.pass(2 * minute);
  is(clover.ask("feed"), "Wren has been eating since 2:10, so 8 minutes. The right side for 2 minutes now, after the left.");
  clover.pass(2 * hour);
  is(clover.ask("feed"), "Wren's last feed began 2 hours and 8 minutes ago, at 2:10, and has no end yet.");
  clover.tap("stop");
  clover.pass(13 * hour);
  is(clover.ask("feed"), "Wren ate 15 hours and 8 minutes ago, at 2:10 pm. Both sides, the right one last, for 2 hours and 8 minutes.");
  clover.pass(24 * hour);
  is(clover.ask("feed"), "Wren ate a day ago, at 2:10 pm. Both sides, the right one last, for 2 hours and 8 minutes.");
}

void aboutSleepTests() {
  board::blank();
  Nursery clover;
  is(clover.ask("sleep"), "No sleep is written down for Wren yet.");
  is(clover.ask("diaper"), "No diaper is written down for Wren yet.");
  clover.put(-3600, 600, asleep);
  is(clover.ask("sleep"), "Wren has been awake since 12:10, so 2 hours. The last sleep took an hour and 10 minutes.");
  clover.pass(11 * hour);
  is(clover.ask("sleep"), "Wren's last sleep ended 13 hours ago, at 12:10 pm.");
  clover.tap("asleep");
  clover.pass(25 * minute);
  is(clover.ask("sleep"), "Wren has been asleep since 1:10, so 25 minutes.");
  clover.pass(15 * hour);
  is(clover.ask("sleep"), "Wren's last sleep began 15 hours and 25 minutes ago, at 1:10 am, and has no end yet.");
  clover.tap("dirty");
  clover.pass(3 * 86400);
  is(clover.ask("diaper"), "Wren had a dirty diaper 3 days ago, at 4:35 pm.");
  clover.put(130 * 60 + 11 * 3600 + 25 * 60 + 15 * 3600 + 3 * 86400, R"("kind":"diaper")");
  is(clover.ask("diaper"), "Wren had a fresh diaper just now, at 4:35.");
}

// As the family wrote it: nothing counted, nothing worked out, nothing advised.
void aboutMedicineTests() {
  board::blank();
  Nursery clover;
  auto dose = [&](int32_t minutes, const char* d) { clover.put(minutes * 60, string("\"kind\":\"medicine\",\"d\":{") + d + "}"); };
  is(clover.ask("medicine"), "No medicine is written down for Wren in the past 24 hours.");
  dose(-25 * 60, R"("name":"Tylenol")");
  is(clover.ask("medicine"), "No medicine is written down for Wren in the past 24 hours.");
  dose(-10, R"("name":"Tylenol","amount":"2.5","unit":"ml")");
  is(clover.ask("medicine"), "Wren had Tylenol, 2.5 ml, 2 hours and 20 minutes ago, at 11:50.");
  dose(-270, R"("name":"Tylenol","amount":"2.5","unit":"ml")");
  is(clover.ask("medicine"), "Wren had Tylenol, 2.5 ml, 2 hours and 20 minutes ago, at 11:50. Before that, Tylenol at 7:30.");
  dose(-345, R"("name":"vitamin D")");
  is(clover.ask("medicine"), "Wren had Tylenol, 2.5 ml, 2 hours and 20 minutes ago, at 11:50. Before that, Tylenol at 7:30, and vitamin D at 6:15.");
  dose(-16 * 60, R"("name":"vitamin D")");
  is(clover.ask("medicine"), "Wren had Tylenol, 2.5 ml, 2 hours and 20 minutes ago, at 11:50. Before that, Tylenol at 7:30, and vitamin D at "
                             "6:15, and vitamin D at 8:00 pm.");
  for (int i = 0; i < 3; ++i) dose(-17 * 60, R"("name":"vitamin D")");
  assert(clover.ask("medicine").find("at 8:00 pm, and vitamin D at 7:00 pm, and more that's in Clover.") != string::npos);
  dose(129, R"("name":"Gripe water","unit":"drops")");
  assert(clover.ask("medicine").find("Wren had Gripe water a minute ago, at 2:09. Before that, ") == 0);
  dose(130, R"("amount":"half a spoon")");
  assert(clover.ask("medicine").find("Wren had medicine, half a spoon, just now, at 2:10. Before that, Gripe water at 2:09, and ") == 0);
}

// Milk by tube isn't called a bottle.
void tubeDayTests() {
  board::blank();
  Nursery clover;
  clover.put(-5 * 3600, R"("kind":"tube","d":{"ml":60})");
  is(clover.ask("day"), "Today Wren ate once, 60 milliliters in all.");
  clover.put(0, 600, breast(sideAt("left", noon, noon + 10 * minute)));
  is(clover.ask("day"), "Today Wren ate twice, 60 milliliters of it by tube.");
  clover.put(-3 * 3600, bottle90);
  is(clover.ask("day"), "Today Wren ate 3 times, 150 milliliters of it by bottle and tube.");
}

void aboutDayTests() {
  board::blank();
  Nursery clover;
  is(clover.ask("day"), "No feed, diaper or sleep is written down for Wren today yet.");
  clover.put(-6 * 3600 - 1, R"("kind":"diaper")");  // A second before six in the morning, so it's yesterday's.
  is(clover.ask("day"), "No feed, diaper or sleep is written down for Wren today yet.");
  clover.put(-6 * 3600, R"("kind":"diaper")");
  is(clover.ask("day"), "Today Wren had one diaper.");
  clover.put(-5 * 3600, bottle90);
  is(clover.ask("day"), "Today Wren ate once, 90 milliliters in all, and had one diaper.");
  clover.put(-4 * 3600, bottle90);
  clover.put(-3 * 3600, R"("kind":"diaper")");
  is(clover.ask("day"), "Today Wren ate twice, 180 milliliters in all, and had 2 diapers.");
  clover.put(-3 * 3600, -3 * 3600 + 130 * 60, asleep);
  clover.put(3600, 7200, asleep);
  is(clover.ask("day"), "Today Wren ate twice, 180 milliliters in all, and had 2 diapers. The longest sleep was 2 hours and 10 minutes.");
  clover.put(0, 600, breast(sideAt("left", noon, noon + 10 * minute)));
  is(clover.ask("day"), "Today Wren ate 3 times, 180 milliliters of it by bottle, and had 2 diapers. The longest sleep was 2 hours and 10 minutes.");
  // One bottle's amount isn't known, and a sum that leaves it out would mislead. It tops up the feed before.
  clover.put(60, R"("kind":"bottle")");
  is(clover.ask("day"), "Today Wren ate 3 times and had 2 diapers. The longest sleep was 2 hours and 10 minutes.");
  // The family's day begins at noon, so that was all yesterday but the last feed and the nap since.
  clover.family("0000000000000022", "family", R"({\"dayStart\":720})");
  is(clover.ask("day"), "Today Wren ate once. The longest sleep was an hour.");
  // Within half an hour of the end of the one before it's the same feed, as on the app's page.
  for (const int at : {600 + 1799, 600 + 2 * 1799}) {
    clover.put(at, bottle90);
    is(clover.ask("day"), "Today Wren ate once. The longest sleep was an hour.");
  }
  clover.put(600 + 2 * 1799 + 1800, bottle90);
  is(clover.ask("day"), "Today Wren ate twice. The longest sleep was an hour.");
  clover.baby("Robin");
  is(clover.ask("day"), "Today Wren ate twice. No feed, diaper or sleep is written down for Robin today yet.");
  clover.tap("asleep", siri, ",\"child\":2");
  clover.pass(20 * minute);
  is(clover.ask("day"), "Today Wren ate twice. Today Robin's longest sleep was 20 minutes.");
  // The clocks go back on the night to November 1, 2026, so the day that began the morning before has 25 hours.
  board::blank();
  Nursery autumn;
  constexpr uint32_t six = 1793530800;  // In the morning
  auto diaper = [&](uint32_t at) { autumn.put(int32_t(at - noon), R"("kind":"diaper")"); };
  autumn.setTime(six - 1, TimeQuality::Clock);
  diaper(six - 25 * hour - 1);
  is(autumn.ask("day"), "No feed, diaper or sleep is written down for Wren today yet.");
  diaper(six - 25 * hour);
  is(autumn.ask("day"), "Today Wren had one diaper.");
  autumn.setTime(six, TimeQuality::Clock);
  is(autumn.ask("day"), "No feed, diaper or sleep is written down for Wren today yet.");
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
  is(room(21.6f, Quality::Good, Quality::Good), "22 degrees, and the air is fresh.");
  is(room(21.6f, Quality::Good, Quality::Missing), "22 degrees.");
  is(room(-1.2f, Quality::Reduced, Quality::Missing), "About -1 degrees.");
  is(room(0, Quality::Warming, Quality::Warming), "The air sensor is waking up. That takes less than a minute.");
  is(room(0, Quality::Missing, Quality::Warming), "The air sensor is waking up. That takes less than a minute.");
  is(room(0, Quality::Missing, Quality::Missing), "Clover can't hear from its air sensor. Everything else works.");
  clover.ounces();
  is(room(21.6f, Quality::Good, Quality::Good), "71 degrees, and the air is fresh.");
  BoardReport report;
  report.time.offer(TimeQuality::Clock, twoTen, clover.now);
  report.stuffy = true;
  clover.state.setBoard(report);
  is(room(21.6f, Quality::Good, Quality::Good), "71 degrees, and the air is getting stuffy.");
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
      is(feed, "Wren ate 40 minutes ago, at 1:30. A bottle, 3 ounces.");
      is(room, "68 degrees.");
    } else {
      is(feed, strcmp(code, "GB") == 0 ? "Wren ate 40 minutes ago, at 13:30. A bottle, 90 milliliters."
                                       : "Wren ate 40 minutes ago, at 1:30. A bottle, 90 milliliters.");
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
  is(length(60), "a minute");
  is(length(119), "a minute");
  is(length(120), "2 minutes");
  is(length(3600), "an hour");
  is(length(3660), "an hour and a minute");
  is(length(7200), "2 hours");
  is(length(26 * hour + 5 * minute), "26 hours and 5 minutes");
  auto ago = [](uint32_t seconds, bool twelve = true) {
    Facts facts;
    facts.at = twoTen - seconds;
    return filled("{ago}, at {time}", facts, false, twelve);
  };
  is(ago(0), "just now, at 2:10");
  is(ago(uint32_t(-30)), "just now, at 2:10");  // Another phone's clock is a little ahead.
  is(ago(59), "just now, at 2:09");
  is(ago(60), "a minute ago, at 2:09");
  is(ago(12 * hour - 61), "11 hours and 59 minutes ago, at 2:11");
  is(ago(12 * hour - 1), "12 hours ago, at 2:10 am");
  is(ago(12 * hour), "12 hours ago, at 2:10 am");
  is(ago(2 * hour + 10 * minute), "2 hours and 10 minutes ago, at 12:00");
  is(ago(14 * hour + 10 * minute), "14 hours and 10 minutes ago, at 12:00 am");
  is(ago(day), "a day ago, at 2:10 pm");
  is(ago(3 * day), "3 days ago, at 2:10 pm");
  is(ago(0, false), "just now, at 14:10");
  is(ago(12 * hour, false), "12 hours ago, at 02:10");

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

  Facts facts;
  facts.count = 1;
  is(filled("{who} ate {times}. {who} and {who} {count}", facts), "The baby ate once. The baby and the baby 1");
  facts.who = "Wren";
  facts.count = 2;
  facts.right = true;
  is(filled("{who} ate {times}, {side} and {other}", facts), "Wren ate twice, right and left");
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
