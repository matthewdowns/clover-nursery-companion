#include "Bench.h"
#include <stdarg.h>
#include <stdio.h>
#include <string.h>
#include "Device.h"

namespace clover {

using lights::Frame;
using lights::Rgbw;

namespace {

constexpr uint32_t second = 1000, minute = 60 * second;

constexpr const char* oneColour = "The fuse may never trip on one colour. Unplug if a flower gets too warm.";

const BenchRun runs[] = {
    {"fuse", "every LED fully on, far past the fuse's limit",
     "Pass: the lights went out by themselves while this console kept counting.\n"
     "If they were still on when the time ran out, the fuse has FAILED.\n"
     "Unplug for a few minutes, plug in again and run cap: they must light again.",
     minute, BenchRun::Lights::All, false},
    {"red", "red fully on", oneColour, 10 * minute, BenchRun::Lights::Red, false},
    {"green", "green fully on", oneColour, 10 * minute, BenchRun::Lights::Green, false},
    {"blue", "blue fully on", oneColour, 10 * minute, BenchRun::Lights::Blue, false},
    {"white", "white fully on", oneColour, 10 * minute, BenchRun::Lights::White, false},
    {"cap", "steady at the normal cap, for the heat check",
     "Pass: after an hour the skin is at 45 C or less, and no longer rising.", 75 * minute, BenchRun::Lights::Cap, false},
    {"supply", "steady at the normal cap, with heavy Wi-Fi traffic",
     "This reading misses short dips. The oscilloscope decides: never below 4.75 V.", 10 * minute,
     BenchRun::Lights::Cap, true},
};

constexpr const char* warning =
    "\n*** CLOVER BENCH TEST. NOT THE NORMAL FIRMWARE. ***\n"
    "It can force the lights past their safe limit. Stay with it, and never leave it on a Clover in use.\n"
    "Go back with: python3 tools/v2.py upload\n";

const char* linkName(Link link) {
  switch (link) {
    case Link::On24: return "joined on 2.4 GHz";
    case Link::On5: return "joined on 5 GHz";
    case Link::None: break;
  }
  return "not joined";
}

}  // namespace

const BenchRun* Bench::find(const char* name) {
  for (const BenchRun& run : runs) {
    if (strcmp(run.name, name) == 0) return &run;
  }
  return nullptr;
}

Frame Bench::frameFor(BenchRun::Lights which) {
  constexpr bool hasWhite = device::channelCount == 4;
  const uint8_t white = hasWhite ? 255 : 0;
  if (which == BenchRun::Lights::Cap) {
    // Through the normal firmware's own pipeline, so this is its real cap.
    const lights::Layout layout {device::plateCount, device::ledsOnPlate, device::ledCount, hasWhite,
                                 device::milliampsPerChannel, device::capMilliamps, device::nightLimitPercent};
    Rgbw plates[lights::maxPlates];
    for (Rgbw& plate : plates) plate = {255, 255, 255, white};
    return lights::render(plates, layout, {device::capMilliamps, false}).frame;
  }
  Rgbw led;
  switch (which) {
    case BenchRun::Lights::Red: led.r = 255; break;
    case BenchRun::Lights::Green: led.g = 255; break;
    case BenchRun::Lights::Blue: led.b = 255; break;
    case BenchRun::Lights::White: led.w = white; break;
    case BenchRun::Lights::All: led = {255, 255, 255, white}; break;
    case BenchRun::Lights::Cap: break;
  }
  Frame frame;
  frame.count = device::ledCount;
  for (uint8_t i = 0; i < frame.count; ++i) frame.led[i] = led;
  return frame;
}

void Bench::say(const char* format, ...) {
  char text[320];
  va_list args;
  va_start(args, format);
  vsnprintf(text, sizeof text, format, args);
  va_end(args);
  board_.say(text);
}

void Bench::begin(const char* resetReason, uint32_t now) {
  reset_ = resetReason;
  dark(now);
  greet();
}

void Bench::greet() {
  board_.say(warning);
  say("Last reset: %s.%s\n", reset_, strcmp(reset_, "brownout") == 0 ? " THE SUPPLY FELL TOO LOW. That is a failed check." : "");
  if (!run_) board_.say("The lights are dark. Nothing starts until you type it. Type help.\n");
}

void Bench::help() {
  board_.say(warning);
  board_.say("  help\n  status      supply voltage now and the lowest seen, Wi-Fi, last reset\n");
  for (const BenchRun& run : runs) {
    say("  %-10s  %s, %lu min at most\n", run.name, run.what, (unsigned long)(run.limitMs / minute));
  }
  board_.say("  off         lights off\n  band 5      use 5 GHz Wi-Fi only. Also: band 2.4, band auto\n"
             "Each run asks for yes first. Press Enter to stop it. The Boot button stops it too.\n");
}

void Bench::status() {
  say("Bench test, not the normal firmware. Last reset: %s.\n", reset_);
  if (supply_.state() == Supply::Unmeasured) {
    board_.say("Supply: not measured. Check the two resistors on D0.\n");
  } else {
    say("Supply: %.2f V, lowest %.2f V since it started\n", supply_.millivolts() / 1000.0, supply_.lowest() / 1000.0);
  }
  say("Home Wi-Fi: %s\nThe lights are dark.\n", linkName(board_.link()));
}

void Bench::dark(uint32_t now) {
  sentAt_ = now;
  Frame frame;
  frame.count = device::ledCount;
  if (!board_.show(frame)) board_.say("The lights didn't take the command to go dark. UNPLUG IT if they are on.\n");
}

void Bench::sample(uint16_t pinMv, uint32_t now) {
  supply_.sample(pinMv, now, run_);
  if (run_) during_.sample(pinMv, now, true);
}

void Bench::key(From from, char c, uint32_t now) {
  Line& line = lines_[uint8_t(from)];
  // Enter can arrive as two characters. The second must not stop the run the first one started.
  const bool pair = c == '\n' && line.afterReturn;
  line.afterReturn = c == '\r';
  if (pair) return;
  if (run_) {
    stop("a key was pressed", now);
    dropping_ = true;
    return;
  }
  if (dropping_ && now - stoppedAt_ < quietMs) return;
  dropping_ = false;
  if (c == '\r' || c == '\n') {
    const bool whole = line.length < sizeof line.text;
    if (whole) line.text[line.length] = '\0';
    line.length = 0;
    if (whole) {
      command(from, line.text, now);
    } else {
      asked_ = nullptr;
      board_.say("That line is too long. Type help.\n");
    }
  } else if (line.length < sizeof line.text) {
    line.text[line.length++] = c;  // A full buffer marks the line as too long.
  }
}

void Bench::command(From from, char* line, uint32_t now) {
  while (*line == ' ') ++line;
  for (char* end = line + strlen(line); end > line && end[-1] == ' ';) *--end = '\0';
  if (!*line) return;

  const BenchRun* asked = asked_;
  asked_ = nullptr;
  if (strcmp(line, "yes") == 0) {
    if (asked && askedFrom_ == from && now - askedAt_ < confirmMs) {
      start(*asked, from, now);
    } else {
      board_.say("Nothing to confirm. Type a run first, such as cap.\n");
    }
    return;
  }
  if (asked) say("%s not started.\n", asked->name);

  if (const BenchRun* run = find(line)) {
    ask(*run, from, now);
  } else if (strcmp(line, "help") == 0) {
    help();
  } else if (strcmp(line, "status") == 0) {
    status();
  } else if (strcmp(line, "off") == 0) {
    dark(now);
    board_.say("The lights are off.\n");
  } else if (strcmp(line, "band 5") == 0 || strcmp(line, "band 2.4") == 0 || strcmp(line, "band auto") == 0) {
    board_.say("Changing the Wi-Fi band. A console over Wi-Fi closes: open it again in a few seconds.\n");
    board_.band(line[5] == '5' ? Link::On5 : line[5] == '2' ? Link::On24 : Link::None);
  } else if (!asked || strcmp(line, "no") != 0) {
    say("Unknown command \"%s\". Type help.\n", line);
  }
}

bool Bench::canRun(const BenchRun& run) {
  if (run.lights == BenchRun::Lights::White && device::channelCount != 4) {
    board_.say("These LEDs have no white.\n");
    return false;
  }
  if (run.traffic && board_.link() == Link::None) {
    board_.say("This run needs your home Wi-Fi, and it isn't joined. Save it with the normal firmware first.\n");
    return false;
  }
  return true;
}

void Bench::ask(const BenchRun& run, From from, uint32_t now) {
  if (!canRun(run)) return;
  asked_ = &run;
  askedFrom_ = from;
  askedAt_ = now;
  say("%s: %s. About %u mA for the lights. It stops by itself after %lu min.\n", run.name, run.what,
      lights::estimateMilliamps(frameFor(run.lights), device::milliampsPerChannel),
      (unsigned long)(run.limitMs / minute));
  if (run.traffic) {
    say("Wi-Fi: %s.%s\n", linkName(board_.link()),
        board_.link() == Link::On5 ? "" : " The 5 GHz check needs band 5 first.");
  }
  say("Stay with it. Type yes within %lu s to start.\n", (unsigned long)(confirmMs / second));
}

void Bench::start(const BenchRun& run, From from, uint32_t now) {
  if (!canRun(run)) return;
  if (!board_.show(frameFor(run.lights))) {
    dark(now);
    board_.say("The LED output isn't working. Not started.\n");
    return;
  }
  run_ = &run;
  runFrom_ = from;
  startedAt_ = reportedAt_ = sentAt_ = now;
  during_ = SupplyMonitor();
  startKilobytes_ = kilobytes_ = board_.sentKilobytes();
  say("%s started. Press Enter to stop.\n", run.name);
}

void Bench::stop(const char* why, uint32_t now) {
  if (!run_) return;
  const BenchRun& run = *run_;
  run_ = nullptr;
  stoppedAt_ = now;
  dark(now);
  const uint32_t ran = now - startedAt_;
  say("%s stopped after %lu s: %s. The lights are off.\n", run.name, (unsigned long)(ran / second), why);
  const uint16_t lowest = during_.lowest();
  if (lowest) {
    say("Lowest supply in this run: %.2f V%s\n", lowest / 1000.0, lowest < passMv ? ". BELOW 4.75 V" : "");
  } else {
    board_.say("The supply wasn't measured in this run.\n");
  }
  if (run.traffic) {
    const uint32_t seconds = ran / second;
    say("Wi-Fi sent about %lu KB a second.\n",
        (unsigned long)((board_.sentKilobytes() - startKilobytes_) / (seconds ? seconds : 1)));
  }
  say("%s\n", run.judge);
}

void Bench::wifiGone(uint32_t now) {
  lines_[uint8_t(From::Wifi)] = {};
  if (askedFrom_ == From::Wifi) asked_ = nullptr;
  if (runFrom_ == From::Wifi) stop("the Wi-Fi console closed", now);
}

void Bench::report(uint32_t now) {
  const uint32_t ran = now - startedAt_;
  char traffic[40] = "";
  if (run_->traffic) {
    const uint32_t total = board_.sentKilobytes();
    snprintf(traffic, sizeof traffic, ", Wi-Fi sent %lu KB", (unsigned long)(total - kilobytes_));
    kilobytes_ = total;
  }
  if (during_.lowest()) {
    say("%4lu s: %.2f V, lowest %.2f V%s, %lu s left\n", (unsigned long)(ran / second), during_.millivolts() / 1000.0,
        during_.lowest() / 1000.0, traffic, (unsigned long)((run_->limitMs - ran) / second));
  } else {
    say("%4lu s: supply not measured%s, %lu s left\n", (unsigned long)(ran / second), traffic,
        (unsigned long)((run_->limitMs - ran) / second));
  }
}

void Bench::tick(uint32_t now) {
  if (asked_ && now - askedAt_ >= confirmMs) {
    say("%s not started: no yes in time.\n", asked_->name);
    asked_ = nullptr;
  }
  if (!run_) {
    if (now - sentAt_ >= reportMs) dark(now);  // Again and again, so a corrupted frame can't leave an LED on.
    return;
  }
  if (now - startedAt_ >= run_->limitMs) {
    stop("time limit", now);
    return;
  }
  if (run_->traffic && board_.link() == Link::None) {
    stop("Wi-Fi was lost", now);
    return;
  }
  if (now - reportedAt_ < reportMs) return;
  reportedAt_ += reportMs;
  report(now);
  // The cap's frame is sent again, as the normal firmware does. The others are sent once, so lights
  // that a tripped fuse put out don't come back when it cools.
  if (run_->lights == BenchRun::Lights::Cap) {
    sentAt_ = now;
    if (!board_.show(frameFor(run_->lights))) stop("the LED output failed", now);
  }
}

}  // namespace clover
