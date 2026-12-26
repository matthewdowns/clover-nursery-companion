// Host tests for what the API decides: who gets in, and what becomes of each change. Sockets, headers and
// sizes are tested by web_test.py. tools/v2.py lists the files this needs.
#include "api.h"
#include <esp_heap_caps.h>
#include <algorithm>
#include <vector>

namespace {

// The log's one way in, and it's shut to everyone else.
void joinTests() {
  board::blank();
  char code[Access::codeDigits + 1];
  Access::Token token;
  {
    Board clover;
    const Who nobody;
    for (const char* path : {"now", "changes", "entries", "entries/00000000000a0001/history", "room/history",
                             "settings", "health", "access", "doses", "shift", "live", "logs", "say/feed", "nothing/such"}) {
      assert(clover.get(path, nobody) == 401 && clover.says("\"not_joined\""));
    }
    for (const char* path : {"changes", "restore", "settings", "clock", "access/allow", "access/key", "access/remove"}) {
      assert(clover.post(path, "{}", nobody) == 401);
    }
    assert(clover.get("hello", nobody) == 200 && clover.says("\"claimed\":false") && clover.says("\"you\":null"));

    assert(clover.access.setupCode(false, code) && strlen(code) == 8);
    // No code, a wrong one, and too many of them
    assert(clover.post("join", "{}", nobody) == 400);
    // Nobody is there to answer a request yet.
    assert(clover.post("join", R"({"name":"A stranger's phone"})", nobody) == 403 && clover.says("setup code"));
    string wrong = code;
    wrong[3] = wrong[3] == '9' ? '0' : char(wrong[3] + 1);
    for (int i = 0; i < Access::maxGuesses; ++i) assert(clover.post("join", "{\"code\":\"" + wrong + "\"}", nobody) == 403);
    const string right = string("{\"code\":\"") + code + "\"}";
    assert(clover.post("join", right, nobody) == 429 && clover.retryAfter == 60);
    clover.now += Access::guessWaitMs;
    assert(clover.post("join", right, nobody) == 200 && clover.says("\"role\":\"parent\"") && clover.says("\"phone\":1"));
    assert(strlen(clover.token) == 32 && !clover.says(clover.token) && !clover.retryAfter);
    // Its answer was lost on the way. Nobody has used that token, so the same code lets the phone in again.
    memcpy(token, clover.token, sizeof token);
    assert(clover.get("hello", nobody) == 200 && clover.says("\"claimed\":false"));
    assert(clover.post("join", right, nobody) == 200 && strcmp(token, clover.token) != 0);
    assert(clover.known(token).role == Role::None);
    memcpy(token, clover.token, sizeof token);
    assert(clover.known(token).role == Role::Parent);
    // Only its hash is kept.
    for (const auto& stored : board::nvs) assert(stored.second.find(token) == string::npos);
    // It lets in only the first.
    assert(!clover.access.setupCode(false, code) && clover.post("join", right, nobody) == 403);
    assert(clover.get("hello", nobody) == 200 && clover.says("\"claimed\":true"));
  }
  Board again;
  assert(again.known(token).role == Role::Parent && !again.access.setupCode(false, code));
  string other = token;
  other[31] = other[31] == '0' ? '1' : '0';
  assert(again.known(other.c_str()).role == Role::None && again.known("").role == Role::None);
}

Access::Grant grantOf(Role role, uint8_t person, uint32_t may = 0, uint32_t ends = 0) {
  Access::Grant grant;
  grant.role = role;
  grant.person = person;
  grant.may = may;
  grant.ends = ends;
  snprintf(grant.name, sizeof grant.name, "Phone of %u", unsigned(person));
  return grant;
}

using Outcome = Access::Outcome;

void phoneTests() {
  board::blank();
  Access::Token token, second, helper;
  Who first, who;
  const Access::Grant wrens = grantOf(Role::Parent, 1), help = grantOf(Role::Helper, 2);
  auto role = [](Access& access, const char* token) { return access.who(token, 0, 0).role; };
  // Power lost at any write of the first join: the next try still gets in.
  for (int writes = 0; writes < 3; ++writes) {
    board::blank();
    Access::Code code;
    {
      Access access;
      access.begin();
      assert(access.setupCode(false, code));
      board::nvsWritesLeft = writes;
      if (access.join(code, "", false, 0, 0, token, who) == Outcome::Done) assert(role(access, token) == Role::Parent);
      board::nvsWritesLeft = -1;
    }
    Access access;
    access.begin();
    assert(access.state(false) == Access::State::Open && access.setupCode(false, code));
    assert(access.join(code, "", false, 0, 0, token, who) == Outcome::Done && role(access, token) == Role::Parent);
    assert(access.state(false) == Access::State::Claimed);
    // The console's way back in, for a phone that lost its token
    assert(access.forget() && access.state(false) == Access::State::Open && role(access, token) == Role::None);
    Access again;
    again.begin();
    assert(again.state(false) == Access::State::Open);
  }
  board::blank();
  {
    Access access;
    access.begin();
    assert(access.add(wrens, 0, token, first) == Outcome::Done && first.phone == 1);
    assert(access.add(help, 0, helper, who) == Outcome::Done && who.phone == 2);
    // The last parent stays: with nobody left, whoever came next could have claimed the family's log.
    assert(access.remove(first.phone) == Outcome::LastParent && role(access, token) == Role::Parent);
    assert(access.add(grantOf(Role::Parent, 3), 0, second, who) == Outcome::Done && who.phone == 3);
    const uint32_t version = access.version();
    assert(access.remove(3) == Outcome::Done && role(access, second) == Role::None && access.remove(2) == Outcome::Done);
    assert(access.version() != version && !access.stillIn(3, 0) && access.stillIn(1, 0));
    assert(access.remove(3) == Outcome::NotFound && access.remove(0) == Outcome::NotFound);
  }
  {
    // Phone 3 was the newest and is gone. The next is still 4, so its old entries stay its own.
    Access access;
    access.begin();
    assert(role(access, helper) == Role::None);
    assert(access.add(help, 0, helper, who) == Outcome::Done && who.phone == 4 && access.remove(4) == Outcome::Done);
    for (uint32_t phone = 5; phone < 300; ++phone) {
      assert(access.add(help, 0, helper, who) == Outcome::Done && who.phone == phone && access.remove(phone) == Outcome::Done);
    }
    for (int i = 1; i < Access::maxPhones; ++i) assert(access.add(help, 0, helper, who) == Outcome::Done);
    assert(access.add(help, 0, helper, who) == Outcome::Full);
    // Flash that won't take it: no phone is let in that a restart would forget.
    assert(access.remove(300) == Outcome::Done);
    board::nvsWritesLeft = 0;
    assert(access.add(wrens, 0, helper, who) == Outcome::NotSaved && !helper[0]);
    assert(access.change(301, wrens) == Outcome::NotSaved && access.remove(301) == Outcome::NotSaved);
    board::nvsWritesLeft = -1;
    assert(access.stillIn(301, 0));
    // The longest name there is, and what it may do, come back after a restart. Its role never changes.
    Access::Grant longest = grantOf(Role::Parent, maxPeople, ~mayNoMore, UINT32_MAX);
    memset(longest.name, 'x', Access::nameBytes);
    longest.name[Access::nameBytes] = '\0';
    assert(access.change(301, longest) == Outcome::Done);
    Access again;
    again.begin();
    Access::Phone phone;
    assert(again.find(301, 0, phone) && phone.grant.role == Role::Helper && phone.grant.person == maxPeople);
    assert(phone.grant.may == ~mayNoMore && phone.grant.ends == UINT32_MAX && strlen(phone.grant.name) == Access::nameBytes);
  }
  // A list that can't be read is not an empty one.
  Access::Code code;
  board::nvsBroken = true;
  Access broken;
  broken.begin();
  board::nvsBroken = false;
  assert(broken.state(false) == Access::State::Recovery && !broken.setupCode(false, code));
  assert(broken.join("", "", false, 0, 0, token, who) == Outcome::Closed);
  Access::Request asked;
  assert(broken.ask("Ash", false, 0, asked) == Outcome::Closed);
  board::nvs["settings:access/p1"] = "nonsense";
  Access damaged;
  damaged.begin();
  assert(damaged.state(false) == Access::State::Recovery);

  // Phones gone but entries there: someone's log, so it isn't up for claiming.
  board::nvs.clear();
  Board clover;
  assert(clover.save(create(a, R"("kind":"note","note":"private")")) == "saved");
  assert(clover.api.hasEntries() && clover.access.state(true) == Access::State::Recovery);
  assert(!clover.access.setupCode(true, code) && clover.access.setupCode(false, code));
  assert(clover.post("join", string("{\"code\":\"") + code + "\"}", Who()) == 403 && clover.says("No parent's phone has access"));
  assert(clover.get("hello", Who()) == 200 && clover.says("\"claimed\":true"));
}

// A Clover with Wren's phone, whose token is used, and Robin as person 2
struct Home : Board {
  Access::Token wrens = "";
  Home() {
    Access::Code code;
    Who who;
    assert(access.setupCode(false, code));
    assert(access.join(code, "Wren's phone", false, now, start, wrens, who) == Outcome::Done);
    assert(known(wrens).phone == 1);
    assert(save(create("00000000000c0001", R"("kind":"person","d":{"json":"{}"})")) == "saved");
    assert(save(create("00000000000c0002", R"("kind":"person","d":{"json":"{}"})")) == "saved");
  }
  static string asked(const string& request, const string& secret) {
    return "{\"request\":" + request + ",\"secret\":\"" + secret + "\"}";
  }
  // Makes a helper with a code and returns it as the web server would.
  Who helper(const string& rest) {
    assert(post("access/invite", "{\"name\":\"Jo\",\"person\":2," + rest + "}") == 200);
    assert(post("join", "{\"code\":\"" + member("code") + "\"}", Who()) == 200);
    return known(token);
  }
};

// A second parent's phone: it asks, both phones show the same two words, and a parent answers.
void approvalTests() {
  board::blank();
  Home clover;
  const Who nobody;
  const string name = R"({"name":"Ash's phone"})";
  assert(clover.post("join", name, nobody) == 200 && clover.says("\"waiting\":true"));
  const string request = clover.member("request"), secret = clover.member("secret"), phrase = clover.member("phrase");
  const string asked = Home::asked(request, secret);
  assert(secret.size() == 32 && phrase.find(' ') != string::npos && !clover.token[0]);
  assert(clover.post("join", asked, nobody) == 200 && clover.body == "{\"waiting\":true}");
  // Another phone can't collect the answer, and the secret is never shown to anyone else.
  assert(clover.post("join", Home::asked(request, string(32, '0')), nobody) == 404);
  assert(clover.get("access") == 200 && clover.says(phrase.c_str()) && clover.says("Ash's phone") && !clover.says(secret.c_str()));

  const string yes = "{\"request\":" + request + ",\"person\":2}";
  assert(clover.post("access/allow", "{\"request\":" + request + "}") == 400);
  assert(clover.post("access/allow", "{\"request\":" + request + ",\"person\":3}") == 400 && clover.says("Person not found"));
  assert(clover.post("access/allow", "{\"request\":" + request + ",\"person\":2,\"role\":\"key\"}") == 400);
  assert(clover.post("access/allow", R"({"request":99,"person":2})") == 404);
  assert(clover.post("access/allow", yes) == 200 && !clover.says(phrase.c_str()));
  assert(clover.post("access/allow", yes) == 200);  // Both parents tapped.
  assert(clover.post("access/refuse", "{\"request\":" + request + "}") == 404);
  // The answer with the token is lost, so the phone asks again and gets another in the same place.
  assert(clover.post("join", asked, nobody) == 200 && clover.says("\"role\":\"parent\"") && clover.says("\"phone\":2"));
  const string lost = clover.token;
  // Until it has a token that works, it isn't a parent who could let anyone in.
  assert(clover.post("access/remove", R"({"phone":1})") == 409 && clover.says("\"last_parent\""));
  assert(clover.post("join", asked, nobody) == 200 && clover.says("\"phone\":2") && lost != clover.token);
  const string token = clover.token;
  assert(clover.known(lost.c_str()).role == Role::None);
  const Who ash = clover.known(token.c_str());
  assert(ash.role == Role::Parent && ash.person == 2 && ash.phone == 2);
  assert(clover.post("join", asked, nobody) == 404);  // Used, so it's over.
  assert(clover.post("join", asked, ash) == 409 && clover.says("\"joined\""));
  clover.now += 5000;
  assert(clover.get("access") == 200 && clover.says(R"("name":"Ash's phone","seen":5)"));

  // Either parent may change or remove the other's phone.
  assert(clover.post("access/change", R"({"phone":2,"name":"Ash's old phone"})", ash) == 200 && clover.says("old phone"));
  assert(clover.post("access/change", R"({"phone":2,"may":["room"]})") == 400);
  assert(clover.post("access/change", R"({"phone":2,"name":"a\nb"})") == 400);
  assert(clover.post("access/change", R"({"phone":9,"name":"Nobody"})") == 404);
  assert(clover.post("access/remove", R"({"phone":2})") == 200 && clover.known(token.c_str()).role == Role::None);
  assert(clover.post("access/remove", R"({"phone":2})") == 404 && clover.post("access/remove", "{}") == 404);
  assert(clover.post("access/nothing", "{}") == 404 && clover.get("access/remove") == 404);

  // Refused
  assert(clover.post("join", name, nobody) == 200);
  const string other = clover.member("request"), its = Home::asked(other, clover.member("secret"));
  assert(clover.post("access/refuse", "{\"request\":" + other + "}") == 200);
  assert(clover.post("access/allow", "{\"request\":" + other + ",\"person\":2}") == 404);
  assert(clover.post("join", its, nobody) == 403 && clover.says("\"refused\""));
  // Taken back by the phone that asked, and by no other. No parent sees it then, or could still answer it.
  const auto takeBack = [](const string& which, const string& with) {
    return "{\"request\":" + which + ",\"secret\":\"" + with + "\",\"cancel\":true}";
  };
  for (const bool allowed : {false, true}) {
    assert(clover.post("join", name, nobody) == 200);
    const string third = clover.member("request"), key = clover.member("secret");
    assert(clover.post("join", takeBack(third, string(32, '0')), nobody) == 404);
    if (allowed) assert(clover.post("access/allow", "{\"request\":" + third + ",\"person\":2}") == 200);
    // A phone that got in another way meanwhile can do it too.
    assert(clover.post("join", takeBack(third, key), allowed ? nobody : ash) == 200 && clover.body == "{}" && !clover.token[0]);
    assert(clover.get("access") == 200 && clover.says("\"requests\":[]"));
    assert(clover.post("access/allow", "{\"request\":" + third + ",\"person\":2}") == 404);
    assert(clover.post("join", Home::asked(third, key), nobody) == 404);
    assert(clover.post("join", takeBack(third, key), nobody) == 404);
  }
  // Four may wait at once, each with its own words, for ten minutes.
  string phrases;
  for (int i = 0; i < Access::maxRequests; ++i) {
    assert(clover.post("join", name, nobody) == 200);
    assert(phrases.find(clover.member("phrase")) == string::npos);
    phrases += clover.member("phrase") + ";";
  }
  const string late = Home::asked(clover.member("request"), clover.member("secret"));
  assert(clover.post("join", name, nobody) == 429);
  clover.now += Access::requestMs;
  assert(clover.post("join", late, nobody) == 404 && clover.get("access") == 200 && clover.says("\"requests\":[]"));
  assert(clover.post("join", name, nobody) == 200);
}

// A helper sees the baby's day and logs what it was let. Everything else is a parent's.
void helperTests() {
  board::blank();
  Home clover;
  const Who nobody;
  assert(clover.save(create("0000000000000025", R"("kind":"howTo","d":{"json":"{\"nap\":\"White noise\"}"})")) == "saved");
  assert(clover.save(create("00000000000b0001", R"("kind":"child","d":{"json":"{\"name\":\"Fern\"}"})")) == "saved");
  assert(clover.save(create("00000000000b0002", R"("kind":"letter","d":{"text":"Dear Fern"})")) == "saved");
  assert(clover.save(create("00000000000b0003", R"("kind":"note","note":"Between us")")) == "saved");
  assert(clover.save(create("00000000000b0004", R"("kind":"medicine","note":"Between us","d":{"name":"Vitamin D","amount":"1 drop","reason":"Private"})")) == "saved");
  assert(clover.save(create("00000000000b0005", R"("kind":"bottle","note":"Between us","d":{"ml":90})")) == "saved");
  assert(clover.save(create("00000000000b0006", R"("kind":"sleep","running":true,"note":"Between us")")) == "saved");
  assert(clover.save(create("00000000000b0007", R"("kind":"pump","d":{"leftMl":40})")) == "saved");

  assert(clover.post("access/invite", R"({"name":"Jo","person":2,"may":["letter"]})") == 400);
  assert(clover.post("access/invite", R"({"name":"Jo","person":2,"may":"bottle"})") == 400);
  assert(clover.post("access/invite", R"({"person":2,"may":[]})") == 400);
  assert(clover.post("access/invite", R"({"name":"Jo","may":[]})") == 400);
  assert(clover.post("access/invite", R"({"name":"Jo","person":2,"ends":1798000000})") == 400);
  assert(clover.post("access/invite", R"({"name":"Jo","person":2,"may":["bottle","sleep"],"ends":1798040000})") == 200);
  const string code = clover.member("code"), phone = clover.member("phone");
  assert(code.size() == 8 && phone == "2");
  for (const auto& stored : board::nvs) assert(stored.second.find(code) == string::npos);
  assert(clover.get("access") == 200 && clover.says("\"waiting\":true") && !clover.says(code.c_str()));
  // The code is good until a token has been used once.
  assert(clover.post("join", "{\"code\":\"" + code + "\"}", wren) == 409);  // A parent trying it out keeps their phone.
  assert(clover.post("join", "{\"code\":\"" + code + "\"}", nobody) == 200 && clover.says("\"helper\""));
  assert(clover.post("join", "{\"code\":\"" + code + "\"}", nobody) == 200 && clover.says("\"phone\":2"));
  const string token = clover.token;
  const Who jo = clover.known(token.c_str());
  assert(jo.role == Role::Helper && jo.phone == 2 && jo.person == 2);
  assert(clover.post("join", "{\"code\":\"" + code + "\"}", nobody) == 403 && clover.says("\"wrong_code\""));

  // Every parent's route, by name
  for (const char* path : {"changes", "entries", "entries?kind=letter", "entries/00000000000b0002/history",
                           "entries/00000000000b0005/history", "room/history", "settings", "health", "access"}) {
    assert(clover.get(path, jo) == 403 && clover.says("\"not_allowed\""));
  }
  for (const char* path : {"settings", "clock", "access/allow", "access/refuse", "access/invite", "access/key",
                           "access/change", "access/remove", "live", "now"}) {
    assert(clover.post(path, "{}", jo) == 403);
  }
  assert(clover.get("hello", jo) == 200 && clover.says(R"("may":["bottle","sleep"],"ends":1798040000)"));
  assert(clover.get("now", jo) == 200 && clover.says("\"timeQuality\":\"clock\"") && clover.says("\"ml\":90") && clover.says("\"kind\":\"sleep\"") && clover.says("\"room\""));
  assert(clover.says("\"zone\":{\"name\":") && !clover.says("altitudeM"));
  assert(!clover.says("Between us") && !clover.says("pump") && !clover.says("\"by\"") && !clover.says("storage"));
  assert(clover.get("doses", jo) == 200 && clover.says("Vitamin D") && clover.says("1 drop"));
  assert(!clover.says("Private") && !clover.says("Between us"));
  assert(clover.get("doses") == 200 && clover.says("Private"));
  assert(clover.get("shift", jo) == 200 && clover.says("White noise") && clover.says("Fern") && clover.says("\"entries\":[]"));
  assert(!clover.says("Dear") && !clover.says("Between us"));
  // Its own name, the country for the numbers to call, the color of the app, and the quiet hours: that's all it learns of the family.
  assert(clover.says("\"country\":null,\"colour\":null") && clover.says("\"quietStartMinute\":1140,\"quietEndMinute\":420"));
  assert(clover.save(edit("00000000000c0001", 1, R"({"d":{"json":"{\"name\":\"Robin\"}"}})")) == "saved");
  assert(clover.save(edit("00000000000c0002", 1, R"({"d":{"json":"{\"name\":\"Jo\"}"}})")) == "saved");
  assert(clover.save(create("0000000000000022", R"("kind":"family","d":{"json":"{\"country\":\"AU\",\"colour\":\"violet\",\"dedication\":\"Dear\"}"})")) == "saved");
  assert(clover.get("shift", jo) == 200 && clover.says("\"country\":\"AU\",\"colour\":\"violet\"") && clover.says("\"number\":2") && clover.says("Jo"));
  assert(!clover.says("Robin") && !clover.says("Dear"));

  // It adds what it may, and sees and mends its own.
  assert(clover.save(create(a, R"("kind":"bottle","note":"All gone","d":{"ml":60})"), jo) == "saved" && clover.says("All gone"));
  assert(clover.save(create(b, R"("kind":"diaper")"), jo) == "refused:kind");
  assert(clover.save(create(b, R"("kind":"letter","d":{"text":"x"})"), jo) == "refused:kind");
  assert(clover.save(create(b, R"("kind":"person","d":{"json":"{}"})"), jo) == "refused:kind");
  assert(clover.save(edit(a, 1, R"({"d":{"ml":70}})"), jo) == "saved");
  assert(clover.save(only("remove", a), jo) == "saved" && clover.save(only("putBack", a), jo) == "saved");
  assert(clover.get("shift", jo) == 200 && clover.says("All gone") && clover.says("\"ml\":70"));

  // Not anybody else's, and it isn't told that they exist.
  for (const char* id : {"00000000000b0002", "00000000000b0003", "00000000000b0005"}) {
    assert(clover.save(edit(id, 1, R"({"note":"x"})"), jo) == "unknown" && !clover.says("\"entry\""));
    assert(clover.save(only("remove", id), jo) == "unknown" && clover.save(only("putBack", id), jo) == "unknown");
    assert(clover.save(create(id, R"("kind":"bottle")"), jo) == "conflict");
    assert(!clover.says("Between us") && !clover.says("Dear"));
  }
  assert(clover.save(create(b, R"("kind":"sleep","running":true)"), jo) == "running");
  assert(clover.says("00000000000b0006") && !clover.says("Between us"));
  // But whoever picks the baby up can end the sleep.
  const string stop = R"({"op":"stop","id":"00000000000b0006","base":1,"end":1798000300})";
  assert(clover.save(stop, jo) == "saved" && clover.says("1798000300") && !clover.says("Between us"));
  assert(clover.save(stop, jo) == "same" && !clover.says("Between us"));
  assert(clover.save(only("remove", "00000000000b0006"), jo) == "unknown");
  assert(clover.save(create(c, R"("kind":"breast","running":true)")) == "saved");
  assert(clover.save(string(R"({"op":"stop","id":")") + c + R"(","end":1798000300})", jo) == "unknown");
  // Once a parent has added their own words to its entry, it's the parent's.
  assert(clover.save(edit(a, 4, R"({"note":"Between us"})")) == "saved");
  assert(clover.save(edit(a, 5, R"({"d":{"ml":80}})"), jo) == "refused:id" && !clover.says("Between us"));
  assert(clover.get("shift", jo) == 200 && !clover.says("Between us"));
  // Its own entries close after a day, whatever time it gives them.
  assert(clover.save(create(b, R"("kind":"bottle","loggedAt":1890000000)"), jo) == "saved");
  assert(clover.save(edit(b, 1, R"({"note":"x"})"), jo) == "refused:id");
  assert(clover.save(create("00000000000a0004", R"("kind":"bottle")"), jo) == "saved");
  assert(clover.post("access/change", R"({"phone":2,"may":["bottle"],"ends":null})") == 200);
  const Who same = clover.known(token.c_str());
  assert(same.may == 1u << 2 && same.ends == 0 && clover.save(create("00000000000a0005", R"("kind":"sleep")"), same) == "refused:kind");
  clover.setTime(start + 86401, TimeQuality::Clock);
  assert(clover.save(edit("00000000000a0004", 1, R"({"note":"x"})"), same) == "refused:id");
  assert(clover.get("doses", same) == 200 && clover.says("\"doses\":[]"));
}

// A helper's own code doesn't let it go on guessing a parent's.
void guessTests() {
  board::blank();
  Home clover;
  const Who nobody;
  const auto join = [&](const string& code) { return clover.post("join", "{\"code\":\"" + code + "\"}", nobody); };
  assert(clover.post("access/invite", R"({"name":"Jo","person":2,"may":[]})") == 200);
  const string code = clover.member("code"), wrong = code == "12345678" ? "12345679" : "12345678";
  for (int i = 0; i < Access::maxGuesses; ++i) assert(join(wrong) == 403 && (i == Access::maxGuesses - 1 || join(code) == 200));
  assert(join(wrong) == 429 && join(code) == 429);
  // The family waits a minute, no more, however often it's tried meanwhile.
  clover.now += Access::guessWaitMs - 1;
  assert(join(code) == 429);
  clover.now += 1;
  assert(join(code) == 200);
  // Slips far apart never add up.
  for (int i = 0; i < 2 * Access::maxGuesses; ++i) {
    clover.now += Access::guessWaitMs;
    assert(join(wrong) == 403 && join(code) == 200);
  }
}

// How a helper's time ends
void endingTests() {
  board::blank();
  Home clover;
  const Who nobody;
  const Who jo = clover.helper(R"("may":["bottle"],"ends":1798040000)");
  const string token = clover.token;
  assert(jo.role == Role::Helper && clover.access.stillIn(jo.phone, 1798039999) && !clover.access.stillIn(jo.phone, 1798040000));
  clover.setTime(1798040000, TimeQuality::Clock);
  // After a power cut without the clock chip, Clover doesn't know the time. Whoever was out by then stays out, even if it
  // never asked since. Another phone's request is enough.
  clover.known("0123456789abcdef0123456789abcdef");
  Access cut;
  cut.begin();
  assert(cut.who(token.c_str(), 0, 0).ended && !cut.stillIn(jo.phone, 0));
  assert(cut.who(token.c_str(), 0, 1798039999).role == Role::Helper);  // Unless the time it had was wrong
  const Who over = clover.known(token.c_str());
  assert(over.role == Role::None && over.ended && clover.get("now", over) == 401 && clover.says("\"ended\""));
  assert(clover.get("hello", over) == 200 && clover.says("\"you\":null,\"ended\":true,\"ends\":1798040000}"));
  assert(clover.get("access") == 200 && clover.says("\"ended\":true"));
  // More time, without a new code
  assert(clover.post("access/change", "{\"phone\":" + std::to_string(jo.phone) + R"(,"ends":1798080000})") == 200);
  assert(clover.known(token.c_str()).role == Role::Helper);
  // An unknown time ends nobody's stay.
  assert(clover.access.who(token.c_str(), 0, 0).role == Role::Helper);

  // Removed, whether or not its code was ever used
  assert(clover.post("access/remove", "{\"phone\":" + std::to_string(jo.phone) + "}") == 200);
  assert(clover.known(token.c_str()).role == Role::None && !clover.known(token.c_str()).ended);
  assert(clover.post("access/invite", R"({"name":"Jo","person":2,"may":[]})") == 200);
  string code = clover.member("code");
  assert(clover.post("access/remove", "{\"phone\":" + clover.member("phone") + "}") == 200);
  assert(clover.post("join", "{\"code\":\"" + code + "\"}", nobody) == 403);
  // A code nobody uses is over after a week.
  assert(clover.post("access/invite", R"({"name":"Jo","person":2,"may":[]})") == 200);
  code = clover.member("code");
  clover.setTime(1798040000 + Access::codeSeconds, TimeQuality::Clock);
  assert(clover.post("join", "{\"code\":\"" + code + "\"}", nobody) == 403);
  // Those that are over make room when it's needed.
  for (int i = 1; i < Access::maxPhones; ++i) {
    assert(clover.post("access/invite", R"({"name":"Jo","person":2,"may":[]})") == 200);
  }
  assert(clover.post("access/invite", R"({"name":"Jo","person":2,"may":[]})") == 409 && clover.says("\"full\""));
  assert(clover.known(clover.wrens).role == Role::Parent);
}

// A key for a Shortcut does only what was ticked.
void keyTests() {
  board::blank();
  Home clover;
  assert(clover.save(create(a, R"("kind":"bottle","note":"Between us","d":{"ml":90})")) == "saved");
  auto key = [&](const char* may) {
    assert(clover.post("access/key", string(R"({"name":"Kitchen button","may":)") + may + "}") == 200);
    const string key = clover.member("key");
    assert(key.size() == 32);
    const Who who = clover.known(key.c_str());
    assert(who.role == Role::Key && who.person == 0);
    return who;
  };
  const Who room = key(R"(["room"])"), care = key(R"(["care"])"), log = key(R"(["diaper"])"), lights = key(R"(["lights"])");
  assert(clover.get("now", room) == 200 && clover.says("co2Ppm") && !clover.says("bottle") && !clover.says("last"));
  assert(!clover.says("\"zone\":{"));
  assert(clover.get("room/history", room) == 200 && clover.get("room/history", care) == 403);
  assert(clover.get("now", care) == 200 && !clover.says("co2Ppm") && clover.says("\"ml\":90") && !clover.says("Between us"));
  assert(clover.get("doses", care) == 200 && clover.get("doses", room) == 403);
  for (const Who& who : {log, lights}) assert(clover.get("now", who) == 403 && clover.get("doses", who) == 403);
  for (const Who& who : {room, care, log, lights}) {
    for (const char* path : {"shift", "live", "changes", "entries", "settings", "health", "access"}) assert(clover.get(path, who) == 403);
  }
  const string diaper = create(b, R"("kind":"diaper","d":{"what":"wet"})");
  assert(clover.save(diaper, room) == "403" && clover.save(diaper, lights) == "403" && clover.save(diaper, log) == "saved");
  // With no right to see the care, it isn't shown what's in the way.
  assert(clover.save(create(a, R"("kind":"diaper")"), log) == "conflict" && !clover.says("\"entry\""));
}

// A save sent again, because its answer was lost
// Whoever feeds the baby may change the side of a feed that somebody else began, and nothing else about it.
void switchTests() {
  board::blank();
  Home clover;
  const Who button = {Role::Key, 0, 7, 1u << kinds::kindBreast}, other = {Role::Key, 0, 8, 1u << kinds::kindBottle};
  auto change = [](const char* side, uint32_t at) {
    return string(R"({"op":"switch","id":")") + a + R"(","side":")" + side + R"(","at":)" + std::to_string(at) + "}";
  };
  assert(clover.save(create(a, R"("kind":"breast","running":true,"note":"Between us","d":{"sides":[{"side":"left","at":1798000000}]})")) == "saved");
  assert(clover.save(change("right", start + 300), other) == "unknown" && !clover.says("\"entry\""));
  assert(clover.save(change("right", start + 300), button) == "saved" && !clover.says("Between us"));
  assert(clover.save(change("right", start + 300), button) == "same");
  assert(clover.save(edit(a, 2, R"({"note":"x"})"), button) == "unknown" && clover.save(only("remove", a), button) == "unknown");
  assert(clover.get("entries") == 200 && clover.says(R"([{"side":"left","at":1798000000,"end":1798000300},{"side":"right","at":1798000300}])"));
  // Once it has ended, it's as closed to them as any other.
  assert(clover.save(string(R"({"op":"stop","id":")") + a + R"(","end":1798000600})") == "saved");
  assert(clover.save(change("left", start + 700), button) == "unknown" && !clover.says("\"entry\""));
}

// A script may leave the zone out. It's the family's, as it is on that day.
void zoneTests() {
  board::blank();
  Board clover;
  const string december = create(a, R"("kind":"note")");
  const string july = R"({"op":"create","entry":{"id":"00000000000a0002","at":1783000000,"kind":"note"}})";
  assert(clover.post("settings", R"({"zone":{"name":"America/New_York","rule":"EST5EDT,M3.2.0,M11.1.0"}})") == 200);
  assert(clover.save(december + "," + july + "," + create(c, R"("kind":"note","zone":60)")) == "saved saved saved");
  for (const char* zone : {"\"at\":1798000000,\"zone\":-300", "\"at\":1783000000,\"zone\":-240", "\"zone\":60"}) {
    assert(clover.get("entries") == 200 && clover.says(zone));
  }
  // Sent again because its answer was lost, it's still the same entry.
  assert(clover.save(december + "," + july) == "same same");
}

void repeatTests() {
  board::blank();
  Board clover;
  const string bottle = create(a, R"("kind":"bottle","d":{"ml":100})");
  assert(clover.save(bottle) == "saved" && clover.care.seq() == 1);
  assert(clover.save(bottle) == "same" && clover.care.seq() == 1 && clover.says("\"ml\":100"));
  assert(clover.save(bottle + "," + bottle) == "same same");
  assert(clover.save(bottle, {Role::Parent, 1, 9}) == "same");  // Joined again since, so another phone number
  // Corrected on the phone before it knew the first was saved. "same" here would lose the correction.
  assert(clover.save(create(a, R"("kind":"bottle","d":{"ml":60})")) == "conflict" && clover.says("\"ml\":100"));
  assert(clover.save(create(a, R"("kind":"note","note":"hello")")) == "conflict");

  const string note = edit(a, 1, R"({"note":"slowly"})");
  assert(clover.save(note) == "saved" && clover.care.seq() == 2);
  assert(clover.save(note) == "same" && clover.care.seq() == 2);
  assert(clover.save(bottle) == "same" && clover.says("\"rev\":2"));  // Compared with the first version
  assert(clover.save(edit(a, 2, R"({"note":"slowly","d":{"ml":100}})")) == "same");  // Changes nothing
  assert(clover.save(only("remove", a)) == "saved" && clover.save(only("remove", a)) == "same");
  assert(clover.save(only("putBack", a)) == "saved" && clover.save(only("putBack", a)) == "same");
  assert(clover.get((string("entries/") + a + "/history").c_str()) == 200 && clover.says("\"rev\":4") && !clover.says("\"rev\":5"));
}

// A change sent again after someone else has undone it
void undoneTests() {
  board::blank();
  Board clover;
  auto based = [](const char* op, int base, const char* more = "") {
    return string(R"({"op":")") + op + R"(","id":")" + a + R"(","base":)" + std::to_string(base) + more + "}";
  };
  assert(clover.save(create(a, R"("kind":"note","note":"old")")) == "saved");
  assert(clover.save(based("remove", 1)) == "saved" && clover.save(based("remove", 1)) == "same");
  assert(clover.save(based("putBack", 2), robin) == "saved");
  assert(clover.save(based("remove", 1)) == "conflict" && !clover.says("removed"));
  assert(clover.save(based("remove", 3)) == "saved");
  assert(clover.save(based("putBack", 2), robin) == "conflict" && clover.says("\"removed\":true"));
  assert(clover.save(based("putBack", 4)) == "saved");

  assert(clover.save(edit(a, 5, R"({"note":"new"})")) == "saved" && clover.save(edit(a, 6, R"({"note":"old"})"), robin) == "saved");
  assert(clover.save(edit(a, 5, R"({"note":"new"})")) == "conflict" && clover.says("\"note\":\"old\""));
  assert(clover.save(edit(a, 5, R"({"zone":60})")) == "saved");  // Nobody undid this one.
  assert(clover.save(edit(a, 7, R"({"note":"new"})")) == "saved");

  board::blank();
  Board other;
  assert(other.save(create(a, R"("kind":"sleep","running":true)")) == "saved");
  assert(other.save(based("stop", 1, R"(,"end":1798000900)")) == "saved" && other.save(based("stop", 1, R"(,"end":1798000900)")) == "same");
  assert(other.save(edit(a, 2, R"({"running":true})"), robin) == "saved");
  assert(other.save(based("stop", 1, R"(,"end":1798000900)")) == "conflict" && other.says("\"running\":true"));
  assert(other.save(based("stop", 0, R"(,"end":1798000900)")) == "refused:base");
}

// Two parents each correct a guess in the same bottle, both from the version they had seen.
void assumedTests() {
  board::blank();
  Board clover;
  const string ml = edit(a, 1, R"({"assumed":["at","contents"],"d":{"ml":90}})");
  const string contents = edit(a, 1, R"({"assumed":["at","ml"],"d":{"contents":"formula"}})");
  assert(clover.save(create(a, R"("kind":"bottle","assumed":["at","ml","contents"],"d":{"ml":60,"contents":"milk"})")) == "saved");
  assert(clover.save(ml) == "saved" && clover.save(contents, robin) == "saved");
  assert(clover.says(R"("assumed":["at"])") && clover.says("\"ml\":90") && clover.says("\"contents\":\"formula\""));
  assert(clover.save(ml) == "same" && clover.save(contents, robin) == "same");  // Their answers were lost.
  // Someone puts the first amount back, as a guess again. The change that was undone doesn't come back by itself.
  assert(clover.save(edit(a, 3, R"({"assumed":["ml","at"],"d":{"ml":60}})"), robin) == "saved");
  assert(clover.says(R"("assumed":["at","ml"])") && clover.save(ml) == "conflict" && clover.says("\"ml\":60"));

  // Both guesses were right, so only the names differ. Confirming one again is no conflict either.
  const string first = edit(b, 1, R"({"assumed":["contents"]})"), second = edit(b, 1, R"({"assumed":["ml"]})");
  assert(clover.save(create(b, R"("kind":"bottle","assumed":["ml","contents"],"d":{"ml":60,"contents":"milk"})")) == "saved");
  assert(clover.save(first) == "saved" && clover.says(R"("assumed":["contents"])"));
  assert(clover.save(second, robin) == "saved" && !clover.says("assumed"));
  assert(clover.save(first) == "same" && clover.save(second, robin) == "same");
  assert(clover.save(edit(b, 3, R"({"assumed":["ml"]})")) == "saved" && clover.says(R"("assumed":["ml"])"));
  assert(clover.save(first, robin) == "saved" && !clover.says("assumed"));
  // One adds a guess while another corrects one.
  assert(clover.save(edit(b, 4, R"({"assumed":["ml","side"]})")) == "refused:assumed");
  assert(clover.save(edit(b, 4, R"({"assumed":["ml","end"],"end":1798000900})")) == "saved" && clover.says(R"("assumed":["end"])"));
}

void conflictTests() {
  board::blank();
  Board clover;
  assert(clover.save(create(a, R"("kind":"bottle","d":{"ml":100,"contents":"milk"})")) == "saved");
  // Two phones, two fields: both are kept.
  assert(clover.save(edit(a, 1, R"({"d":{"ml":120}})")) == "saved");
  assert(clover.save(edit(a, 1, R"({"note":"warm"})"), robin) == "saved");
  assert(clover.says("\"ml\":120") && clover.says("\"note\":\"warm\"") && clover.says("\"editedBy\":2") && clover.says("\"editedPhone\":2"));
  // The same field: the second is asked, and sees what's there.
  assert(clover.save(edit(a, 1, R"({"d":{"ml":90}})"), robin) == "conflict" && clover.says("\"ml\":120"));
  assert(clover.save(edit(a, 1, R"({"d":{"ml":120}})"), robin) == "same");  // They agree.
  assert(clover.save(edit(a, 3, R"({"d":{"ml":90}})"), robin) == "saved");
  // A field cleared by one and changed by another
  assert(clover.save(edit(a, 4, R"({"d":{"contents":null}})")) == "saved" && !clover.says("contents"));
  assert(clover.save(edit(a, 4, R"({"d":{"contents":"formula"}})"), robin) == "conflict");
  // The start and the end are one thing.
  assert(clover.save(edit(a, 5, R"({"end":1798000900})")) == "saved");
  assert(clover.save(edit(a, 5, R"({"at":1797999000})"), robin) == "conflict");
  // A version that never was, and an entry that never was
  assert(clover.save(edit(a, 40, R"({"note":"x"})")) == "conflict");
  assert(clover.save(edit(b, 1, R"({"note":"x"})")) == "unknown" && clover.save(only("remove", b)) == "unknown");
  // Removed by one, changed by the other: a person decides.
  assert(clover.save(only("remove", a)) == "saved" && clover.says("\"removed\":true") && clover.says("\"removedAt\""));
  assert(clover.save(edit(a, 6, R"({"note":"cold"})"), robin) == "conflict" && clover.says("\"removed\":true"));
  assert(clover.save(only("putBack", a)) == "saved" && !clover.says("removed") && clover.says("\"note\":\"warm\""));

  // Two long texts from two phones, too long for one entry together: a person decides, and neither is lost.
  constexpr const char* letter = "00000000000a0004";
  const string note = R"({"note":")" + string(960, 'n') + "\"}", words = R"({"d":{"text":")" + string(7990, 'x') + "\"}}";
  assert(clover.save(create(letter, R"("kind":"letter","d":{"text":"Dear Rowan"})")) == "saved");
  assert(clover.save(edit(letter, 1, words.c_str())) == "saved");
  assert(clover.save(edit(letter, 1, note.c_str()), robin) == "conflict" && clover.says("xxxx"));
  assert(clover.save(edit(letter, 2, note.c_str()), robin) == "refused:note");

  // One batch, several changes to one entry, each seeing the one before
  assert(clover.save(create(b, R"("kind":"note","note":"a")") + "," + edit(b, 1, R"({"note":"ab"})") + "," +
                     edit(b, 2, R"({"note":"abc"})") + "," + edit(b, 1, R"({"note":"x"})")) == "saved saved saved conflict");
  // One that's refused doesn't hold up the rest.
  assert(clover.save(create(c, R"("kind":"note","note":"kept")") + R"(,{"op":"dance","id":"00000000000a0003"})") ==
         "saved refused:op");
}

// Removing needs no clock, and says so without inventing a time.
void clocklessTests() {
  board::blank();
  Board clover(false);
  assert(clover.save(create(a, R"("kind":"note","note":"private")")) == "saved" && !clover.says("loggedAt"));
  assert(clover.save(only("remove", a)) == "saved");
  assert(clover.says("\"removed\":true") && !clover.says("removedAt") && !clover.says("editedAt"));
  assert(clover.get("entries") == 200 && !clover.says("private"));
  Board again;
  assert(again.care.latest(0xA0001).removed() && again.save(only("putBack", a)) == "saved");
  assert(!again.care.latest(0xA0001).removed());

  // A code that could never run out isn't made. A parent's phone sets the clock first.
  board::blank();
  Board timeless(false);
  assert(timeless.save(create("00000000000c0001", R"("kind":"person","d":{"json":"{}"})")) == "saved");
  const char* jo = R"({"name":"Jo","person":1,"may":[]})";
  assert(timeless.post("access/invite", jo) == 409 && timeless.says("\"no_time\"") && !timeless.says("\"code\":\"0"));
  assert(timeless.get("access") == 200 && !timeless.says("Jo"));
  timeless.setTime(start, TimeQuality::Phone);
  assert(timeless.post("access/invite", jo) == 200);
}

void runningTests() {
  board::blank();
  Board clover;
  const char* breast = R"("kind":"breast","running":true,"d":{"sides":[{"side":"left","at":1798000000}]})";
  assert(clover.save(create(a, breast)) == "saved" && clover.save(create(a, breast)) == "same");
  // Two phones start a feed: the second is shown the first.
  assert(clover.save(create(b, R"("kind":"bottle","running":true)"), robin) == "running" && clover.says(a));
  assert(clover.save(create(b, R"("kind":"bottle","running":true,"child":[2])"), robin) == "saved");  // A twin's
  assert(clover.save(create(c, R"("kind":"sleep","running":true)"), robin) == "saved");

  const string right = string(R"({"op":"switch","id":")") + a + R"(","side":"right","at":1798000300})";
  assert(clover.save(right) == "saved" && clover.save(right) == "same");
  assert(clover.says(R"({"side":"left","at":1798000000,"end":1798000300},{"side":"right","at":1798000300})"));
  const string stop = string(R"({"op":"stop","id":")") + a + R"(","end":1798000900})";
  assert(clover.save(string(R"({"op":"stop","id":")") + a + R"(","end":1798000200})") == "refused:end");
  assert(clover.save(stop) == "saved" && clover.save(stop) == "same");
  // The side that was open ends with the feed.
  assert(clover.says(R"({"side":"right","at":1798000300,"end":1798000900})") && clover.says("\"end\":1798000900"));
  assert(clover.save(string(R"({"op":"stop","id":")") + a + R"(","end":1798000901})") == "conflict");
  assert(clover.save(right) == "same");
  // Sides are kept by how long after the start they were. Moving only the start would move them all.
  assert(clover.save(edit(a, 3, R"({"at":1797999400})")) == "refused:at");
  assert(clover.save(edit(a, 3, R"({"at":1797999400,"d":{"sides":[{"side":"left","at":1797999400,"end":1798000300}]}})")) == "saved");
  // Running again beside another
  assert(clover.save(only("remove", c)) == "saved" && clover.get("now") == 200 && !clover.says(c));
  assert(clover.save(create("00000000000a0004", R"("kind":"sleep","running":true)")) == "saved");
  assert(clover.save(only("putBack", c)) == "running");

  // A whole sleep from a phone that was away, while another one runs. The stop isn't about nothing: its
  // entry wasn't added, and the phone must keep both.
  const char* d = "00000000000a0005";
  const string away = create(d, R"("kind":"sleep","running":true)");
  const string end = string(R"({"op":"stop","id":")") + d + R"(","end":1798000900})";
  assert(clover.save(away + "," + end) == "running skipped" && clover.save(end) == "unknown");
  // Added already: what follows is about it.
  assert(clover.save(create(d, R"("kind":"sleep","end":1798000900)")) == "saved");
  assert(clover.save(create(d, R"("kind":"sleep","end":1798000900)") + "," + only("remove", d)) == "same saved");
}

// What came last for each child, when there are more
void twinTests() {
  board::blank();
  Board clover;
  auto add = [&](const char* id, uint32_t at, const char* rest) {
    return clover.save(string(R"({"op":"create","entry":{"id":")") + id + R"(","at":)" + std::to_string(at) + "," + rest + "}}");
  };
  const char* d = "00000000000a0004";
  assert(add(a, 1798000000, R"("kind":"bottle","child":[1,2],"d":{"ml":90})") == "saved");
  assert(add(b, 1798000100, R"("kind":"diaper","d":{"what":"wet"})") == "saved");
  // Both were fed together, and the second had no diaper yet: `last` says it all.
  assert(clover.get("now") == 200 && clover.says(a) && clover.says(b) && !clover.says("\"also\""));
  assert(add(c, 1798000200, R"("kind":"bottle","child":[2],"d":{"ml":60})") == "saved");
  assert(clover.get("now") == 200);
  size_t also = clover.body.find("\"also\":[");
  assert(also != string::npos && clover.body.find(c) < also && clover.body.find(a) > also && clover.body.find(b) < also);
  // The first is fed again, and each last feed is still there, once.
  assert(add(d, 1798000300, R"("kind":"bottle","d":{"ml":70})") == "saved" && clover.get("now") == 200);
  also = clover.body.find("\"also\":[");
  assert(clover.body.find(d) < also && clover.body.find(c) > also && clover.body.find(c) != string::npos && !clover.says(a));
  // Removed, the one before it counts again.
  assert(clover.save(only("remove", c)) == "saved" && clover.get("now") == 200 && clover.says(a) && !clover.says(c));
}

void refusedTests() {
  board::blank();
  Board clover;
  const struct {
    const char* rest;
    const char* word;
  } cases[] = {
      {R"("kind":"bottle","d":{"ml":1000})", "refused:ml"},
      {R"("kind":"bottle","d":{"ml":-1})", "refused:ml"},
      {R"("kind":"bottle","d":{"mls":10})", "refused:mls"},
      {R"("kind":"bottle","d":{"contents":"tea"})", "refused:contents"},
      {R"("kind":"bottle","d":[])", "refused:d"},
      {R"("kind":"bottle","ends":5)", "refused:ends"},
      {R"("kind":"bottle","zone":7)", "refused:zone"},
      {R"("kind":"bottle","child":[9])", "refused:child"},
      {R"("kind":"bottle","child":[])", "refused:child"},
      {R"("kind":"bottle","end":1797999999)", "refused:end"},
      {R"("kind":"diaper","end":1798000100)", "refused:end"},
      {R"("kind":"diaper","running":true)", "refused:running"},
      {R"("kind":"diaper","rev":4)", "refused:rev"},
      {R"("kind":"nap")", "refused:kind"},
      {R"("kind":35)", "refused:kind"},
      {R"("kind":"note","assumed":["ml"])", "refused:assumed"},
      {R"("kind":"note","source":"dream")", "refused:source"},
      {R"("kind":"medicine","d":{"givenBy":32})", "refused:givenBy"},
      {R"("kind":"person","d":{"json":"{}","number":4})", "refused:number"},
      {R"("kind":"note","note":"\q")", "400"},
      {"\"kind\":\"note\",\"note\":\"\xFF\xFE\"", "400"},
      {"\"kind\":\"note\",\"note\":\"\xC0\xAF\"", "400"},
      {"\"kind\":\"note\",\"note\":\"\xED\xA0\x80\"", "400"},
      {R"("kind":"note","note":"café 🍀")", "saved"},
  };
  for (const auto& one : cases) {
    const string word = clover.save(create(a, one.rest));
    if (word != one.word) printf("%s: %s\n", one.rest, word.c_str());
    assert(word == one.word);
  }
  assert(clover.says("caf\xC3\xA9 \xF0\x9F\x8D\x80"));
  const string zero = string("\"kind\":\"note\",\"note\":\"a\\") + '\0' + "b\"";
  assert(clover.save(R"({"op":"create","entry":{"id":"00000000000a0002","at":1798000000,)" + zero + "}}") == "400");
  const string longest(960, 'x');
  assert(clover.save(create(b, ("\"kind\":\"note\",\"note\":\"" + longest + "\"").c_str())) == "saved");
  assert(clover.save(create(c, ("\"kind\":\"note\",\"note\":\"" + longest + "x\"").c_str())) == "refused:note");
  for (const char* id : {"0000000000000000", "00000000000A0001", "a1", "000000000000ffff", ""}) {
    assert(clover.save(create(id, R"("kind":"note")")) == "refused:id");
  }
  // Too many at once, and none
  string many = only("remove", c);
  for (int i = 0; i < Api::maxChanges; ++i) many += "," + only("remove", c);
  assert(clover.save(many) == "413" && clover.save("").empty());
  assert(clover.post("changes", "{}") == 400 && clover.post("now", "{}") == 404 && clover.get("clock") == 404);
}

// Numbers mean one person or child for ever, and only Clover gives them out.
void numberTests() {
  board::blank();
  Board clover;
  const char* person = R"("kind":"person","d":{"json":"{\"name\":\"Wren\"}"})";
  assert(clover.save(create(a, person) + "," + create(b, person)) == "saved saved");
  assert(clover.says("\"number\":1") && clover.says("\"number\":2") && clover.save(create(b, person)) == "same");
  assert(clover.save(only("remove", b)) == "saved" && clover.save(create(c, person)) == "saved" && clover.says("\"number\":3"));
  assert(clover.save(create("00000000000a0004", R"("kind":"child","d":{"json":"{}"})")) == "saved" && clover.says("\"number\":1"));
  assert(clover.save(edit(a, 1, R"({"d":{"number":9}})")) == "refused:number");
  assert(clover.save(edit(a, 1, R"({"d":{"json":"{\"name\":\"Jo\"}"}})")) == "saved" && clover.says("\"number\":1"));
  char id[17];
  for (int i = 2; i <= 9; ++i) {
    snprintf(id, sizeof id, "00000000000b%04x", i);
    assert(clover.save(create(id, R"("kind":"child","d":{"json":"{}"})")) == (i <= 8 ? "saved" : "full"));
  }
  // What the family shares has one id, so two phones can't make two of it.
  assert(clover.save(create(a, R"("kind":"units","d":{"json":"{}"})")) == "refused:id");
  assert(clover.save(create("0000000000000022", R"("kind":"units","d":{"json":"{}"})")) == "refused:id");
  assert(clover.save(create("0000000000000024", R"("kind":"units","d":{"json":"{\"volume\":\"ml\"}"})")) == "saved");
  assert(clover.save(create("0000000000000024", R"("kind":"units","d":{"json":"{\"volume\":\"oz\"}"})"), robin) == "conflict");
}

// Every field that holds a person, a phone or a child says so in the table, for a restore to renumber.
void kindTests() {
  for (const KindSpec& kind : kinds::all) {
    assert(kinds::byNumber(kind.number) == &kind && kind.number != 35 && kind.number != 0);
    for (uint8_t i = 0; i < kind.count; ++i) {
      const FieldSpec& field = kind.fields[i];
      assert(field.number >= 16 && field.number < 127 && strlen(field.name) < sizeof(FieldName));
      const size_t size = strlen(field.name);
      const bool who = size > 2 && strcmp(field.name + size - 2, "By") == 0;
      assert(who == (field.type == FieldType::Person));
      for (uint8_t j = 0; j < i; ++j) assert(kind.fields[j].number != field.number);
    }
  }
}

// Kinds and fields from newer firmware go out whole, and are never half understood and changed.
void rawTests() {
  board::blank();
  {
    Board clover;
    std::vector<uint64_t> many = {1, 1};
    for (uint64_t n = 16; n < 60; ++n) many.insert(many.end(), {n, n});
    handmade::append(clover.files, "care/00001.log", handmade::record(77, 0x20001, 0, {1, 1, 4, 20, 16, 3, 5, 7}));
    handmade::append(clover.files, "care/00001.log", handmade::record(2, 0x20002, 1, {1, 1, 16, 1000, 200, 7}));
    handmade::append(clover.files, "care/00001.log", handmade::record(2, 0x20003, 2, many));
    handmade::append(clover.files, "care/00001.log", handmade::record(2, 0x20004, 3, {1, 1, 16, 1ull << 40}));
    handmade::append(clover.files, "care/00001.log", handmade::record(2, 0x20005, 4, {1, 1, 16, 1000, 40, 7}));
    handmade::append(clover.files, "care/00001.log", handmade::record(12, 0x20006, 5, {1, 1}, flagTextDropped));
  }
  Board clover;
  assert(clover.care.entries() == 6 && clover.care.badBytes() == 0);
  assert(clover.get("changes?versions=all") == 200);
  assert(clover.says(R"("raw":{"kind":77,"flags":0,"fields":[[5,7],[16,3]]})") || clover.says(R"("raw":{"kind":77,"flags":0,"fields":[[16,3],[5,7]]})"));
  assert(clover.says("\"kind\":null") && clover.says("\"loggedAt\":1798000010") && clover.says("[40,7]") && clover.says("[59,59]"));
  assert(clover.says("\"textDropped\":true") && !clover.says(R"("raw":{"kind":12)"));
  for (const char* id : {"0000000000020001", "0000000000020002", "0000000000020003", "0000000000020004"}) {
    assert(clover.save(edit(id, 1, R"({"note":"hi"})")) == "refused:kind");
    assert(clover.save(only("remove", id)) == "refused:kind");
  }
  // A field that's only unknown is carried along.
  assert(clover.save(edit("0000000000020005", 1, R"({"note":"hi"})")) == "saved" && clover.says("[40,7]"));

  // What a backup needs, by name
  assert(clover.save(create(a, R"("kind":"bottle","loggedAt":1797990000,"source":"nfc","assumed":["at","ml"],"d":{"ml":60.5})")) == "saved");
  for (const char* part : {"\"loggedAt\":1797990000", "\"source\":\"nfc\"", R"("assumed":["at","ml"])", "\"ml\":60.5",
                           "\"timeQuality\":\"clock\"", "\"by\":1", "\"phone\":1"}) {
    assert(clover.says(part));
  }
  assert(clover.save(edit(a, 1, R"({"at":1797999000})")) == "saved" && clover.says("\"loggedAt\":1797990000"));
}

// The store task's daily work, all of it
void tend(Board& clover) {
  const uint32_t from = clover.now;
  while (clover.now - from < 120000) clover.now += clover.task.turn(clover.now);
}

string idOf(uint32_t number) {
  char id[17];
  snprintf(id, sizeof id, "00000000%08x", 0x30000 + number);
  return id;
}

void pagingTests() {
  board::blank();
  Board clover;
  const string text(8000, 'x');
  for (uint32_t i = 0; i < 30; ++i) {
    assert(clover.save(create(idOf(i).c_str(), ("\"kind\":\"letter\",\"d\":{\"text\":\"" + text + "\"}").c_str())) == "saved");
  }
  // Pages end by size as well as by count, and together hold each entry once.
  uint32_t since = 0, seen = 0, pages = 0;
  for (bool more = true; more; ++pages) {
    assert(clover.get(("changes?since=" + std::to_string(since)).c_str()) == 200);
    assert(clover.body.size() < Api::pageBytes + 9000);
    const Json page = Json::parse(clover.body.data(), clover.body.size());
    for (Json one = page["entries"].first(); one.present(); one = one.next()) ++seen;
    int64_t next;
    assert(page["next"].number(next) && next > since);
    since = uint32_t(next);
    more = page["more"].isTrue();
  }
  assert(seen == 30 && pages == 4 && since == clover.care.seq());
  // A phone that's ahead, after a restore or a new board, is told where the end is.
  assert(clover.get("changes?since=5000") == 200 && clover.says("\"next\":30") && clover.says("\"more\":false"));

  string query = "entries?limit=7";
  seen = pages = 0;
  while (true) {
    assert(clover.get(query.c_str()) == 200 && ++pages < 20);
    const Json page = Json::parse(clover.body.data(), clover.body.size());
    for (Json one = page["entries"].first(); one.present(); one = one.next()) {
      uint64_t id;
      assert(readId(one["id"], id) && id == 0x30000u + 29 - seen++);  // Newest first, each once
    }
    char cursor[40];
    if (!page["next"].text(cursor, sizeof cursor)) break;
    query = string("entries?limit=7&before=") + cursor;
  }
  assert(seen == 30 && pages == 5);
  assert(clover.save(create(a, R"("kind":"note","note":"Tired, but SMILING")")) == "saved");
  assert(clover.get("entries?text=smiling") == 200 && clover.says(a) && !clover.says("letter"));
  assert(clover.get("entries?kind=note&from=1797999999&to=1798000000") == 200 && clover.says(a));
  assert(clover.get("entries?kind=note&to=1797999999") == 200 && !clover.says(a));
  assert(clover.save(create(b, R"("kind":"note","note":"Hers","child":[2])")) == "saved");
  assert(clover.get("entries?kind=note&child=2") == 200 && clover.says(b) && !clover.says(a));
  assert(clover.get("entries?kind=note&child=1") == 200 && clover.says(a) && !clover.says(b));
  assert(clover.get("entries?child=9") == 400 && clover.get("entries?child=0") == 400);
  assert(clover.get("entries?kind=nothing") == 400 && clover.get("entries?before=x") == 400);

  // The summary stays small, whatever is running or was last.
  const string note(960, 'n');
  for (int i = 0; i < 4; ++i) {
    const char* kind[] = {"bottle", "diaper", "sleep", "pump"};
    const string rest = string("\"kind\":\"") + kind[i] + (i == 1 ? "\"" : "\",\"running\":true") + ",\"note\":\"" + note + "\"";
    assert(clover.save(create(idOf(100 + i).c_str(), rest.c_str())) == "saved");
  }
  assert(clover.get("now") == 200 && clover.body.size() < 3000 && clover.says("\"short\":true"));

  // Every version of a long letter, a page at a time
  const string letter = idOf(0);
  for (int rev = 1; rev <= 40; ++rev) {
    assert(clover.save(edit(letter.c_str(), rev, ("{\"at\":" + std::to_string(1797990000 + rev) + "}").c_str())) == "saved");
  }
  since = seen = pages = 0;
  for (bool more = true; more; ++pages) {
    assert(clover.get(("entries/" + letter + "/history?since=" + std::to_string(since)).c_str()) == 200);
    const Json page = Json::parse(clover.body.data(), clover.body.size());
    for (Json one = page["versions"].first(); one.present(); one = one.next()) {
      int64_t rev;
      assert(one["rev"].number(rev) && rev == ++seen);
    }
    int64_t next;
    assert(page["next"].number(next) && next > since);
    since = uint32_t(next);
    more = page["more"].isTrue();
  }
  assert(seen == 41 && pages > 1);

  // Fifty changes to it don't answer with fifty letters.
  string many = only("putBack", letter.c_str());
  for (int i = 1; i < Api::maxChanges; ++i) many += "," + only("putBack", letter.c_str());
  assert(clover.save(many).size() == 50 * 5 - 1 && clover.body.size() < Api::pageBytes + 40000);
}

// A phone whose clock was years ahead logged one entry. It mustn't stay "the last one" for years.
void aheadTests() {
  board::blank();
  Board clover;
  assert(clover.save(R"({"op":"create","entry":{"id":"00000000000a0001","at":1900000000,"kind":"diaper"}})") == "saved");
  assert(clover.get("now") == 200 && !clover.says(a));
  assert(clover.save(create(b, R"("kind":"diaper")")) == "saved" && clover.get("now") == 200 && clover.says(b) && !clover.says(a));
  assert(clover.get("entries") == 200 && clover.says(a));  // It's still there to be corrected.
  // A few minutes ahead is only two clocks that disagree, and an hour passes.
  assert(clover.save(R"({"op":"create","entry":{"id":"00000000000a0003","at":1798000300,"kind":"diaper"}})") == "saved");
  assert(clover.get("now") == 200 && clover.says(c));
  assert(clover.save(R"({"op":"create","entry":{"id":"00000000000a0004","at":1798007200,"kind":"diaper"}})") == "saved");
  assert(clover.get("now") == 200 && clover.says(c));
  clover.now += 7200 * 1000;
  assert(clover.get("now") == 200 && clover.says("00000000000a0004"));
}

// Out of flash, and out of files, which is the same to a phone. This text packs to almost nothing, so files run out first.
void fullTests() {
  for (const bool packs : {false, true}) {
    board::blank(packs ? 464 : 100);
    Board clover;
    for (int i = 0; i < 100; ++i) assert(clover.save(create(idOf(1000 + i).c_str(), R"("kind":"note","note":"hello")")) == "saved");
    const string letter = "\"kind\":\"letter\",\"d\":{\"text\":\"" + string(8000, 'x') + "\"}";
    int64_t used = 0, total = 0;
    uint32_t count = 0;
    bool warned = false;
    string word;
    while ((word = clover.save(create(idOf(count).c_str(), letter.c_str()))) == "saved") {
      ++count;
      while (packs && count % 8 == 0 && clover.care.tendSome(0, true) != CareLog::Tended::Done) {
      }
      assert(clover.get("now") == 200);
      const Json storage = Json::parse(clover.body.data(), clover.body.size())["storage"];
      assert(storage["used"].number(used) && storage["total"].number(total) && used <= total);
      warned |= used > total * 8 / 10;
    }
    assert(word == "full" && count > (packs ? 400 : 10) && warned && used > total * 9 / 10);
    assert(!packs || clover.files.usedBytes() < clover.files.totalBytes() / 4);
    assert(clover.save(create(a, letter.c_str())) == "full");
    // There's room kept back for changes, and more for removing.
    for (int i = 0; i < 100; ++i) assert(clover.save(only("remove", idOf(1000 + i).c_str())) == "saved");
    for (uint32_t i = 0; i < 3; ++i) assert(clover.save(only("remove", idOf(i).c_str())) == "saved");
  }
}

// A lost sticker, or an automation gone wrong, writes as much as it can.
void floodTests() {
  board::blank();
  Home clover;
  auto key = [&](const char* may) {
    assert(clover.post("access/key", string(R"({"name":"Sticker","may":)") + may + "}") == 200);
    return clover.known(clover.member("key").c_str());
  };
  const Who lost = key(R"(["note","bath"])"), other = key(R"(["diaper"])");
  const string note = "\"kind\":\"note\",\"note\":\"" + string(900, 'x') + "\"";
  const auto floods = [&](uint32_t from) {
    uint32_t count = 0;
    string word;
    while ((word = clover.save(create(idOf(from + count).c_str(), note.c_str()), lost)) == "saved") ++count;
    assert(word == "429" && clover.retryAfter == 60 && clover.says("daily limit"));
    return count;
  };
  const uint32_t first = floods(0);
  assert(first > 60 && first < 75);
  assert(clover.post("log", R"({"what":"note","text":"More"})", lost) == 429 && clover.says("daily limit"));
  // Everybody else goes on.
  assert(clover.save(create(a, R"("kind":"diaper")"), other) == "saved" && clover.save(create(b, note.c_str())) == "saved");
  clover.now += 86400000;
  const uint32_t next = floods(first);
  assert(next > 14 && next < 20);

  // Nor can it keep a feed from starting.
  clover.now += 2 * 86400000;
  string word;
  uint32_t baths = 0;
  while ((word = clover.save(create(idOf(1000 + baths).c_str(), R"("kind":"bath","running":true)"), lost)) == "saved") ++baths;
  assert(word == "full" && baths == 32);
  const string bath = idOf(2000), run = edit(bath.c_str(), 1, R"({"running":true})");
  assert(clover.save(create(bath.c_str(), R"("kind":"bath","end":1798000060)"), lost) == "saved" && clover.save(run, lost) == "full");
  assert(clover.save(create(c, R"("kind":"breast","running":true,"d":{"sides":[{"side":"left","at":1798000000}]})")) == "saved");
}

void damagedTests() {
  // Storage that can't be read must not look like a new Clover, to a phone or to a stranger.
  board::blank();
  for (size_t i = 0; i < board::chip.bytes.size(); ++i) board::chip.bytes[i] = uint8_t(i * 7);
  Board clover;
  assert(clover.get("hello", Who()) == 503 && clover.says("\"damaged\"") && !clover.retryAfter && !clover.says("storeId"));
  assert(clover.get("now") == 503 && clover.get("changes") == 503 && clover.save(only("remove", a)) == "503");
  assert(clover.post("join", "{}", Who()) == 503);
  assert(clover.get("health") == 200 && clover.says("\"state\":\"damaged\""));  // A parent can still ask why.

  // Newer firmware's log: shown, never written.
  board::blank();
  {
    Board first;
    handmade::append(first.files, "care/00009.log", handmade::record(0, first.care.storeId(), 0, {16, 9, 17, 1}));
    handmade::append(first.files, "care/00009.log", handmade::record(12, 0x40001, 0, {1, 1}));
  }
  Board newer;
  assert(newer.get("hello") == 200 && newer.says("\"state\":\"damaged\"") && newer.says("\"claimed\":true"));
  assert(newer.get("changes") == 200 && newer.says("0000000000040001"));
  assert(newer.save(create(a, R"("kind":"note")")) == "503" && newer.get("health") == 200 && newer.says("\"readOnly\":\"newer\""));

  // Flash that won't take it: the phone is told, and nothing shows it as saved.
  board::blank();
  Board failing;
  board::chip.failFrom = 0;
  board::chip.failCount = 1000000;
  assert(failing.save(create(a, R"("kind":"note")")) == "507");
  board::power();
  assert(failing.get("changes") == 200 && !failing.says(a) && failing.save(create(a, R"("kind":"note")")) == "saved");
}

// A backup as the app makes it: every version, oldest first, each as Clover sent it.
std::vector<string> backupOf(Board& clover) {
  std::vector<string> lines;
  uint32_t since = 0;
  for (bool more = true; more;) {
    assert(clover.get(("changes?versions=all&since=" + std::to_string(since)).c_str()) == 200);
    size_t p = clover.body.find("\"entries\":[") + 11;
    while (clover.body[p] == '{' || clover.body[p] == ',') {
      const size_t from = clover.body.find('{', p);
      int depth = 0;
      bool text = false;
      for (p = from;; ++p) {
        const char now = clover.body[p];
        if (text && now == '\\') ++p;
        else if (now == '"') text = !text;
        else if (!text && now == '{') ++depth;
        else if (!text && now == '}' && --depth == 0) break;
      }
      lines.push_back(clover.body.substr(from, ++p - from));
      assert(Json::parse(lines.back().data(), lines.back().size()).isObject());
    }
    const Json page = Json::parse(clover.body.data(), clover.body.size());
    int64_t next;
    assert(page["next"].number(next));
    since = uint32_t(next);
    more = page["more"].isTrue();
  }
  return lines;
}

// Without `seq`, the one thing a restore changes
std::vector<string> apartFromSeq(std::vector<string> lines) {
  for (string& line : lines) {
    const size_t from = line.find(",\"seq\":");
    assert(from != string::npos);
    line.erase(from, line.find_first_of(",}", from + 7) - from);
  }
  return lines;
}

// The words that part of a backup was answered with
string restore(Board& clover, const std::vector<string>& lines, size_t from = 0, size_t count = 50) {
  string list;
  for (size_t i = from; i < lines.size() && i < from + count; ++i) list += (list.empty() ? "" : ",") + lines[i];
  const int status = clover.post("restore", "{\"entries\":[" + list + "]}");
  return status == 200 ? clover.words() : std::to_string(status);
}
string restore(Board& clover, const string& line) { return restore(clover, std::vector<string> {line}); }

// Only these words, and at least one
bool all(const string& words, const char* word) {
  const string one = word;
  size_t p = 0;
  while (words.compare(p, one.size(), one) == 0) {
    p += one.size();
    if (p == words.size()) return true;
    if (words[p++] != ' ') return false;
  }
  return false;
}

string kept(const char* id, int rev, const char* rest) {
  return string(R"({"id":")") + id + R"(","at":1798000000,"zone":60,"by":1,"phone":1,"rev":)" + std::to_string(rev) + "," + rest + "}";
}

// A few entries of every kind, holding any of the values that each of its fields can. Then what only
// newer firmware would write.
void fill(Board& clover) {
  uint32_t seed = 7;
  auto any = [&](uint32_t below) {
    seed = seed * 1664525 + 1013904223;
    return uint32_t((uint64_t(seed) * below) >> 32);
  };
  auto text = [&](Draft& draft, uint8_t field) {
    const string pieces[] = {"", "a", "\"", "\\", "\n", "\x01", "é", "😀", "\x7f", "/"};
    string all;
    for (uint32_t i = any(12); i; --i) all += pieces[any(10)];
    assert(draft.set(field, all.data(), all.size()));
  };
  Draft draft;
  uint32_t number = 0;
  for (const KindSpec& kind : kinds::all) {
    const bool single = kind.shape == Shape::Single, numbered = kind.shape == Shape::Numbered;
    for (uint32_t n = 1; n <= (single ? 1 : 6); ++n) {
      const uint64_t id = single ? kind.number : 0x50000 + ++number;
      const uint32_t logged = any(2) ? start : any(UINT32_MAX);  // As in every version of a real entry
      bool dropped = false;
      for (uint32_t rev = 1; rev <= 1 + any(3); ++rev) {
        draft.clear();
        draft.kind = kind.number;
        draft.id = id;
        draft.at = any(2) ? start : any(UINT32_MAX);
        draft.zone = int8_t(any(256));
        draft.by = uint8_t(any(maxPeople + 1));
        draft.phone = any(2) ? any(5) : any(UINT32_MAX);
        draft.flags = any(4) ? 0 : flagRemoved;
        dropped |= any(8) == 0;  // For good
        if (dropped) draft.flags |= flagTextDropped;
        draft.set(fieldRev, rev);
        if (any(2)) draft.set(fieldLength, 1 + any(90000));
        if (any(2)) draft.set(fieldChildren, 1 + any(255));
        const int32_t offset = int32_t(logged - draft.at);
        draft.set(fieldLoggedOffset, offset < 0 ? ~(uint32_t(offset) << 1) : uint32_t(offset) << 1);
        for (uint8_t field : {fieldEditedAt, fieldEditedPhone, fieldRemovedAt}) {
          if (any(2)) draft.set(field, 1 + any(UINT32_MAX - 1));
        }
        if (any(2)) draft.set(fieldEditedBy, 1 + any(maxPeople));
        if (any(2)) draft.set(fieldTimeQuality, any(5));
        if (any(2)) draft.set(fieldSource, any(5));
        if (any(2)) text(draft, fieldNote);
        for (uint8_t i = 0; i < kind.count; ++i) {
          const FieldSpec& field = kind.fields[i];
          if (numbered && field.number == kinds::fieldNumber) {
            draft.set(field.number, n);
          } else if (any(3)) {
            switch (field.type) {
              case FieldType::Text: text(draft, field.number); break;
              case FieldType::Number: draft.set(field.number, any(2) ? any(1000) : any(UINT32_MAX)); break;
              case FieldType::Choice: draft.set(field.number, any(2)); break;
              case FieldType::Flag: draft.set(field.number, any(2)); break;
              case FieldType::Person: draft.set(field.number, 1 + any(maxPeople)); break;
              default: break;
            }
          }
        }
        const uint8_t bytes[] = {uint8_t(any(256)), uint8_t(any(256)), uint8_t(any(256)), 0xFF};
        if (any(3) == 0) draft.set(uint8_t(100 + any(28)), any(UINT32_MAX));
        if (any(3) == 0) draft.set(90, bytes, any(5));
        assert(clover.care.stage(draft, start, CareLog::Use::New));
      }
    }
  }
  for (uint8_t kind : {77, 255}) {  // Not known here, and one of them the only one of its kind
    draft.clear();
    draft.kind = kind;
    draft.id = kind == 77 ? 77 : 0x60000;
    draft.at = start;
    draft.flags = 0xF0;
    for (uint32_t rev : {1, 2}) {
      draft.set(fieldRev, rev);
      draft.set(16, UINT32_MAX);
      draft.set(17, "\xff\x00\xfe", 3);
      assert(clover.care.stage(draft, start, CareLog::Use::New));
    }
  }
  assert(clover.care.commit() == CareLog::Saved::Yes);

  // And a family's day, as phones send it
  const string right = string(R"({"op":"switch","id":")") + a + R"(","side":"right","at":1798000300})";
  const string stop = string(R"({"op":"stop","id":")") + a + R"(","end":1798000900})";
  assert(clover.save(create(a, R"("kind":"breast","running":true,"zone":-210,"assumed":["at"],"d":{"sides":[{"side":"left","at":1798000000}]})") +
                     "," + right + "," + stop + "," + only("remove", a) + "," + only("putBack", a)) == "saved saved saved saved saved");
  assert(clover.save(create(b, R"("kind":"bottle","child":[1,2],"source":"nfc","d":{"ml":60.5})")) == "saved");
  assert(clover.save(edit(b, 1, R"({"at":1797999000,"note":"Half of it","d":{"contents":"milk"}})"), robin) == "saved");
  assert(clover.save(create(c, R"("kind":"sleep","running":true)"), robin) == "saved");
}

void restoreTests() {
  std::vector<string> backup;
  board::blank();
  {
    Board clover;
    fill(clover);
    backup = backupOf(clover);
    assert(backup.size() > 200 && all(restore(clover, backup), "same"));  // Nothing to do where it came from
    assert(clover.care.seq() == backup.size());
  }
  const std::vector<string> wanted = apartFromSeq(backup);
  constexpr size_t batch = 23;
  const size_t batches = (backup.size() + batch - 1) / batch;
  // Stopped after each number of batches, with the power off in between, and then done again from the start
  for (size_t stopped = 0; stopped <= batches; ++stopped) {
    board::blank();
    {
      Board clover;
      for (size_t i = 0; i < stopped; ++i) assert(all(restore(clover, backup, i * batch, batch), "saved"));
    }
    Board clover;
    for (size_t i = 0; i < batches; ++i) assert(all(restore(clover, backup, i * batch, batch), i < stopped ? "same" : "saved"));
    assert(apartFromSeq(backupOf(clover)) == wanted);
    assert(clover.care.seq() == backup.size() && clover.care.badBytes() == 0);
  }
  // Stopped inside a batch, at any of its flash operations
  for (long cut = 0; cut < 12; ++cut) {
    board::blank();
    {
      Board clover;
      board::chip.failFrom = board::chip.operations + cut;
      board::chip.failCount = 1000000;
      const string words = restore(clover, backup);
      assert(words == "507" || all(words, "saved"));
      board::power();
    }
    Board clover;
    for (size_t i = 0; i < backup.size(); i += 50) {
      const string words = restore(clover, backup, i);
      assert(words.find("kept") == string::npos && words.find("refused") == string::npos);
    }
    assert(apartFromSeq(backupOf(clover)) == wanted);
  }

  // Life goes on from what was restored.
  board::blank();
  Board clover;
  for (size_t i = 0; i < backup.size(); i += 50) assert(all(restore(clover, backup, i), "saved"));
  assert(clover.get("now") == 200 && clover.says(c));
  assert(clover.save(string(R"({"op":"stop","id":")") + c + R"(","end":1798000900})") == "saved");
  assert(clover.save(create("00000000000a0009", R"("kind":"person","d":{"json":"{}"})")) == "saved" && clover.says("\"number\":7"));
  // That entry has moved on since, and still has all the backup knows.
  assert(restore(clover, backup.back()) == "same");

  // Whatever has happened to a backup, what gets in is sound: it can be sent, and sent back.
  board::blank();
  {
    Board broken;
    const char swaps[] = "0179-\"\\[]{},:.=ntux \xff";
    uint32_t seed = 11, taken = 0;
    for (uint32_t i = 0; i < 6000; ++i) {
      seed = seed * 1664525 + 1013904223;
      string line = backup[(seed >> 8) % backup.size()];
      line[(seed >> 4) % line.size()] = swaps[i % (sizeof swaps - 1)];
      taken += restore(broken, line) == "saved";
    }
    assert(taken > 100);
  }
  Board mended;
  assert(mended.care.badBytes() == 0);
  const std::vector<string> held = backupOf(mended);
  for (size_t i = 0; i < held.size(); i += 50) assert(all(restore(mended, held, i), "same"));
}

// Removed for more than 30 days: the text is gone from Clover, and nothing a phone or a backup sends
// brings it back.
void droppedTests() {
  const char* note = R"("kind":"note","note":"The owl lost a mitten")";
  std::vector<string> before, after;
  board::blank();
  {
    Board clover;
    assert(clover.save(create(a, note)) == "saved" && clover.save(create(b, R"("kind":"note","note":"stays")")) == "saved");
    assert(clover.save(edit(a, 1, R"({"note":"The owl lost both"})")) == "saved" && clover.save(only("remove", a)) == "saved");
    before = backupOf(clover);
    const uint32_t seq = clover.care.seq();
    tend(clover);  // Too early
    assert(clover.care.seq() == seq && clover.get(("entries/" + string(a) + "/history").c_str()) == 200 && clover.says("mitten"));
    clover.setTime(start + 31 * 86400, TimeQuality::Clock);
    clover.now += StoreTask::tendEveryMs;
    clover.setTime(start + 31 * 86400, TimeQuality::Clock);
    tend(clover);

    // A phone that was up to date hears of it, and only of it.
    assert(clover.get(("changes?since=" + std::to_string(seq)).c_str()) == 200 && !clover.says(b));
    assert(clover.says(a) && clover.says("\"rev\":4") && clover.says("\"removed\":true") && clover.says("\"textDropped\":true"));
    assert(clover.get("changes?versions=all") == 200 && !clover.says("owl") && clover.says("stays"));
    assert(clover.get(("entries/" + string(a) + "/history").c_str()) == 200 && !clover.says("owl"));

    assert(clover.save(only("putBack", a)) == "refused:textDropped" && clover.save(only("remove", a)) == "same");
    assert(clover.save(edit(a, 1, R"({"note":"The owl"})")) == "conflict" && !clover.says("owl"));
    assert(clover.save(create(a, note)) == "same" && clover.save(create(a, note), robin) == "conflict");
    assert(clover.save(create(a, R"("kind":"bottle")")) == "conflict");
    assert(restore(clover, before) == "kept same kept kept");
    // Neither does a backup in which it was put back later, however it's sent.
    string later = before[3];
    for (const char* more : {"\"rev\":5", "\"rev\":6"}) {
      string line = later;
      line.replace(line.find("\"rev\":3"), 7, more);
      assert(restore(clover, line) == "kept");
    }
    assert(clover.care.seq() == seq + 1);
    after = backupOf(clover);
    assert(all(restore(clover, after), "same"));
  }
  // The backup made after it goes into a new Clover as it is.
  board::blank();
  {
    Board clover;
    assert(all(restore(clover, after), "saved") && apartFromSeq(backupOf(clover)) == apartFromSeq(after));
    assert(clover.save(only("putBack", a)) == "refused:textDropped");
  }
  // An older one brings the text along, and it goes again within the day.
  board::blank();
  Board clover;
  assert(all(restore(clover, before), "saved") && clover.get("changes?versions=all") == 200 && clover.says("mitten"));
  clover.setTime(start + 31 * 86400, TimeQuality::Clock);
  tend(clover);
  assert(clover.get("changes?versions=all") == 200 && !clover.says("owl"));
  assert(apartFromSeq(backupOf(clover)).size() == after.size());

  // Removed by a phone's time, which may be wrong: no date until there's a better one.
  board::blank();
  Board timeless(false);
  timeless.setTime(start - 400 * 86400, TimeQuality::Phone);
  assert(timeless.save(create(a, note)) == "saved" && timeless.save(only("remove", a)) == "saved" && !timeless.says("removedAt"));
  tend(timeless);
  assert(timeless.care.seq() == 2);
  timeless.setTime(start, TimeQuality::Synced);
  tend(timeless);
  assert(timeless.get("changes") == 200 && timeless.says("\"removedAt\":1798000"));
  assert(timeless.save(only("putBack", a)) == "saved" && timeless.says("mitten"));

  // After a restart, the time may come in the middle of the work that began without it. The text still
  // goes now, and not a day later.
  board::blank();
  {
    Board first;
    assert(first.save(create(a, note)) == "saved" && first.save(only("remove", a)) == "saved");
  }
  const std::vector<uint8_t> bytes = board::chip.bytes;
  const std::map<string, string> nvs = board::nvs;
  bool idle = false;  // The work was over before the time came.
  for (uint32_t turns = 0; !idle; ++turns) {
    board::chip.bytes = bytes;
    board::nvs = nvs;
    Board next(false);
    for (uint32_t i = 0; i < turns; ++i) {
      const uint32_t rest = next.task.turn(next.now);
      idle = rest == StoreTask::idleMs;
      next.now += rest;
    }
    next.setTime(start + 31 * 86400, TimeQuality::Synced);
    tend(next);
    assert(next.get("changes?versions=all") == 200 && next.says(a) && !next.says("owl"));
  }
}

// Starting over. Text that mustn't be found on the chip afterwards:
constexpr const char* secretNote = "The heron has a blue scarf";

// Turns of the store task until Clover has started over, or its power is gone. False if it's still at it.
bool finish(Board& clover, uint32_t turns = 200000) {
  while (clover.care.state() == CareLog::State::Erasing && !board::chip.dead) {
    if (!turns--) return false;
    clover.now += clover.task.turn(clover.now);
  }
  return true;
}

bool onChip(const std::vector<uint8_t>& bytes, const char* text) {
  return std::search(bytes.begin(), bytes.end(), text, text + strlen(text)) != bytes.end();
}

int startOver(Board& clover, const Who& who) {
  assert(clover.post("erase", "{}", who) == 200 && clover.member("token").size() == 32 && clover.says("\"seconds\":60"));
  return clover.post("erase", "{\"token\":\"" + clover.member("token") + "\"}", who);
}

// A family's Clover as flash holds it: five phones given out and one of them gone, room history, a changed
// setting and a full log. Robin's phone is the one that will ask.
struct Family {
  std::vector<uint8_t> bytes, crash;
  std::map<string, string> nvs;
  Access::Token wrens = "", robins = "", jos = "", button = "";
  uint64_t storeId = 0;
  uint32_t seq = 0;

  explicit Family(uint32_t blocks, bool full = true) {
    board::blank(blocks);
    board::crash.assign(4 * 4096, 0xFF);
    memcpy(board::crash.data() + 4096, secretNote, strlen(secretNote));
    Home clover;
    memcpy(wrens, clover.wrens, sizeof wrens);
    Who who;
    assert(clover.access.add(grantOf(Role::Parent, 2), start, robins, who) == Outcome::Done && who.phone == 2);
    assert(clover.access.add(grantOf(Role::Helper, 2, 1), start, jos, who) == Outcome::Done && who.phone == 3);
    assert(clover.access.add(grantOf(Role::Key, 1, 1), start, button, who) == Outcome::Done && who.phone == 4);
    Access::Token gone;
    assert(clover.access.add(grantOf(Role::Helper, 2, 1), start, gone, who) == Outcome::Done && who.phone == 5);
    assert(clover.access.remove(5) == Outcome::Done);
    assert(clover.known(robins).parent() && clover.known(wrens).parent());
    assert(clover.post("settings", "{\"nightLimitPercent\":3}") == 200);
    assert(clover.save(create(a, (string("\"kind\":\"note\",\"note\":\"") + secretNote + "\"").c_str())) == "saved");
    const string letter = "\"kind\":\"letter\",\"d\":{\"text\":\"" + string(8000, 'x') + "\"}";
    string word = "saved";
    for (uint32_t i = 0; word == "saved" && (full || i < 3); ++i) word = clover.save(create(idOf(i).c_str(), letter.c_str()));
    assert(word == (full ? "full" : "saved"));
    // Room history, in files and still in memory
    clover.state.update([&](Readings& r) { r.co2 = {650, Quality::Good, clover.now}; });
    for (int i = 0; i < 40; ++i, clover.now += 60000) {
      clover.setTime(start + clover.now / 1000, TimeQuality::Clock);
      clover.state.update([&](Readings& r) { r.co2 = {650, Quality::Good, clover.now}; });
      clover.task.turn(clover.now);
    }
    clover.task.saveAll();
    clover.task.turn(clover.now);
    assert(clover.task.saved());
    storeId = clover.care.storeId();
    seq = clover.care.seq();
    bytes = board::chip.bytes;
    crash = board::crash;
    nvs = board::nvs;
    assert(onChip(bytes, secretNote) && onChip(crash, secretNote));
  }

  void restore() const {
    board::power();
    board::chip.bytes = bytes;
    board::crash = crash;
    board::nvs = nvs;
    board::nvsOnChip = true;
  }

  // Whatever has happened, no stranger can claim it, and Robin's phone is still in.
  void isSafe(Board& clover) const {
    Access::Code code;
    assert(!clover.access.setupCode(clover.api.hasEntries(), code));
    assert(clover.access.state(clover.api.hasEntries()) == Access::State::Claimed);
    assert(clover.known(robins).parent() && clover.known(robins).phone == 2);
  }

  bool untouched(Board& clover) const {
    return clover.care.storeId() == storeId && clover.care.seq() == seq && clover.known(wrens).parent() &&
           clover.known(jos).role == Role::Helper && clover.known(button).role == Role::Key &&
           clover.get(("entries/" + string(a) + "/history").c_str(), clover.known(robins)) == 200 && clover.says(secretNote);
  }

  void isOver(Board& clover) const {
    isSafe(clover);
    const Who asker = clover.known(robins);
    assert(asker.person == 1);
    for (const char* token : {wrens, jos, button}) assert(clover.known(token).role == Role::None);
    assert(clover.care.state() == CareLog::State::Ready && clover.care.readOnly() == CareLog::ReadOnly::No);
    assert(clover.care.storeId() != storeId && clover.care.storeId() && clover.care.entries() == 0);
    assert(clover.care.missing() == 0 && clover.care.badBytes() == 0 && clover.care.lostFiles() == 0);
    char was[40];
    snprintf(was, sizeof was, "\"previousStoreId\":\"%08lx%08lx\"", (unsigned long)(storeId >> 32),
             (unsigned long)(storeId & UINT32_MAX));
    assert(clover.get("hello", asker) == 200 && clover.says(was) && clover.says("\"storeOrigin\":\"erased\""));
    assert(clover.says("\"state\":\"ready\"") && clover.says("\"claimed\":true"));
    assert(clover.get("room/history?from=0", asker) == 200 && !clover.says("650"));
    assert(clover.get("settings", asker) == 200 && clover.says("\"nightLimitPercent\":3"));
    // Gone from the chip, not only from the lists
    assert(!onChip(board::chip.bytes, secretNote) && !onChip(board::crash, secretNote) && !onChip(board::chip.bytes, "xxxxxxxx"));
    for (const auto& stored : board::nvs) assert(stored.second.find("Wren") == string::npos);
    assert(!board::nvs.count("settings:access/p1") && !board::nvs.count("settings:access/p3"));
  }

  // Life goes on, and no phone gets a number that was someone's.
  void goesOn(Board& clover) const {
    const Who asker = clover.known(robins);
    assert(clover.save(create(b, R"("kind":"note","note":"First again")"), asker) == "saved");
    assert(clover.get("changes", asker) == 200 && clover.says("First again") && !clover.says(a));
    Access::Token token;
    Who who;
    assert(clover.access.add(grantOf(Role::Helper, 1, 1), start, token, who) == Outcome::Done && who.phone == 6);
  }
};

void startOverTests() {
  const Family family(100);
  family.restore();
  uint64_t second;
  {
    Board clover;
    const Who asker = clover.known(family.robins);
    // Only parents, and only with the token of a first call that isn't over
    assert(clover.post("erase", "{}", Who()) == 401 && clover.post("erase", "{}", clover.known(family.jos)) == 403);
    assert(clover.post("erase", "{}", clover.known(family.button)) == 403 && clover.says("\"not_allowed\""));
    assert(clover.get("erase", asker) == 404);
    const auto with = [](const string& token) { return "{\"token\":\"" + token + "\"}"; };
    const auto refused = [&](const string& body, const Who& who) {
      return clover.post("erase", body, who) == 403 && clover.says("\"wrong_token\"") && clover.care.seq() == family.seq;
    };
    assert(refused(with(string(32, '0')), asker) && refused(with(""), asker) && refused(R"({"token":7})", asker));
    assert(clover.post("erase", "{}", asker) == 200);
    string token = clover.member("token");
    string wrong = token;
    wrong[31] = wrong[31] == '0' ? '1' : '0';
    assert(refused(with(wrong), asker) && refused(with(token.substr(0, 31)), asker) && refused(with(token + "0"), asker));
    assert(refused(with(token), clover.known(family.wrens)));  // Another parent's phone
    clover.now += Api::eraseMs;
    assert(refused(with(token), asker));
    // A new first call ends the last one's token.
    assert(clover.post("erase", "{}", asker) == 200);
    token = clover.member("token");
    assert(clover.post("erase", "{}", asker) == 200 && token != clover.member("token") && refused(with(token), asker));
    token = clover.member("token");
    assert(token.empty() && family.untouched(clover));

    assert(clover.post("erase", "{}", asker) == 200);
    token = clover.member("token");
    clover.now += Api::eraseMs - 1;
    // Flash won't take it: nothing has changed, and the same token still works.
    board::chip.failFrom = board::chip.operations;
    board::chip.failCount = 1;
    assert(clover.post("erase", with(token), asker) == 507 && family.untouched(clover));
    assert(clover.post("erase", with(token), asker) == 200 && clover.body == "{\"state\":\"erasing\"}");

    // Everyone else is out at once, and nothing is taken that would then be lost.
    const Who now = clover.known(family.robins);
    assert(now.person == 1 && now.phone == 2 && !clover.access.stillIn(1, 0) && !clover.access.stillIn(3, 0));
    family.isSafe(clover);
    for (int turns = 0; clover.care.state() == CareLog::State::Erasing; ++turns) {
      assert(turns < 100000 && clover.save(create(b, R"("kind":"note")"), now) == "503" && clover.says("\"erasing\"") && clover.retryAfter == 5);
      for (const char* path : {"now", "changes", "entries", "room/history", "doses"}) assert(clover.get(path, now) == 503);
      assert(clover.post("join", "{}", Who()) == 503 && clover.post("erase", with(token), now) == 503);
      assert(clover.get("hello", now) == 200 && clover.says("\"state\":\"erasing\"") && clover.says("\"storeId\":null"));
      assert(clover.says("\"claimed\":true") && clover.get("health", now) == 200 && clover.says("\"state\":\"erasing\""));
      assert(clover.get("settings", now) == 200 && clover.get("lights", now) == 200);
      clover.now += clover.task.turn(clover.now);
    }
    family.isOver(clover);
    assert(clover.post("erase", with(token), now) == 403 && clover.says("\"wrong_token\""));  // It works once.
    second = clover.care.storeId();
    // Room history that was in memory doesn't come back with a restart.
    clover.task.saveAll();
    clover.task.turn(clover.now);
    family.isOver(clover);
    family.goesOn(clover);
  }
  {
    Board clover;  // The same after a restart
    assert(clover.care.storeId() == second && clover.care.entries() == 1 && clover.known(family.robins).person == 1);
    assert(clover.get("hello") == 200 && clover.says("\"storeOrigin\":\"erased\""));
    // And again: the one before is now the second.
    assert(startOver(clover, clover.known(family.robins)) == 200 && finish(clover));
    assert(clover.care.previousStoreId() == second && clover.care.storeId() != second);
    // A token from before a restart is worth nothing.
    assert(clover.post("erase", "{}", clover.known(family.robins)) == 200);
    const string token = clover.member("token");
    Board later;
    assert(later.post("erase", "{\"token\":\"" + token + "\"}", later.known(family.robins)) == 403);
  }
  // A restart in the middle, as after an update: what waits is saved, but never old room history.
  family.restore();
  {
    Board clover;
    assert(startOver(clover, clover.known(family.robins)) == 200);
    for (int i = 0; i < 20; ++i) clover.task.turn(clover.now);
    clover.task.saveAll();
    clover.task.turn(clover.now);
    assert(clover.task.saved() && clover.care.state() == CareLog::State::Erasing);
  }
  Board clover;
  assert(clover.care.state() == CareLog::State::Erasing && finish(clover));
  family.isOver(clover);
}

// What a Clover that isn't whole answers, and a backup put back afterwards
void strangeStartOverTests() {
  board::blank();
  std::vector<string> backup;
  {
    Board clover;
    Access::Token token;
    Who who;
    assert(clover.access.add(grantOf(Role::Parent, 1), start, token, who) == Outcome::Done);
    assert(clover.get("hello") == 200 && clover.says("\"storeOrigin\":\"new\"") && clover.says("\"previousStoreId\":null"));
    fill(clover);
    backup = backupOf(clover);
    assert(startOver(clover, clover.known(token)) == 200 && finish(clover) && clover.care.entries() == 0);
    for (size_t i = 0; i < backup.size(); i += 50) assert(all(restore(clover, backup, i), "saved"));
    assert(apartFromSeq(backupOf(clover)) == apartFromSeq(backup));
  }
  // Read-only, since newer firmware wrote it. There's no other way to go on with this firmware.
  board::blank();
  {
    Home first;
    handmade::append(first.files, "care/00009.log", handmade::record(0, first.care.storeId(), 0, {16, 9, 17, 1}));
  }
  {
    Board newer;
    assert(newer.care.readOnly() == CareLog::ReadOnly::Newer && startOver(newer, wren) == 200 && finish(newer));
    assert(newer.care.readOnly() == CareLog::ReadOnly::No && newer.save(create(a, R"("kind":"note")")) == "saved");
  }
  // Damaged: a person decides at the console, since it may only be a bad contact.
  for (size_t i = 0; i < board::chip.bytes.size(); ++i) board::chip.bytes[i] = uint8_t(i * 7);
  Board damaged;
  assert(damaged.post("erase", "{}") == 503 && damaged.says("\"damaged\""));
  // The console's reset gives nobody a number that was used either.
  board::blank();
  Board clover;
  Access::Token token;
  Who who;
  assert(clover.access.add(grantOf(Role::Parent, 1), start, token, who) == Outcome::Done && who.phone == 1);
  assert(clover.access.forget() && clover.access.state(false) == Access::State::Open);
  assert(clover.access.add(grantOf(Role::Parent, 1), start, token, who) == Outcome::Done && who.phone == 2);
}

// The console's `storage format`. The main loop asks while it holds the gate, and the store task does it.
CareLog::Erased format(Board& clover) {
  CareLog::Erased erased, again;
  {
    std::lock_guard<std::mutex> pass(flashGate());
    clover.task.format();
    clover.task.format();  // Typed twice
    assert(!clover.task.takeFormatted(erased));
  }
  clover.task.turn(clover.now);
  assert(clover.task.takeFormatted(erased) && !clover.task.takeFormatted(again));
  const long operations = board::chip.operations;
  clover.task.turn(clover.now);
  assert(!clover.task.takeFormatted(again) && board::chip.operations == operations);
  return erased;
}

void formatTests() {
  board::blank();
  {
    Board clover;
    assert(clover.save(create(a, (string("\"kind\":\"note\",\"note\":\"") + secretNote + "\"").c_str())) == "saved");
    assert(format(clover) == CareLog::Erased::Readable && clover.get("entries") == 200 && clover.says(a));
  }
  // A fault that passed since the start: the records are there again after the restart.
  board::chip.failReads = {0, 4096};
  {
    Board clover;
    assert(clover.get("entries") == 503);
    board::power();
    assert(format(clover) == CareLog::Erased::Readable);
  }
  // Storage that fails while Clover runs. Phones still get what memory holds, also if flash won't be erased.
  {
    Board clover;
    assert(clover.get("entries") == 200 && clover.says(a));
    for (size_t i = 0; i < 2 * 4096; ++i) board::chip.bytes[i] = uint8_t(i * 7);
    assert(clover.save(create(b, R"("kind":"note")")) == "507" && clover.files.state() == Flash::State::Damaged);
    board::chip.failFrom = 0;
    board::chip.failCount = 1000000;
    assert(format(clover) == CareLog::Erased::No && clover.get("entries") == 200 && clover.says(a));
    board::power();
    // The restart that follows waits for what's to be saved, and until then nothing goes to the new storage.
    assert(format(clover) == CareLog::Erased::Yes && clover.get("entries") == 503);
    const auto bytes = board::chip.bytes;
    const auto nvs = board::nvs;
    assert(clover.save(create(b, R"("kind":"note")")) == "503");
    for (int i = 0; i < 100; ++i) clover.task.turn(clover.now += 60 * 60 * 1000);
    clover.task.saveAll();
    clover.task.turn(clover.now);
    assert(clover.task.saved() && board::chip.bytes == bytes && board::nvs == nvs);
  }
  // Started afresh, and nothing of the old log is missed. Its words go from the chip too.
  Board clover;
  assert(clover.get("hello") == 200 && clover.says("\"state\":\"ready\"") && clover.care.missing() == 0);
  assert(clover.get("entries") == 200 && !clover.says(a) && clover.save(create(b, R"("kind":"note")")) == "saved");
  assert(onChip(board::chip.bytes, secretNote));
  tend(clover);
  assert(!onChip(board::chip.bytes, secretNote));
  // A restart asked for in the same moment waits its turn.
  clover.task.saveAll();
  assert(format(clover) == CareLog::Erased::Readable && clover.task.saved());
}

// The power goes at every flash operation of starting over, NVS writes too, and again at every one of
// finishing it afterwards.
void startOverCutTests() {
  long cuts = 0, again = 0, asBefore = 0;
  // A small chip for every pair of cuts. The real size for every single one, with a second in the last steps.
  for (const uint32_t blocks : {24u, 464u}) {
    const bool small = blocks == 24;
    const Family family(blocks, !small);
    long operations, call;
    {
      family.restore();
      Board clover;
      board::power();
      assert(startOver(clover, clover.known(family.robins)) == 200);
      call = board::chip.operations;
      assert(finish(clover));
      operations = board::chip.operations;
      family.isOver(clover);
      assert(small || operations > 464);
    }
    for (int torn = 0; torn < 3; ++torn) {
      for (long cut = 0; cut < operations; ++cut) {
        family.restore();
        board::chip.torn = torn;
        bool told;
        uint64_t next = 0;
        {
          Board clover;
          board::chip.cutAt = board::chip.operations + cut;
          told = startOver(clover, clover.known(family.robins)) == 200;
          assert(told || cut < call);
          finish(clover);
          assert(board::chip.dead);
        }
        ++cuts;
        const auto bytes = board::chip.bytes, crash = board::crash;
        const auto nvs = board::nvs;
        long left;
        {
          board::power();
          Board clover;
          family.isSafe(clover);
          if (family.untouched(clover)) {
            assert(!told);
            ++asBefore;
            continue;
          }
          board::chip.operations = 0;
          assert(finish(clover));
          left = board::chip.operations;
          family.isOver(clover);
          next = clover.care.storeId();
          if (small || cut % 16 == 0) family.goesOn(clover);
        }
        const bool late = left < 40;
        for (long second = 0; second < left && (small || (late && cut % 3 == 0)); ++second) {
          board::power();
          board::chip.bytes = bytes;
          board::crash = crash;
          board::nvs = nvs;
          {
            board::chip.cutAt = second;  // The start's own writes too
            Board clover;
            if (!board::chip.dead) family.isSafe(clover);
            finish(clover);
          }
          ++again;
          board::power();
          Board clover;
          family.isSafe(clover);
          assert(finish(clover));
          family.isOver(clover);
          assert(clover.care.storeId() == next);  // The new ID was chosen before anything was erased.
        }
      }
    }
  }
  printf("The power cut at each of %ld operations of starting over, and %ld times again while finishing: "
         "%ld untouched, the rest erased\n", cuts, again, asBefore);
}

// Flash refuses one operation, or many, and the board stays up: it waits, and gets there.
void startOverFailTests() {
  const Family family(24, false);
  for (int torn = 0; torn < 3; ++torn) {
    for (const long count : {1L, 30L}) {
      for (long at = 0, over = 0; !over; ++at) {
        family.restore();
        board::chip.torn = torn;
        Board clover;
        board::chip.failFrom = board::chip.operations + at;
        board::chip.failCount = count;
        const int status = startOver(clover, clover.known(family.robins));
        assert(status == 200 || status == 507);
        if (status == 507) {
          assert(family.untouched(clover));
          // What it says now is what a restart will find.
          board::power();
          Board later;
          assert(family.untouched(later));
          continue;
        }
        assert(finish(clover));
        over = board::chip.operations <= board::chip.failFrom;
        board::power();
        family.isOver(clover);
        family.goesOn(clover);
      }
    }
  }
}

// A Clover that has something else keeps it.
void keptTests() {
  board::blank();
  Board clover;
  const char* note = R"("kind":"note","note":"Hers","d":{})";
  const char* other = R"("kind":"note","note":"His","d":{})";
  assert(restore(clover, kept(a, 1, note)) == "saved" && clover.says("\"seq\":1") && !clover.says("\"entry\""));
  assert(restore(clover, kept(a, 1, note)) == "same");
  assert(restore(clover, kept(a, 1, other)) == "kept" && clover.says("\"note\":\"Hers\""));
  // What follows a version that was kept out isn't this entry's next one.
  assert(restore(clover, {kept(a, 1, other), kept(a, 2, other), kept(a, 3, other)}) == "kept kept kept");
  assert(restore(clover, {kept(a, 1, note), kept(a, 2, other)}) == "same saved");
  assert(restore(clover, kept(a, 1, note)) == "same" && restore(clover, kept(a, 2, note)) == "kept");
  assert(restore(clover, kept(a, 3, R"("kind":"heart","d":{})")) == "kept");  // Another kind
  assert(clover.care.seq() == 2);

  // The first version there is may not be 1, and damage can leave a gap.
  assert(restore(clover, kept(b, 4, note)) == "saved" && restore(clover, kept(b, 3, note)) == "kept");
  assert(restore(clover, kept(b, 7, note)) == "kept" && restore(clover, {kept(b, 4, note), kept(b, 7, note)}) == "same saved");
  assert(restore(clover, {kept(c, 2, note), kept(c, 2, note), kept(c, 5, note), kept(c, 6, note)}) == "saved same saved saved");

  // The family's settings are one entry, and this Clover's own were logged at another time.
  const char* units = "0000000000000024";
  assert(clover.save(create(units, R"("kind":"units","d":{"json":"{\"volume\":\"ml\"}"})")) == "saved");
  assert(restore(clover, kept(units, 2, R"("kind":"units","loggedAt":1700000000,"d":{"json":"{}"})")) == "kept");

  // Numbers of people and children are theirs alone.
  const string ash = R"("kind":"person","d":{"number":3,"json":"{}"})", jo = R"("kind":"person","d":{"number":4,"json":"{}"})";
  const char *d = "00000000000a0011", *e = "00000000000a0012";
  assert(restore(clover, {kept(d, 1, ash.c_str()), kept(e, 1, ash.c_str())}) == "saved refused:number");
  assert(restore(clover, {kept(e, 1, ash.c_str()), kept(e, 1, jo.c_str())}) == "refused:number saved");
  assert(restore(clover, kept(d, 2, R"("kind":"person","d":{"number":5,"json":"{}"})")) == "refused:number");
  assert(restore(clover, kept("00000000000a0013", 1, R"("kind":"child","d":{"number":3})")) == "saved");
}

void restoreRunningTests() {
  board::blank();
  Board clover;
  const char* running = R"("kind":"sleep","running":true,"d":{})";
  const char* ended = R"("kind":"sleep","end":1798000900,"d":{})";
  assert(clover.save(create(a, R"("kind":"sleep","running":true)")) == "saved");
  // Two can't run, unless the backup goes on to say that one ended.
  assert(restore(clover, kept(b, 1, running)) == "running" && clover.says(a));
  assert(restore(clover, {kept(b, 1, running), kept(b, 2, running)}) == "running running");
  assert(restore(clover, {kept(b, 1, running), kept(c, 1, running), kept(b, 2, running), kept(b, 3, ended)}) == "saved running saved saved");
  assert(clover.care.latest(0xa0001).running() && !clover.care.latest(0xa0002).running());
  assert(restore(clover, kept(c, 1, R"("kind":"sleep","running":true,"removed":true,"d":{})")) == "saved");
  // More than can run at once, though never at the same time
  board::blank();
  Board busy;
  for (int round = 0; round < 4; ++round) {
    std::vector<string> lines;
    for (int i = 0; i < 25; ++i) {
      const string id = idOf(uint32_t(round * 25 + i));
      lines.push_back(kept(id.c_str(), 1, running));
      lines.push_back(kept(id.c_str(), 2, ended));
    }
    assert(all(restore(busy, lines), "saved"));
  }
}

void malformedTests() {
  board::blank();
  Board clover;
  auto with = [](const char* id, const char* at, const char* rest) {
    return string("{\"id\":\"") + id + "\",\"at\":" + at + ",\"zone\":0,\"by\":1,\"phone\":1,\"rev\":1," + rest + "}";
  };
  struct Case {
    const char* rest;
    const char* field;
  };
  for (const Case& one : {
           Case {R"("kind":"note")", "d"}, {R"("kind":"note","d":[])", "d"}, {R"("kind":"note","d":null)", "d"},
           {R"("d":{})", "kind"}, {R"("kind":null,"d":{})", "kind"}, {R"("kind":"nothing","d":{})", "kind"},
           {R"("kind":7,"d":{})", "kind"}, {R"("kind":"note","d":{},"short":true)", "short"},
           {R"("kind":"note","d":{},"token":"x")", "token"}, {R"("kind":"note","d":{"ml":1})", "ml"},
           {R"("kind":"note","d":{},"running":1)", "running"}, {R"("kind":"note","d":{},"removed":null)", "removed"},
           {R"("kind":"note","d":{},"end":1797999999)", "end"}, {R"("kind":"note","d":{},"end":6092967296)", "end"},
           {R"("kind":"sleep","d":{},"running":true,"end":1798000001)", "end"},
           {R"("kind":"note","d":{},"loggedAt":-1)", "loggedAt"}, {R"("kind":"note","d":{},"loggedAt":4294967296)", "loggedAt"},
           {R"("kind":"note","d":{},"editedBy":32)", "editedBy"}, {R"("kind":"note","d":{},"editedAt":1.5)", "editedAt"},
           {R"("kind":"note","d":{},"editedPhone":"1")", "editedPhone"}, {R"("kind":"note","d":{},"removedAt":-1)", "removedAt"},
           {R"("kind":"note","d":{},"child":[])", "child"}, {R"("kind":"note","d":{},"child":[9])", "child"},
           {R"("kind":"note","d":{},"child":1)", "child"}, {R"("kind":"note","d":{},"note":null)", "note"},
           {R"("kind":"note","d":{},"note":7)", "note"}, {R"("kind":"note","d":{},"timeQuality":"good")", "timeQuality"},
           {R"("kind":"note","d":{},"source":"")", "source"}, {R"("kind":"note","d":{},"assumed":["nothing"])", "assumed"},
           {R"("kind":"note","d":{},"assumed":null)", "assumed"}, {R"("kind":"bottle","d":{"ml":1.23})", "ml"},
           {R"("kind":"bottle","d":{"ml":-1})", "ml"}, {R"("kind":"bottle","d":{"ml":null})", "ml"},
           {R"("kind":"bottle","d":{"contents":"tea"})", "contents"}, {R"("kind":"medicine","d":{"givenBy":32})", "givenBy"},
           {R"("kind":"person","d":{})", "number"}, {R"("kind":"person","d":{"number":32})", "number"},
           {R"("kind":"child","d":{"number":9})", "number"}, {R"("kind":"child","d":{"number":0})", "number"},
           {R"("kind":"units","d":{})", "id"}, {R"("kind":"breast","d":{"sides":7})", "sides"},
           {R"("kind":"breast","d":{"sides":[{"side":"left","at":1798000000}]})", "sides"},
           {R"("kind":"breast","d":{"sides":[{"side":"left","at":1797999999,"end":1798000001}]})", "sides"},
           {R"("kind":"breast","end":1798000005,"d":{"sides":[{"side":"left","at":1798000000,"end":1798000006}]})", "end"},
           // What has no name
           {R"("kind":"note","d":{},"raw":[])", "raw"}, {R"("kind":"note","d":{},"raw":{})", "raw"},
           {R"("kind":"note","d":{},"raw":{"kind":2,"flags":0,"fields":[]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":0,"flags":0,"fields":[]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":256,"flags":0,"fields":[]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"fields":[]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":1,"fields":[]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":256,"fields":[]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[],"more":1})", "raw"},
           {R"("kind":null,"d":{"ml":1},"raw":{"kind":77,"flags":0,"fields":[]})", "ml"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[7]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[[]]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[[16]]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[[16,1,1]]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[[1,1]]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[[0,1]]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[[128,1]]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[[16,1],[16,1]]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[[16,-1]]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[[16,4294967296]]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[[16,null]]})", "raw"},
           {R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[[16,"A"]]})", "raw"},
           {R"("kind":"note","note":"x","d":{},"raw":{"kind":12,"flags":0,"fields":[[6,"eA=="]]})", "raw"},
           {R"("kind":"note","d":{},"raw":{"kind":12,"flags":0,"fields":[[6,"/w=="]]})", "raw"}}) {
    const string words = restore(clover, with(a, "1798000000", one.rest));
    if (words != string("refused:") + one.field) printf("%s\n  %s\n", one.rest, words.c_str());
    assert(words == string("refused:") + one.field);
  }
  const char* note = R"("kind":"note","d":{})";
  for (const char* id : {"", "0000000000000000", "00000000000a000", "00000000000A0001", "000000000000000c"}) {
    assert(restore(clover, with(id, "1798000000", note)) == "refused:id");
  }
  for (const char* at : {"-1", "4294967296", "null", "\"now\""}) assert(restore(clover, with(a, at, note)) == "refused:at");
  assert(restore(clover, R"({"id":"00000000000a0001"})") == "refused:kind");
  for (const char* zone : {"7", "1920", "-1935", "null"}) {
    assert(restore(clover, string(R"({"id":"00000000000a0001","at":1,"by":1,"phone":1,"rev":1,"kind":"note","d":{},"zone":)") + zone + "}") == "refused:zone");
  }
  for (const char* rev : {"0", "-1", "2147483648", "null"}) {
    assert(restore(clover, string(R"({"id":"00000000000a0001","at":1,"by":1,"phone":1,"zone":0,"kind":"note","d":{},"rev":)") + rev + "}") == "refused:rev");
  }
  for (const char* entry : {"7", "null", "[]", "\"x\"", "{}"}) assert(restore(clover, entry).compare(0, 8, "refused:") == 0);

  // Too many fields, and more than a record holds. Neither is the storage being full.
  string fields;
  for (int i = 16; i < 60; ++i) fields += (i > 16 ? ",[" : "[") + std::to_string(i) + ",1]";
  const string raw = R"("kind":null,"d":{},"raw":{"kind":77,"flags":0,"fields":[)";
  assert(restore(clover, with(a, "1798000000", (raw + fields + "]}").c_str())) == "refused:raw");
  assert(restore(clover, with(a, "1798000000", (raw + "[16,\"" + string(12000, 'A') + "\"]]}").c_str())) == "refused:raw");
  assert(restore(clover, with(a, "1798000000", (R"("kind":"letter","d":{"text":")" + string(9500, 'x') + "\"}").c_str())) == "refused:text");

  // One bad entry doesn't hold up the others, and nothing above was saved.
  assert(clover.care.seq() == 0);
  assert(restore(clover, {kept(a, 1, note), "{}", kept(b, 1, note)}) == "saved refused:id saved");
  for (const char* body : {"{}", R"({"entries":{}})", R"({"entries":null})", R"({"changes":[]})"}) {
    assert(clover.post("restore", body) == 400);
  }
  assert(clover.post("restore", R"({"entries":[]})") == 200 && clover.says("\"results\":[]"));
  assert(restore(clover, std::vector<string>(51, kept(c, 1, note)), 0, 51) == "413" && clover.says("\"too_many\""));
  assert(clover.get("restore") == 404 && clover.care.seq() == 2);

  // An older Clover's `raw` may hold what this one has a name for.
  assert(restore(clover, with(c, "1798000000", R"("kind":null,"d":{},"raw":{"kind":2,"flags":0,"fields":[[16,605]]})")) == "saved");
  assert(clover.get("changes") == 200 && clover.says(R"("kind":"bottle")") && clover.says("\"ml\":60.5"));
}

void base64Tests() {
  uint8_t bytes[8];
  size_t length;
  auto reads = [&](const char* text, size_t room = sizeof bytes) {
    const string json = string("\"") + text + "\"";
    return Json::parse(json.data(), json.size()).base64(bytes, room, length);
  };
  assert(reads("") && length == 0);
  assert(reads("Zg==") && length == 1 && bytes[0] == 'f');
  assert(reads("Zm8=") && length == 2 && bytes[1] == 'o');
  assert(reads("Zm9v") && length == 3 && memcmp(bytes, "foo", 3) == 0);
  assert(reads("+/+/AAAA") && length == 6 && bytes[0] == 0xFB && bytes[1] == 0xFF && bytes[2] == 0xBF && bytes[5] == 0);
  assert(reads("Zm9v", 3) && !reads("Zm9v", 2) && !reads("Zg==", 0));
  for (const char* wrong : {"Z", "Zg", "Zg=", "Zm8", "====", "=", "Z===", "Zg==Zg==", "Zg==A", "Zm8==", "Zh==", "Zm9=",
                            "Zm9v=", "Zm-_", "Zm9 ", " Zm9v", "Zm\\/v", "Zm\\nv", "Zm\\u0039v", "Zmé"}) {
    assert(!reads(wrong));
  }
  const string number = "7";
  assert(!Json::parse(number.data(), number.size()).base64(bytes, sizeof bytes, length) && !Json().base64(bytes, 8, length));

  // Every byte, and every length of it, comes back as it was written.
  uint8_t all[256], back[256];
  for (int i = 0; i < 256; ++i) all[i] = uint8_t(i * 167);
  for (size_t size = 0; size <= sizeof all; ++size) {
    Buffer text;
    JsonOut out(text);
    out.base64(all, size);
    assert(Json::parse(text.data(), text.size()).base64(back, sizeof back, length) && length == size && memcmp(all, back, size) == 0);
  }
}

void restoreLimitTests() {
  // It's for parents. A key and a helper have no way to it.
  board::blank();
  {
    Home clover;
    const string body = "{\"entries\":[" + kept(a, 1, R"("kind":"note","d":{})") + "]}";
    Who key;
    key.role = Role::Key;
    key.phone = 9;
    key.person = 1;
    assert(clover.post("restore", body, clover.helper(R"("may":["bottle","note"])")) == 403 && clover.says("\"not_allowed\""));
    assert(clover.post("restore", body, key) == 403 && clover.post("restore", body, Who()) == 401);
    assert(clover.care.seq() == 2 && clover.post("restore", body, robin) == 200 && clover.care.seq() == 3);
  }

  // Full: what fitted is saved, in order, and nothing after it.
  board::blank(100);
  const string text = R"("kind":"letter","d":{"text":")" + string(8000, 'x') + "\"}";
  std::vector<string> lines;
  for (uint32_t i = 0; i < 80; ++i) {
    lines.push_back(kept(idOf(i).c_str(), 1, text.c_str()));
    lines.push_back(kept(idOf(i).c_str(), 2, R"("kind":"letter","removed":true,"d":{"text":"x"})"));
  }
  {
    Board clover;
    string words;
    size_t i = 0;
    while (words.find("full") == string::npos && i < lines.size()) words = restore(clover, lines, i, 6), i += 6;
    const size_t full = words.find("full");
    assert(full != string::npos && all(words.substr(full), "full") && words.find("refused") == string::npos);
    const std::vector<string> held = backupOf(clover);
    assert(held.size() > 20 && held.size() < lines.size());
    for (size_t n = 0; n < held.size(); ++n) assert(held[n].find(n % 2 ? "\"rev\":2" : "\"rev\":1") != string::npos);
    assert(all(restore(clover, lines, 0, 6), "same"));
  }

  // A full Clover's backup fits on another like it.
  board::blank(100);
  std::vector<string> backup;
  {
    Board clover;
    uint32_t count = 0;
    const string letter = R"("kind":"letter","d":{"text":")" + string(8000, 'x') + "\"}";
    while (clover.save(create(idOf(count).c_str(), letter.c_str())) == "saved") ++count;
    for (uint32_t i = 0; i < count; i += 3) assert(clover.save(only("remove", idOf(i).c_str())) == "saved");
    backup = backupOf(clover);
  }
  board::blank(100);
  {
    Board clover;
    for (size_t i = 0; i < backup.size(); i += 6) assert(all(restore(clover, backup, i, 6), "saved"));
    assert(apartFromSeq(backupOf(clover)) == apartFromSeq(backup));
  }

  // A log that can't be added to
  board::blank();
  {
    Board first;
    handmade::append(first.files, "care/00009.log", handmade::record(0, first.care.storeId(), 0, {16, 9, 17, 1}));
  }
  Board newer;
  assert(restore(newer, kept(a, 1, R"("kind":"note","d":{})")) == "503" && newer.says("\"damaged\""));
}

void settingsTests() {
  board::blank();
  Board clover;
  const uint32_t version = clover.settings.version();
  assert(clover.get("settings") == 200 && clover.says("\"wifiBand\":\"auto\""));
  assert(clover.post("settings", R"({"altitudeM":120,"temperatureOffsetC":-1.5,"wifiBand":"2.4","darkLux":2.5})") == 200);
  assert(clover.says("\"altitudeM\":120") && clover.says("\"temperatureOffsetC\":-1.5") && clover.says("\"wifiBand\":\"2.4\""));
  assert(clover.settings.version() != version && Board().settings.values()[Setting::AltitudeM] == 120);
  // All of it or none
  assert(clover.post("settings", R"({"altitudeM":200,"nightLimitPercent":8})") == 400 && clover.says("nightLimitPercent"));
  assert(clover.post("settings", R"({"altitudeM":200,"colour":"blue"})") == 400);
  assert(clover.post("settings", R"({"darkLux":50,"lightLux":10})") == 400);
  assert(clover.post("settings", R"({"zone":{"name":"Nowhere","rule":"rubbish"}})") == 400);
  assert(clover.get("settings") == 200 && clover.says("\"altitudeM\":120"));

  uint32_t utc, at;
  assert(!clover.api.takeClock(utc, at));
  assert(clover.post("clock", R"({"utc":1798000123,"zone":{"name":"Europe/London","rule":"GMT0BST,M3.5.0/1,M10.5.0"}})") == 200);
  assert(clover.says("\"timeQuality\":\"clock\"") && strcmp(clover.settings.values().zoneName, "Europe/London") == 0);
  const Who visitor = {Role::Helper, 2, 9};
  assert(clover.get("settings", visitor) == 403 && clover.get("now", visitor) == 200);
  assert(clover.says(R"("zone":{"name":"Europe/London","rule":"GMT0BST,M3.5.0/1,M10.5.0"})"));
  assert(clover.api.takeClock(utc, at) && utc == 1798000123 && at == clover.now && !clover.api.takeClock(utc, at));
  assert(clover.post("clock", R"({"utc":5})") == 400 && !clover.api.takeClock(utc, at));
}

void lightsTests() {
  board::blank();
  Home clover;
  assert(clover.get("lights") == 200 && clover.says(R"("left":{"scene":"off","colour":[255,120,0,0],"level":40,"offInSeconds":null,"showing":0})"));
  assert(clover.says(R"("limitedBy":null)"));
  assert(clover.post("lights", R"({"flower":"right","scene":"steady","colour":[0,0,255,0],"level":70,"offInMinutes":15})") == 200);
  assert(clover.says(R"("right":{"scene":"steady","colour":[0,0,255,0],"level":70,"offInSeconds":900)"));
  assert(clover.says(R"("left":{"scene":"off")"));
  assert(clover.post("lights", R"({"offInMinutes":null})") == 200 && !clover.says("900"));
  assert(clover.get("now") == 200 && clover.says(R"("lights":{"flowers":{"left")"));

  // All of it or none
  const uint32_t version = clover.scenes.version();
  for (const char* wrong : {R"({"scene":"night","level":9})", R"({"scene":"night","level":101})", R"({"scene":"disco"})",
                            R"({"flower":"middle","scene":"night"})", R"({"scene":"night","colour":[1,2,3]})",
                            R"({"scene":"night","colour":[1,2,3,256]})", R"({"scene":"night","colour":[1,2,3,4,5]})",
                            R"({"scene":"night","colour":[0,0,0,0]})", R"({"scene":"night","offInMinutes":0})",
                            R"({"scene":"night","offInMinutes":721})", R"({"scene":"night","speed":2})"}) {
    assert(clover.post("lights", wrong) == 400);
  }
  for (const char* wrong : {R"({})", R"({"colour":[1,2,3,4],"seconds":11})", R"({"colour":[1,2,3,4],"level":5})",
                            R"({"colour":[1,2,3,4],"flower":"middle"})"}) {
    assert(clover.post("lights/cue", wrong) == 400);
  }
  assert(clover.scenes.version() == version);

  // A cue keeps quiet at night, unless it's asked not to.
  const char* cue = R"({"flower":"left","colour":[255,0,80,0]})";
  assert(clover.post("lights/cue", cue) == 200 && clover.says("\"shown\":true"));
  assert(clover.get("lights") == 200 && clover.says("\"why\":\"cue\""));
  clover.now += 4000;
  assert(clover.get("lights") == 200 && !clover.says("\"why\""));
  BoardReport report;
  report.night = "dark_room";
  clover.state.setBoard(report);
  assert(clover.post("lights/cue", cue) == 200 && clover.says(R"("shown":false,"why":"dark_room")"));
  assert(clover.get("lights") == 200 && !clover.says("\"why\""));
  assert(clover.post("lights/cue", R"({"colour":[255,0,80,0],"atNight":true})") == 200 && clover.says("\"shown\":true"));

  // A helper has them only if a parent said so.
  clover.setTime(start, TimeQuality::Clock);
  const Who jo = clover.helper(R"("may":["bottle"])");
  assert(clover.get("lights", jo) == 403 && clover.post("lights", R"({"scene":"off"})", jo) == 403);
  assert(clover.post("lights/cue", cue, jo) == 403 && clover.get("now", jo) == 200 && !clover.says("\"lights\""));
  const Who ash = clover.helper(R"("may":["lights"])");
  assert(clover.post("lights", R"({"scene":"night"})", ash) == 200 && clover.says("\"scene\":\"night\""));
  assert(clover.get("now", ash) == 200 && clover.says("\"lights\""));
}

void feedingTests() {
  board::blank();
  Board clover;
  const auto feeding = [&] {
    clover.now += 300;
    clover.task.turn(clover.now);
    return clover.task.feeding();
  };
  assert(feeding() == 0);
  assert(clover.save(create(a, R"("kind":"breast","running":true,"d":{"sides":[{"side":"left","at":1798000000}]})")) == "saved");
  assert(feeding() == 1);
  assert(clover.save(string(R"({"op":"switch","id":")") + a + R"(","side":"right","at":1798000300})") == "saved");
  assert(feeding() == 2);
  assert(clover.save(create(b, R"("kind":"bottle","running":true,"child":[2])")) == "saved" && feeding() == 3);  // A twin's
  assert(clover.save(only("remove", b)) == "saved" && feeding() == 2);
  // Between sides
  assert(clover.save(edit(a, 2, R"({"d":{"sides":[{"side":"left","at":1798000000,"end":1798000300}]}})")) == "saved");
  assert(feeding() == 0);
  assert(clover.save(string(R"({"op":"stop","id":")") + a + R"(","end":1798000900})") == "saved" && feeding() == 0);
  assert(clover.save(create(c, R"("kind":"tube","running":true)")) == "saved" && feeding() == 3);
  // Forgotten
  clover.now += 2 * 60 * 60 * 1000 + 60000;
  assert(feeding() == 0);
}

void roomTests() {
  board::blank();
  Board clover;
  clover.setTime(start, TimeQuality::Clock);
  for (uint32_t minute = 0; minute < 5; ++minute) {
    if (minute == 2) continue;
    Readings r;
    r.co2 = {float(500 + minute), Quality::Good, clover.now + minute * 60000};
    clover.room.sample(r, clover.state.board().time, clover.now + minute * 60000);
  }
  clover.now += 5 * 60000;
  assert(clover.get("room/history?step=60&from=1797999960") == 200);
  assert(clover.says(R"("co2Ppm":[500,501,null,503)") && clover.says(R"("temperatureC":[null,null)"));
  assert(clover.get("room/history?step=61") == 400);
  assert(clover.get("room/history?step=60&from=0") == 200 && clover.says("\"next\":90000"));  // At most 1,500 points

  // A reading that comes while a request waits its turn is new, not 49 days old.
  clover.state.update([&](Readings& r) { r.co2 = {640, Quality::Good, clover.now + 40}; });
  assert(clover.get("now") == 200 && clover.says(R"("co2Ppm":{"value":640,"quality":"good","age":0})"));
  // A sensor that stopped tells when it was last read. One that was never there doesn't.
  clover.state.update([](Readings& r) { r.co2.quality = Quality::Missing; });
  clover.now += 90000;
  assert(clover.get("now") == 200 && clover.says(R"("co2Ppm":{"value":null,"quality":"missing","age":89})"));
  assert(clover.says(R"("temperatureC":{"value":null,"quality":"missing","age":null})"));
}

// On a real Clover the memory is taken once and for good, but these tests make thousands of them.
void memoryTests() {
  board::blank();
  const int held = heap_caps_held;
  {
    Board clover;
    assert(clover.get("now") == 200);
  }
  assert(heap_caps_held == held);
}

}  // namespace

// Who may change the Wi-Fi: a parent from anywhere, and the setup page on the hotspot, if nobody has
// claimed Clover or someone has held its button.
void wifiRightTests() {
  board::blank();
  const Who nobody;
  const Who visitor = {Role::Helper, 0, 9};
  constexpr const char* network = R"({"ssid":"Oak House","password":"acorns-and-rain"})";
  {
    Board clover;
    for (const char* path : {"wifi", "wifi/networks"}) assert(clover.get(path, nobody) == 401 && clover.says("\"not_joined\""));
    for (const char* path : {"wifi", "handover", "restart"}) assert(clover.post(path, network, nobody) == 401);
    for (const char* path : {"wifi", "wifi/networks"}) assert(clover.get(path, visitor) == 403 && clover.get(path) == 200);
    assert(clover.post("wifi", network, visitor) == 403 && clover.post("restart", "{}", visitor) == 403);
    assert(clover.post("wifi", network) == 200);
    assert(clover.post("handover", "{}") == 403 && clover.says("\"not_allowed\""));  // Home Wi-Fi has no need of it.
    clover.hold(1);
    assert(clover.post("handover", "{}") == 403 && clover.post("handover", "{}", nobody) == 401);
    assert(clover.get("wifi", nobody) == 401);  // A hold opens the hotspot's side only.

    clover.hotspot = true;
    clover.hold(0);
    // Nobody has claimed this one.
    for (const char* path : {"wifi", "wifi/networks"}) assert(clover.get(path, nobody) == 200);
    assert(clover.post("wifi", network, nobody) == 200);
    assert(clover.post("clock", R"({"utc":1798000000})", nobody) == 200);
    // The rest stays shut there.
    for (const char* path : {"now", "changes", "entries", "access", "settings", "health", "live"}) {
      assert(clover.get(path, nobody) == 401);
    }
    for (const char* path : {"changes", "restart", "settings", "erase", "access/remove"}) {
      assert(clover.post(path, "{}", nobody) == 401);
    }
    // Once somebody has, the hotspot's password alone opens nothing.
    assert(clover.save(create(a, R"("kind":"note","note":"hello")"), {Role::Parent, 0, 1}) == "saved");
    for (const Who& who : {nobody, visitor}) {
      for (const char* path : {"wifi", "wifi/networks"}) assert(clover.get(path, who) == 403 && clover.says("\"hold_button\""));
      for (const char* path : {"wifi", "clock", "handover"}) {
        assert(clover.post(path, network, who) == 403 && clover.says("10 seconds"));
      }
    }
    assert(clover.get("wifi") == 200);  // A parent needs no hold.
    clover.hold(1);
    assert(clover.get("wifi", nobody) == 200 && clover.post("wifi", network, nobody) == 200);
    assert(clover.get("entries", nobody) == 401 && clover.post("restart", "{}", nobody) == 401);
    clover.hold(0);
    assert(clover.get("wifi", nobody) == 403);
  }
}

void wifiTests() {
  board::blank();
  Board clover;
  assert(clover.get("wifi") == 200 && clover.body == R"({"network":null,"try":null,"hotspot":null})");
  Ssid ssid;
  WifiPassword password;
  assert(clover.post("wifi", R"({"ssid":"Oak House","password":"acorns-and-rain"})") == 200);
  assert(!clover.says("acorns") && clover.wifi.takeJoin(ssid, password));
  assert(!strcmp(ssid, "Oak House") && !strcmp(password, "acorns-and-rain") && !clover.wifi.takeJoin(ssid, password));

  // Any name a router can have, and any password
  const string longest(32, 'n'), secret(63, 'p');
  const struct { string name, password; } odd[] = {
      {"Quote \\\" and \\\\ slash", "pass word"}, {"Café \U0001F407", "pässwörd"},
      {longest, "12345678"}, {" ", secret}, {"Open one", ""}};
  for (const auto& one : odd) {
    assert(clover.post("wifi", "{\"ssid\":\"" + one.name + "\",\"password\":\"" + one.password + "\"}") == 200);
    assert(clover.wifi.takeJoin(ssid, password) && password == one.password);
  }
  assert(clover.post("wifi", R"({"ssid":"Open one"})") == 200 && clover.wifi.takeJoin(ssid, password) && !password[0]);
  assert(clover.post("wifi", R"({"ssid":"Open one","password":null})") == 200 && clover.wifi.takeJoin(ssid, password));
  assert(clover.post("wifi", R"({"bytes":"T2Fr/yE=","password":"12345678"})") == 200);
  assert(clover.wifi.takeJoin(ssid, password) && !strcmp(ssid, "Oak\xFF!"));

  const string over(33, 'n'), tooMuch(64, 'p');
  for (const string& bad : {string(R"({"password":"12345678"})"), string(R"({"ssid":"","password":"12345678"})"),
                            "{\"ssid\":\"" + over + "\",\"password\":\"12345678\"}", string(R"({"ssid":7,"password":"12345678"})"),
                            string(R"({"ssid":"Oak House","password":"1234567"})"),
                            "{\"ssid\":\"Oak House\",\"password\":\"" + tooMuch + "\"}",
                            string(R"({"ssid":"Oak House","password":12345678})"),
                            string(R"({"bytes":"T2FrAA==","password":"12345678"})"), string(R"({"bytes":"??"})"),
                            string(R"({"bytes":""})")}) {
    assert(clover.post("wifi", bad) == 400 && clover.says("\"bad_request\"") && !clover.says("1234"));
    assert(!clover.wifi.takeJoin(ssid, password));
  }

  // Each way a try can end
  WifiReport report;
  report.saved = report.connected = report.hotspot = true;
  strcpy(report.ssid, "Old Barn");
  strcpy(report.tried, "Oak\xFF!");
  strcpy(report.address, "192.168.1.42");
  report.signal = -61;
  report.hotspotLeftMs = 119001;
  report.hold = 3;
  const struct { Trial trial; const char* word; } ends[] = {
      {Trial::Running, "joining"}, {Trial::Joined, "joined"}, {Trial::WrongPassword, "wrong_password"},
      {Trial::NotFound, "not_found"}, {Trial::NoAddress, "no_address"}, {Trial::Refused, "refused"}, {Trial::NotSaved, "not_saved"}};
  for (const auto& end : ends) {
    report.trial = end.trial;
    clover.wifi.set(report);
    assert(clover.get("wifi") == 200);
    assert(clover.says(R"("network":{"ssid":"Old Barn","connected":true,"signal":-61,"address":"192.168.1.42"})"));
    assert(clover.says("\"bytes\":\"T2Fr/yE=\"") && clover.says((string("\"result\":\"") + end.word + "\"").c_str()));
    assert(clover.says(R"("hotspot":{"held":true,"left":120})"));
  }

  // The list, and when asking for it starts a scan
  report.trial = Trial::None;
  clover.wifi.set(report);
  assert(clover.get("wifi/networks") == 200 && clover.body == R"({"scanning":true,"age":null,"networks":[]})");
  assert(clover.wifi.takeScan() && !clover.wifi.takeScan());
  NearbyList list;
  list.scanned = true;
  list.at = clover.now + 40;  // It came while the request waited its turn.
  clover.wifi.set(list);
  clover.wifi.set(report);
  assert(clover.get("wifi/networks") == 200 && !clover.wifi.takeScan() && clover.says(R"("scanning":false,"age":0,)"));
  list.at = clover.now;
  list.count = 2;
  strcpy(list.network[0].ssid, "Oak House");
  list.network[0].rssi = -50;
  strcpy(list.network[1].ssid, "Oak\xFF!");
  list.network[1].rssi = -70;
  list.network[1].open = true;
  clover.wifi.set(list);
  clover.wifi.set(report);
  clover.now += 4000;
  assert(clover.get("wifi/networks") == 200 && !clover.wifi.takeScan());
  assert(clover.says(R"("scanning":false,"age":4,)") && clover.says(R"({"ssid":"Oak House","signal":-50,"open":false})"));
  assert(clover.says("\"bytes\":\"T2Fr/yE=\",\"signal\":-70,\"open\":true"));
  clover.now += Api::scanEveryMs;
  report.trial = Trial::Running;  // A scan would only get in the way.
  clover.wifi.set(report);
  assert(clover.get("wifi/networks") == 200 && !clover.wifi.takeScan() && clover.says("\"scanning\":false"));
  report.trial = Trial::None;
  report.scanning = true;
  clover.wifi.set(report);
  assert(clover.get("wifi/networks") == 200 && !clover.wifi.takeScan() && clover.says("\"scanning\":true"));

  // A restart waits for its reply to leave, and happens once.
  assert(!clover.api.takeRestart(clover.now) && clover.post("restart", "{}") == 200);
  assert(!clover.api.takeRestart(clover.now + Api::replyMs - 1));
  assert(clover.api.takeRestart(clover.now + Api::replyMs) && !clover.api.takeRestart(clover.now + 5000));
}

// A hold of the button lets in one phone, whatever order it all happens in.
template <class Ask, class Body>
void handoverHoldTests(Ask ask, Body body) {
  const Who nobody;
  Access::Code setup;
  const auto join = [&](Board& clover, const string& code) { return clover.post("join", body(code), nobody); };
  const auto uses = [&](Board& clover) { return clover.known(string(clover.token).c_str()).parent(); };
  const auto code = [&](Board& clover) {
    assert(ask(clover) == 200);
    return clover.member("code");
  };
  {
    // On a new Clover, a code from before the hold is that hold's once it's asked for again.
    board::blank();
    Board clover;
    const string first = code(clover);
    clover.hold(1);
    assert(code(clover) == first && join(clover, first) == 200 && uses(clover));
    assert(ask(clover) == 403 && join(clover, first) == 403);
    clover.hold(2);
    const string second = code(clover);
    assert(second != first && join(clover, second) == 200 && uses(clover) && ask(clover) == 403);
  }
  {
    // The same without asking again
    board::blank();
    Board clover;
    const string first = code(clover);
    clover.hold(1);
    assert(join(clover, first) == 200 && uses(clover) && ask(clover) == 403);
  }
  {
    // It was made in the hold and used once the hotspot had closed, or after the next hold.
    for (const uint32_t then : {0u, 2u}) {
      board::blank();
      Board clover;
      const string first = code(clover);
      clover.hold(1);
      assert(code(clover) == first);
      clover.hold(then);
      assert(join(clover, first) == 200 && uses(clover));
      clover.hold(1);
      assert(ask(clover) == 403);
    }
  }
  {
    // The answer was lost, and a new code was made before the phone used its token. That code belongs to no hold,
    // so it stops with the first parent.
    board::blank();
    Board clover;
    clover.hold(1);
    assert(join(clover, code(clover)) == 200);
    const string token = clover.token;
    clover.now += Access::handoverMs;
    const string next = code(clover);
    assert(clover.known(token.c_str()).parent());
    assert(join(clover, next) == 403 && ask(clover) == 403);
  }
  {
    // The first phone came in by the USB console's code, so the hold still has its one.
    board::blank();
    Board clover;
    clover.hold(1);
    const string held = code(clover);
    assert(clover.access.setupCode(false, setup) && join(clover, setup) == 200 && uses(clover));
    assert(join(clover, held) == 200 && uses(clover));
    assert(join(clover, held) == 403 && ask(clover) == 403);
  }
  {
    // Starting over, or forgetting every phone, doesn't give a used hold back.
    board::blank();
    Board clover;
    clover.hold(1);
    assert(join(clover, code(clover)) == 200);
    const Who first = clover.known(string(clover.token).c_str());
    assert(first.parent() && clover.access.keepOnly(first.phone) && ask(clover) == 403);
    clover.hold(2);
    const string held = code(clover);
    assert(clover.access.keepOnly(first.phone) && join(clover, held) == 403);
    const string next = code(clover);
    assert(join(clover, next) == 200 && uses(clover) && ask(clover) == 403);
    assert(clover.access.forget());
    assert(join(clover, code(clover)) == 200 && uses(clover) && ask(clover) == 403);
  }
}

// A new parent's way in when no phone is left, or for the first one
void handoverTests() {
  board::blank();
  const Who nobody;
  const auto body = [](const string& code) { return "{\"code\":\"" + code + "\",\"name\":\"Wren's new phone\"}"; };
  const auto ask = [&](Board& clover) {
    clover.hotspot = true;
    const int status = clover.post("handover", "{}", nobody);
    clover.hotspot = false;
    return status;
  };
  {
    // The first phone, and nobody has to touch the button.
    Board clover;
    assert(ask(clover) == 200 && clover.says("#join=") && clover.says("\"left\":600"));
    const string code = clover.member("code");
    assert(code.size() == Access::codeDigits && clover.says(("http://clover.local/#join=" + code + "\"").c_str()));
    clover.now += 1000;
    assert(ask(clover) == 200 && clover.member("code") == code && clover.member("left") == "599");
    // It isn't the USB console's code.
    Access::Code setup;
    assert(clover.access.setupCode(false, setup) && code != setup);
    assert(clover.post("join", body(code), nobody) == 200);
    // The reply may be lost. The same code works until the phone has used its token.
    assert(clover.post("join", body(code), nobody) == 200);
    const string token = clover.token;
    const Who who = clover.known(token.c_str());
    assert(who.parent() && who.person == 1);
    assert(clover.post("join", body(code), nobody) != 200);
    assert(ask(clover) == 403 && clover.says("\"hold_button\""));

    // One phone in. A hold lets in another, and changes nothing else.
    assert(clover.save(create(a, R"("kind":"note","note":"hello")"), who) == "saved");
    clover.hold(1);
    assert(ask(clover) == 200);
    const string next = clover.member("code");
    assert(next != code && clover.post("join", body(code), nobody) == 403);
    assert(clover.post("join", body(next), nobody) == 200);
    const string other = clover.token;
    assert(clover.post("join", body(next), nobody) == 200 && clover.token != other);  // The lost answer again
    const string second = clover.token;
    assert(!clover.known(other.c_str()).parent() && clover.known(second.c_str()).parent() && clover.known(token.c_str()).parent());
    assert(clover.get("entries", clover.known(second.c_str())) == 200 && clover.says("hello"));
    // That hold is used up. The next one isn't.
    assert(clover.post("join", body(next), nobody) == 403);
    assert(ask(clover) == 403 && clover.says("already used"));
    clover.hold(2);
    assert(ask(clover) == 200 && clover.member("code") != next);
    // The time runs out.
    const string late = clover.member("code");
    clover.now += Access::handoverMs;
    assert(clover.post("join", body(late), nobody) == 403);
    assert(ask(clover) == 200 && clover.member("code") != late);
    // A hold after that has its own code, and ends the last.
    const string old = clover.member("code");
    clover.hold(3);
    assert(ask(clover) == 200 && clover.member("code") != old && clover.post("join", body(old), nobody) == 403);
  }
  handoverHoldTests(ask, body);
  {
    // A code made with no hold stops when Clover has a family.
    board::blank();
    Board clover;
    assert(ask(clover) == 200);
    const string code = clover.member("code");
    Access::Code setup;
    assert(clover.access.setupCode(false, setup) && clover.post("join", body(setup), nobody) == 200);
    assert(clover.known(string(clover.token).c_str()).parent());
    assert(clover.post("join", body(code), nobody) == 403);
  }
  {
    // Every phone lost
    board::blank();
    {
      Board clover;
      assert(clover.save(create(a, R"("kind":"note","note":"hello")"), {Role::Parent, 0, 1}) == "saved");
    }
    Board clover;
    assert(clover.access.state(true) == Access::State::Recovery);
    assert(clover.post("join", body("12345678"), nobody) == 403 && clover.says("10 seconds"));
    assert(ask(clover) == 403);
    clover.hold(1);
    assert(ask(clover) == 200);
    const string code = clover.member("code");
    // Guesses run out, and don't spoil the code.
    const string wrong = code == "12345678" ? "12345679" : "12345678";
    for (int i = 0; i < 5; ++i) assert(clover.post("join", body(wrong), nobody) == 403);
    assert(clover.post("join", body(code), nobody) == 429);
    clover.now += 60000;
    // The hotspot may have closed by now.
    clover.hold(0);
    assert(clover.post("join", body(code), nobody) == 200);
    const Who who = clover.known(string(clover.token).c_str());
    assert(who.parent() && clover.get("entries", who) == 200 && clover.says("hello"));
    assert(clover.access.state(true) == Access::State::Claimed);
  }
  {
    // A code doesn't outlive a restart.
    board::blank();
    string code;
    {
      Board clover;
      clover.hold(1);
      assert(ask(clover) == 200);
      code = clover.member("code");
    }
    Board clover;
    assert(clover.post("join", body(code), nobody) == 403);
  }
  {
    // With all 16 places taken, there's still one for this.
    board::blank();
    Board clover;
    Access::Token token;
    Who who;
    for (int i = 0; i < Access::maxPhones; ++i) {
      Access::Grant grant;
      grant.role = Role::Parent;
      grant.person = 1;
      snprintf(grant.name, sizeof grant.name, "Phone %d", i);
      assert(clover.access.add(grant, start, token, who) == Access::Outcome::Done);
      assert(clover.known(token).parent());
    }
    assert(clover.access.add({}, start, token, who) != Access::Outcome::Done);
    clover.hold(1);
    assert(ask(clover) == 200);
    assert(clover.post("join", body(clover.member("code")), nobody) == 200);
    const string kept = clover.token;
    assert(clover.known(kept.c_str()).parent() && clover.get("access") == 200 && clover.says("Wren's new phone"));
    clover.hold(2);
    assert(ask(clover) == 200);
    assert(clover.post("join", body(clover.member("code")), nobody) == 409);
    // It's kept like the others.
    Access again;
    again.begin();
    assert(again.who(kept.c_str(), 1, start).parent());
  }
}

// What a program on the USB cable gets, such as the install page: the API's own answers, without a phone.
void cableTests() {
  board::blank();
  Board clover;
  assert(clover.cable("hello") == 200 && clover.says(R"("claimed":false)") && clover.says(R"("state":"ready")"));
  assert(clover.cable("wifi") == 200 && clover.says(R"("network":null)"));
  assert(clover.cable("wifi/networks") == 200 && clover.says(R"("scanning":true)"));
  assert(clover.cable(R"(wifi {"ssid":"Attic","password":"short"})") == 400);
  Ssid ssid;
  WifiPassword password;
  assert(!clover.wifi.takeJoin(ssid, password));
  assert(clover.cable(R"(wifi {"ssid":"Attic","password":" two words "})") == 200);
  assert(clover.wifi.takeJoin(ssid, password) && strcmp(ssid, "Attic") == 0 && strcmp(password, " two words ") == 0);
  assert(clover.cable(R"(lights/cue {"flower":"left","colour":[0,200,0,0],"seconds":10})") == 200);
  assert(clover.scenes.view(clover.now).flower[0].cue && !clover.scenes.view(clover.now).flower[1].cue);
  assert(!clover.api.takeRestart(clover.now + 60000) && clover.cable("restart {}") == 200);
  assert(clover.api.takeRestart(clover.now + Api::replyMs));

  // Nothing of the family's, and nothing that would wait for the log
  for (const char* line : {"now", "entries", "changes", R"(changes {"changes":[]})", "erase {}", "access", "settings",
                           "health", "", "handover {}", "restart", "a-route-with-a-very-long-name", "\xff\xfe"}) {
    assert(clover.cable(line) == 404);
  }
  assert(clover.cable("wifi {") == 400 && clover.cable("wifi []") == 400 && clover.cable("wifi home") == 400);

  // The code for the first phone, and only for that one
  assert(clover.cable("code") == 200);
  const string code = clover.member("code");
  assert(code.size() == 8 && clover.member("link") == "http://clover.local/#join=" + code);
  assert(clover.post("join", R"({"code":")" + code + R"(","name":"Wren's phone"})", {}) == 200);
  const string phone = clover.token;
  assert(clover.known(phone.c_str()).parent());
  assert(clover.cable("code") == 409 && clover.says("joined"));
}

// What a board is told about itself: checked, stored whole, and in force after a restart
void toldTests() {
  const char* const told = "nvs:clover/device";
  const string lamps = R"("plates":[1,6,1,6],"byteOrder":"GRB","milliampsPerChannel":20,"capMilliamps":120)";
  board::blank();
  {
    Board clover;
    // The build's, until it's told
    assert(clover.cable("device") == 200 && clover.says(R"("plates":[1,6,1,6],"byteOrder":"GRBW")"));
    assert(clover.says(R"("hostname":"clover")") && clover.says(R"("quietHours":"19:00-07:00")"));
    assert(clover.says(R"("darkLux":5,"lightLux":15,"temperatureOffsetC":0)") && clover.says(R"("nightLimitPercent":7)"));
    assert(clover.says(R"("lightsKnown":true,"restart":false)") && !board::nvs.count(told));

    const string all = "device {\"lights\":{" + lamps + R"(,"nightLimitPercent":5},)"
                       R"("room":{"darkLux":2.5,"lightLux":20,"temperatureOffsetC":-1.5},)"
                       R"("time":{"timezone":"GMT0BST,M3.5.0/1,M10.5.0","quietHours":"20:30-06:15"},)"
                       R"("network":{"hostname":"nursery","hotspotName":"Our \"Clover\"","hotspotPassword":"fern \\ wren"}})";
    assert(clover.cable(all) == 200 && clover.says(lamps.c_str()) && clover.says(R"("restart":true)"));
    assert(clover.says(R"("timezone":"GMT0BST,M3.5.0/1,M10.5.0","quietHours":"20:30-06:15")"));
    // Its lights and names wait for a restart. The rest is in force: a parent could change it in the app too.
    assert(strcmp(clover.fittings.values().lights.byteOrder, "GRBW") == 0);
    assert(strcmp(clover.fittings.values().hostname, "clover") == 0);
    assert(clover.settings.values()[Setting::DarkLux] == 25 && clover.settings.values()[Setting::NightLimitPercent] == 5);
    assert(clover.settings.values()[Setting::TemperatureOffsetC] == -15);
  }
  {
    Board clover;
    const Fittings::Values& own = clover.fittings.values();
    assert(own.lightsTold && strcmp(own.lights.byteOrder, "GRB") == 0 && own.lights.capMilliamps == 120);
    assert(strcmp(own.hostname, "nursery") == 0 && strcmp(own.hotspotName, "Our \"Clover\"") == 0);
    assert(strcmp(own.hotspotPassword, "fern \\ wren") == 0);
    assert(clover.cable("device") == 200 && clover.says(R"("restart":false)"));
    assert(clover.cable("code") == 200 && clover.member("link").rfind("http://nursery.local/#join=", 0) == 0);
    // Only what's sent changes. To have no lights is something to be told too, and null is the build's again.
    assert(clover.cable(R"(device {"lights":{"plates":[]}})") == 200);
    assert(clover.says(R"("plates":[],"byteOrder":"GRB")") && clover.says(R"("lightsKnown":true)"));
    assert(clover.says(R"("hostname":"nursery")"));
    assert(clover.cable(R"(device {"lights":null})") == 200 && clover.says(R"("plates":[1,6,1,6],"byteOrder":"GRBW")"));
    assert(clover.says(R"("nightLimitPercent":5)"));
  }

  // Each of these is refused, and the good value beside it isn't stored either.
  board::blank();
  Board clover;
  const string good = R"(device {"lights":{"capMilliamps":60)";
  for (const char* wrong : {
           R"("plates":[1,6,1,6,1])", R"("plates":[7,8])", R"("plates":[0,6])", R"("plates":[1.5])", R"("plates":"4")",
           R"("byteOrder":"GRBG")", R"("byteOrder":"RG")", R"("byteOrder":"RGBWW")", R"("byteOrder":"grb")",
           R"("byteOrder":"GRB ")", R"("byteOrder":"RGW")", R"("milliampsPerChannel":9)", R"("milliampsPerChannel":61)",
           R"("capMilliamps":151)", R"("capMilliamps":19)", R"("capMilliamps":-1)", R"("capMilliamps":"150")",
           R"("nightLimitPercent":8)", R"("nightLimitPercent":0)", R"("brightness":100)",
       }) {
    assert(clover.cable(good + "," + wrong + "}}") == 400);
  }
  for (const char* wrong : {
           R"("network":{"hostname":""})", R"("network":{"hostname":"-clover"})", R"("network":{"hostname":"clover-"})",
           R"("network":{"hostname":"Clover"})", R"("network":{"hostname":"a.b"})",
           R"("network":{"hostname":"abcdefghijklmnopqrstuvwxyz012345"})", R"("network":{"hotspotName":""})",
           R"("network":{"hotspotName":"Clöver"})", R"("network":{"hotspotPassword":"seven77"})",
           R"("network":{"hotspotPassword":null})", R"("network":{"wifi":"Home"})", R"("network":null)", R"("lights":[])",
           R"("room":{"darkLux":15})", R"("room":{"lightLux":1000.5})", R"("room":{"temperatureOffsetC":10.1})",
           R"("time":{"timezone":"London"})",
           R"("time":{"quietHours":"24:00-07:00"})", R"("time":{"quietHours":"19:00 07:00"})",
           R"("time":{"quietHours":"19:60-07:00"})", R"("garden":{"gnomes":7})",
       }) {
    assert(clover.cable(good + "}," + wrong + "}") == 400);
  }
  assert(!board::nvs.count(told) && !clover.fittings.waiting());

  // What flash holds is checked again. One bad value costs only itself, and the console says so.
  board::nvs[told] = R"({"lights":{"plates":[14],"byteOrder":"GRB","milliampsPerChannel":1,)"
                     R"("capMilliamps":900},"network":{"hostname":"nursery","port":80}})";
  Board mended;
  const Fittings::Values& own = mended.fittings.values();
  assert(own.lights.plateCount == 1 && own.lights.ledsOnPlate[0] == 14 && strcmp(own.lights.byteOrder, "GRB") == 0);
  assert(own.lights.milliampsPerChannel == 18 && own.lights.capMilliamps == 150 && strcmp(own.hostname, "nursery") == 0);
  for (const char* name : {"lights.milliampsPerChannel", "lights.capMilliamps", "network.port"}) {
    assert(mended.said.text.find(name) != string::npos);
  }
  board::nvs[told] = R"({"lights":{"plates":[)";
  Board fresh;
  assert(!fresh.fittings.values().lightsTold && fresh.fittings.values().lights.plateCount == 4);
  assert(fresh.said.text.find("can't be read") != string::npos);
}

// The power goes at any moment while a board is told about its lights: it has the old ones or the new, whole.
void toldCutTests() {
  const string first = R"(device {"lights":{"plates":[7],"byteOrder":"GRB","milliampsPerChannel":20,"capMilliamps":60}})";
  const string second = R"(device {"lights":{"plates":[1,6],"byteOrder":"RGBW","milliampsPerChannel":15,"capMilliamps":90}})";
  int before = 0, after = 0;
  for (int cut = 0; cut < 4; ++cut) {
    for (int torn = 0; torn < 3; ++torn) {
      board::blank();
      {
        Board clover;
        assert(clover.cable(first) == 200);
      }
      {
        Board clover;
        board::nvsOnChip = true;
        board::chip.cutAt = board::chip.operations + cut;
        board::chip.torn = torn;
        const int status = clover.cable(second);
        // It never says that something is stored when it isn't.
        assert(status == 200 || (status == 507 && !clover.fittings.waiting()));
      }
      board::power();
      Board clover;
      const lights::Fitted& own = clover.fittings.values().lights;
      const bool old = own.plateCount == 1 && strcmp(own.byteOrder, "GRB") == 0 && own.milliampsPerChannel == 20 &&
                       own.capMilliamps == 60;
      const bool young = own.plateCount == 2 && strcmp(own.byteOrder, "RGBW") == 0 && own.milliampsPerChannel == 15 &&
                         own.capMilliamps == 90;
      assert(old != young);
      before += old;
      after += young;
    }
  }
  assert(before && after);
}

int main() {
  joinTests();
  phoneTests();
  approvalTests();
  helperTests();
  endingTests();
  guessTests();
  keyTests();
  switchTests();
  zoneTests();
  repeatTests();
  undoneTests();
  assumedTests();
  conflictTests();
  clocklessTests();
  runningTests();
  twinTests();
  refusedTests();
  numberTests();
  kindTests();
  rawTests();
  pagingTests();
  aheadTests();
  fullTests();
  floodTests();
  damagedTests();
  restoreTests();
  droppedTests();
  startOverTests();
  strangeStartOverTests();
  formatTests();
  startOverCutTests();
  startOverFailTests();
  keptTests();
  restoreRunningTests();
  malformedTests();
  base64Tests();
  restoreLimitTests();
  settingsTests();
  lightsTests();
  feedingTests();
  roomTests();
  memoryTests();
  wifiRightTests();
  wifiTests();
  handoverTests();
  cableTests();
  toldTests();
  toldCutTests();
  puts("v2 API tests passed");
}
