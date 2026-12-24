// What each /api/v2 route does. Knows nothing of sockets, so tests call it directly. docs/v2/api.md
// describes every route.
//
// Only the web server's task calls it, besides cable(). It never touches the main loop's objects, besides
// those with a lock of their own: it reads what the loop publishes in StateStore and WifiBox, changes the
// flowers' scenes, and leaves a phone's time, a new network or a restart in a small locked box for the loop
// to take.
#pragma once
#include <mutex>
#include <utility>
#include "../core/StateStore.h"
#include "../lights/Scenes.h"
#include "../net/WifiBox.h"
#include "../store/CareLog.h"
#include "../store/Fittings.h"
#include "../store/RoomHistory.h"
#include "../store/Settings.h"
#include "../store/StoreTask.h"
#include "Access.h"
#include "Entries.h"
#include "Json.h"

namespace clover {

struct ApiRequest {
  bool post = false;
  const char* path = "";  // After /api/v2/, without the query
  const char* query = "";
  Json body;
  Who who;
  bool bearer = false;    // It showed a key, right or wrong: not Clover's own page
  bool hotspot = false;   // It came in over the setup hotspot, by the connection's own two ends.
  uint32_t now = 0;       // millis()
};

class Api {
 public:
  static constexpr uint8_t maxChanges = 50;
  static constexpr uint32_t scanEveryMs = 15000;  // At most this often, however often a page asks
  static constexpr uint32_t replyMs = 500;        // For the reply to leave before a restart
  static constexpr uint32_t eraseMs = 60000;  // For the second call that starts over
  static constexpr size_t pageBytes = 65536;  // A list ends its page once its reply is this long.

  Api(CareLog& log, RoomHistory& room, StoreTask& task, Flash& flash, StateStore& state, Access& access,
      Settings& settings, lights::Scenes& scenes, WifiBox& wifi, Fittings& fittings)
      : log_(log), room_(room), task_(task), flash_(flash), state_(state), access_(access), settings_(settings),
        scenes_(scenes), wifi_(wifi), fittings_(fittings) {}
  ~Api();
  Api(const Api&) = delete;

  bool begin();
  // Writes the reply's JSON and returns its HTTP status. `token` is filled when a phone is let in.
  int answer(const ApiRequest& request, JsonOut& out, Access::Token& token);
  // Whether this phone may ask for this route at all, so a body from one that may not is never read.
  // 200, or the refusal's status with the refusal written.
  int allow(const ApiRequest& request, JsonOut& out) const;
  // Whether this route answers with a sentence instead of JSON, refusals too. `path` may go on with a query.
  static bool speaks(const char* path);
  static constexpr const char* noKeySay = "There's no key in this. Add a header called Authorization, with your key in it.";
  static constexpr const char* notJsonSay = "Clover can't read this. Choose JSON as the request body, with a field called what.";

  // For the main loop: what a program at the other end of the USB cable asks, such as the install page. `line`
  // is a route, then the JSON to post to it, if any. The answer is one line of JSON:
  //   {"api":route,"reply":what the route answers,"status":its HTTP status}
  // Whoever holds the cable holds the board, so nobody is asked who they are. It has only routes that never
  // wait for the log or the files, and two of its own: device and code.
  void cable(const char* line, uint32_t now, Buffer& out);

  // Whether the family's log holds anything, or might: such a Clover is never up for claiming.
  bool hasEntries() const;
  // For the main loop: the last time a phone sent, once.
  bool takeClock(uint32_t& utc, uint32_t& at);
  // For the main loop: whether somebody asked for a restart, once, when the reply has had time to leave.
  bool takeRestart(uint32_t now);
  // For the main loop: whether somebody at the cable has seen this firmware work, once.
  bool takeKeep() { return std::exchange(keepAsked_, false); }

 private:
  struct Result {
    enum Word : uint8_t { Saved, Same, Conflict, Running, Refused, Unknown, Full, Skipped, Kept } word;
    FieldName field;
    uint64_t id;     // The change's own
    uint64_t shown;  // The entry to answer with: usually the same
    uint32_t seq;
    bool creating;
    uint32_t rev;  // Of a version from a backup
  };
  struct Found {
    uint32_t at;
    uint32_t seq;
    Record record;
  };
  static constexpr uint8_t maxRunning = 64;
  static constexpr uint16_t maxFound = 200;
  static constexpr uint32_t aheadSeconds = 3600;  // Later than this, an entry's phone had a wrong clock.
  static constexpr const char* fullSay = "Not saved. Clover's storage is full.";
  enum LastOf : uint8_t { LastFeed, LastDiaper, LastSleep, LastPump, lastCount };
  struct Talk;  // One tap or one question: web/Say.cpp
  // Everything large, in PSRAM: static memory and the task's stack are both small.
  struct Scratch {
    Draft now;     // The entry as it stands, being changed
    Draft base;    // As the phone last saw it
    Draft wanted;  // As the phone wants it
    Draft then;    // As it was in between
    Result results[maxChanges];
    Found found[maxFound];
    RoomPoint points[RoomHistory::readMax];
    uint64_t running[maxRunning];
    char text[1024];
    uint8_t record[recordMax + 16];  // A version from a backup, as the log would hold it
    Buffer held, given;              // Two versions being compared, or a change being written
  };

  template <typename Match>
  uint32_t newest(uint32_t limit, bool& more, Match match);

