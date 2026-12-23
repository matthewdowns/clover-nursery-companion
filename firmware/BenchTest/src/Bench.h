// The bench test's rules: dark until someone types a run and then "yes", dark again at the time limit
// or on any key. Pure logic: the sketch passes in keys, readings and the time, so host tests can drive it.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include "lights/Pipeline.h"
#include "power/SupplyMonitor.h"

namespace clover {

enum class From : uint8_t { Usb, Wifi };
enum class Link : uint8_t { None, On24, On5 };

// What the bench test needs from the board.
class BenchBoard {
 public:
  virtual void say(const char* text) = 0;  // To both consoles
  virtual bool show(const lights::Frame& frame) = 0;
  virtual Link link() = 0;  // To home Wi-Fi
  virtual void band(Link only) = 0;  // None lets the chip choose.
  virtual uint32_t sentKilobytes() = 0;  // Wi-Fi traffic since start

 protected:
  ~BenchBoard() = default;
};

struct BenchRun {
  enum class Lights : uint8_t { All, Red, Green, Blue, White, Cap };
  const char* name;
  const char* what;
  const char* judge;  // What to look for, said when it ends
  uint32_t limitMs;
  Lights lights;
  bool traffic;
};

class Bench {
 public:
  static constexpr uint32_t confirmMs = 30000;
  static constexpr uint32_t reportMs = 1000;
  static constexpr uint32_t quietMs = 300;  // After a key stops a run, the rest of that typing is dropped.
  static constexpr uint16_t passMv = 4750;  // The supply check's limit in docs/v2/wiring.md

  // fitted: the lights this board has, for as long as it runs
  Bench(BenchBoard& board, const lights::Fitted& fitted) : board_(board), fitted_(fitted) {}

  // Sends a dark frame first: LEDs hold their last colour through a restart of the chip.
  void begin(const char* resetReason, uint32_t now);
  void sample(uint16_t pinMv, uint32_t now);
  void key(From from, char c, uint32_t now);
  void tick(uint32_t now);
  void greet();
  // The Wi-Fi console has gone, so nobody there can stop a run it started.
  void wifiGone(uint32_t now);
  void stop(const char* why, uint32_t now);

  bool running() const { return run_; }
  bool traffic() const { return run_ && run_->traffic; }

  static const BenchRun* find(const char* name);
  lights::Frame frameFor(BenchRun::Lights lights) const;

 private:
  struct Line {
    char text[32];
    size_t length;
    bool afterReturn;
  };

  void say(const char* format, ...) __attribute__((format(printf, 2, 3)));
  void command(From from, char* line, uint32_t now);
  void ask(const BenchRun& run, From from, uint32_t now);
  void start(const BenchRun& run, From from, uint32_t now);
  bool canRun(const BenchRun& run);
  void dark(uint32_t now);
  void help();
  void status();
  void report(uint32_t now);

  BenchBoard& board_;
  const lights::Fitted& fitted_;
  const char* reset_ = "unknown";
  SupplyMonitor supply_;  // Since the start
  SupplyMonitor during_;  // This run only
  Line lines_[2] {};
  const BenchRun* asked_ = nullptr;
  From askedFrom_ = From::Usb;
  uint32_t askedAt_ = 0;
  const BenchRun* run_ = nullptr;
  From runFrom_ = From::Usb;
  uint32_t startedAt_ = 0;
  uint32_t reportedAt_ = 0;
  uint32_t sentAt_ = 0;  // The last frame
  uint32_t kilobytes_ = 0;
  uint32_t startKilobytes_ = 0;
  bool dropping_ = false;
  uint32_t stoppedAt_ = 0;
};

}  // namespace clover