  int hello(const ApiRequest& request, JsonOut& out) const;
  int join(const ApiRequest& request, JsonOut& out, Access::Token& token);
  int phones(const ApiRequest& request, JsonOut& out) const;
  int letIn(const ApiRequest& request, JsonOut& out);
  int now(const ApiRequest& request, JsonOut& out);
  int doses(const ApiRequest& request, JsonOut& out);
  // What a family logs of these kinds, since then and newest first, in scratch_->found
  uint32_t newestSince(uint32_t wanted, uint32_t from);
  int shift(const ApiRequest& request, JsonOut& out);
  int changes(const ApiRequest& request, JsonOut& out);
  int save(const ApiRequest& request, JsonOut& out);
  int tap(const ApiRequest& request, JsonOut& out);
  int say(const ApiRequest& request, JsonOut& out);
  int restore(const ApiRequest& request, JsonOut& out);
  // Whether the log can take this list, or anything. 200, or the refusal's status with the refusal written.
  int allowBatch(const ApiRequest& request, const Json& list, JsonOut& out) const;
  int allowWriting(const ApiRequest& request, JsonOut& out) const;
  int commit(const ApiRequest& request, JsonOut& out);
  int entries(const ApiRequest& request, JsonOut& out);
  int history(uint64_t id, const ApiRequest& request, JsonOut& out);
  int roomHistory(const ApiRequest& request, JsonOut& out);
  int settings(JsonOut& out) const;
  int change(const ApiRequest& request, JsonOut& out);
  int health(const ApiRequest& request, JsonOut& out) const;
  int clock(const ApiRequest& request, JsonOut& out);
  int wifi(JsonOut& out) const;
  int networks(const ApiRequest& request, JsonOut& out);
  int useNetwork(const ApiRequest& request, JsonOut& out);
  int handover(const ApiRequest& request, JsonOut& out);
  int restart(const ApiRequest& request, JsonOut& out);
  int keep(JsonOut& out);
  int erase(const ApiRequest& request, JsonOut& out);
  int lights(const ApiRequest& request, JsonOut& out);
  int cue(const ApiRequest& request, JsonOut& out);
  void writeLights(JsonOut& out, uint32_t now) const;
  int overCable(const ApiRequest& request, JsonOut& out);
  int device(JsonOut& out) const;
  int tell(const ApiRequest& request, JsonOut& out);
  int code(JsonOut& out) const;
  void writeCode(JsonOut& out, const char* code) const;
  // 200, or why the family's log can't be used, with the refusal written
  int logReady(JsonOut& out) const;

  void apply(const Json& change, const ApiRequest& request, Result& result);
  void create(const Json& entry, const ApiRequest& request, Result& result);
  void keep(const Json& entry, const ApiRequest& request, Result& result);
  // Whether a later version in the same request ends or removes this running one
  bool endsLater(const Json& entry, const Draft& running);
  // Whether another person or child, staged ones too, has this one's number
  bool numberTaken(const Record& record, const Result& now) const;
  // The running entry that this one can't run beside, or 0.
  uint64_t runningBeside(const Draft& entry) const;
  static uint8_t mostRunning(const Who& who);
  bool addRunning(uint64_t id, uint8_t most = maxRunning);
  void dropEnded();  // From the running list, as this batch has them
  uint32_t nextNumber(uint8_t kind) const;
  // What `body` says a phone may do, over what `grant` has. Null, or what's wrong with it.
  const char* readGrant(const Json& body, uint32_t utc, Access::Grant& grant);
  bool isPerson(uint8_t number);
  // Whether a phone that isn't a parent's may still see all of this entry, and change it
  static bool own(const Record& record, const Who& who, uint32_t utc);
  void digest(uint32_t now);
  uint32_t utc(uint32_t now) const;
  int8_t zoneAt(uint32_t utc) const;  // In quarters of an hour

  CareLog& log_;
  RoomHistory& room_;
  StoreTask& task_;
  Flash& flash_;
  StateStore& state_;
  Access& access_;
  Settings& settings_;
  lights::Scenes& scenes_;
  WifiBox& wifi_;
  Fittings& fittings_;
  Scratch* scratch_ = nullptr;

  // What `now` needs from the whole log, worked out again only after something was saved.
  bool digested_ = false;
  uint32_t digestSeq_ = 0;
  bool digestTimed_ = false;    // The time was known.
  uint32_t digestUntil_ = 0;    // When an entry that was too far ahead stops being so
  uint8_t runningCount_ = 0;
  uint64_t last_[lastCount] = {};
  uint64_t lastOf_[maxChildren][LastPump] = {};  // Each child's own feed, diaper and sleep
  uint32_t numbers_[2] = {};  // The next person's and child's, while a batch is being saved

  Access::Token eraseToken_ = "";  // For the second call, from this phone only
  uint32_t erasePhone_ = 0;
  uint32_t eraseAt_ = 0;

  std::mutex clockLock_;
  bool clockWaiting_ = false;
  uint32_t clockUtc_ = 0;
  uint32_t clockAt_ = 0;
  bool restartWaiting_ = false;
  uint32_t restartAt_ = 0;
  bool keepAsked_ = false;  // The main loop's own: it answers the cable.
};

int apiError(JsonOut& out, int status, const char* code, const char* say);
uint32_t queryNumber(const char* query, const char* name, uint32_t otherwise);
// The decoded value, or false if it isn't there or doesn't fit.
bool queryText(const char* query, const char* name, char* out, size_t size);

}  // namespace clover
