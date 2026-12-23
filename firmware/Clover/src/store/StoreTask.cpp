#include "StoreTask.h"
#include <Arduino.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include "Kinds.h"
#include "Sides.h"
#include "VocSave.h"

namespace clover {

bool StoreTask::start() {
  // Above the main loop, so it isn't starved, and below the web server.
  return xTaskCreate(run, "store", stackBytes, this, 2, nullptr) == pdPASS;
}

void StoreTask::run(void* self) {
  while (true) vTaskDelay(pdMS_TO_TICKS(static_cast<StoreTask*>(self)->turn(millis())));
}

void StoreTask::format() {
  if (format_ == Format::None) format_ = Format::Asked;
}

bool StoreTask::takeFormatted(CareLog::Erased& result) {
  if (format_ != Format::Done) return false;
  result = formatted_;
  format_ = Format::None;
  return true;
}

uint32_t StoreTask::turn(uint32_t now) {
  if (format_ == Format::Asked) {
    std::lock_guard<std::mutex> hold(care_.lock());
    formatted_ = care_.erase();
    format_ = Format::Done;
    return 1;
  }
  if (saveAll_ && !saved_) {
    const BoardReport board = state_.board();
    if (care_.state() != CareLog::State::Erasing) room_.flush(board.time, now, true);
    saveVoc(board, now);
    saved_ = true;
  }
  if (saved_) return idleMs;
  if (care_.state() == CareLog::State::Loading) {
    std::lock_guard<std::mutex> hold(care_.lock());
    care_.loadSome();
    return 1;
  }
  if (!began_) {
    began_ = true;
    sampledAt_ = vocAt_ = now;
  }
  followFeeds(now);
  if (now - sampledAt_ >= RoomHistory::sampleEveryMs) {
    sampledAt_ = now;
    room_.sample(state_.snapshot(), state_.board().time, now);
  }
  if (now - vocAt_ >= VocSave::everyMs) {
    vocAt_ = now;
    saveVoc(state_.board(), now);
    return 1;
  }
  if (care_.state() == CareLog::State::Erasing) return erase(now);
  if (room_.flushDue(now) || (retry_ && now - triedAt_ >= retryMs)) {
    triedAt_ = now;
    retry_ = !room_.flush(state_.board().time, now, false);
    trimming_ = true;
    return 1;
  }
  if (trimming_) {
    trimming_ = room_.trim();
    if (!trimming_) makeSpace();
    return 1;
  }
  if (!measured_ || now - measuredAt_ >= measureEveryMs) {
    measured_ = true;
    measuredAt_ = now;
    if (flash_.ready()) {
      std::lock_guard<std::mutex> hold(flash_.lock());
      used_ = flash_.usedBytes();
    }
  }
  if (tendDue(now)) return tend(now);
  return idleMs;
}

// About 45 ms for each block that holds anything, and a rest after it. The room is still measured and the
// flowers still move.
uint32_t StoreTask::erase(uint32_t now) {
  if (!erasing_) {
    erasing_ = true;
    room_.forget();
    refused_ = retry_ = widened_ = measured_ = tending_ = tended_ = tendedInTime_ = false;
    tendRefusals_ = 0;
    trimming_ = true;
    feeding_ = 0;
    feedSeq_ = used_ = 0;
  }
  if (refused_ && now - triedAt_ < retryMs) return idleMs;
  std::lock_guard<std::mutex> hold(care_.lock());
  const CareLog::Erasing done = care_.eraseSome(forgetPhones_);
  refused_ = done == CareLog::Erasing::Refused;
  if (refused_) triedAt_ = now;
  if (done == CareLog::Erasing::Done) erasing_ = false;
  return done == CareLog::Erasing::Erased ? Flash::restMs : 1;
}

// Once after start-up, once more when the time can first be trusted, and then each day.
bool StoreTask::tendDue(uint32_t now) {
  if (care_.state() != CareLog::State::Ready || care_.readOnly() != CareLog::ReadOnly::No) return false;
  if (tending_) return !tendRefusals_ || now - tendAt_ >= retryMs;
  const bool trusted = state_.board().time.quality() >= TimeQuality::Clock;
  tending_ = !tended_ || (trusted && !tendedInTime_) || now - tendAt_ >= tendEveryMs;
  tendingInTime_ = trusted;
  return tending_;
}

uint32_t StoreTask::tend(uint32_t now) {
  // Files it passed without a time weren't looked at, so a time that comes meanwhile is for the next one.
  const uint32_t utc = tendingInTime_ ? state_.board().time.utc(now) : 0;
  std::lock_guard<std::mutex> hold(care_.lock());
  const CareLog::Tended done = care_.tendSome(utc, CareLog::writesPacked && kept_);
  if (done == CareLog::Tended::Refused) {
    tendAt_ = now;
    if (++tendRefusals_ < tendTries) return idleMs;
  } else if (done != CareLog::Tended::Done) {
    return done == CareLog::Tended::Worked ? Flash::restMs : 1;
  }
  tending_ = false;
  tended_ = true;
  tendedInTime_ = tendingInTime_;
  tendRefusals_ = 0;
  tendAt_ = now;
  measured_ = false;  // There may be more room now.
  return 1;
}

void StoreTask::followFeeds(uint32_t now) {
  if (care_.state() != CareLog::State::Ready) return;
  // Looked at again after each save. While a feed runs, each minute too, in case it was forgotten.
  if (feedSeq_ == care_.seq() && (!feeding_ || now - feedAt_ < feedEveryMs)) return;
  const TimeKeeper time = state_.board().time;
  const uint32_t utc = time.known() ? time.utc(now) : 0;
  uint8_t feeding = 0;
  std::lock_guard<std::mutex> hold(care_.lock());
  feedSeq_ = care_.seq();
  feedAt_ = now;
  care_.all([&](uint32_t, const Record& record) {
    if (!record.running() || record.removed()) return;
    uint8_t sides = 3;
    uint32_t from = record.at();
    Field field;
    Sides all;
    if (record.kind() == kinds::kindBreast) {
      if (record.find(fieldSides, field) && all.read(field, record.at()) && all.count) {
        const Sides::Side& last = all.side[all.count - 1];
        if (last.end) return;  // Between sides
        sides = last.right ? 2 : 1;
        from = last.at;
      }
    } else if (record.kind() != kinds::kindBottle && record.kind() != kinds::kindTube) {
      return;
    }
    if (utc && utc > from && utc - from > feedMostSeconds) return;
    feeding |= sides;
  });
  feeding_ = feeding;
}

// Family records come first: once they've used nearly all of their space, room history gives up
// most of its own.
void StoreTask::makeSpace() {
  if (widened_ || care_.state() != CareLog::State::Ready) return;
  {
    std::lock_guard<std::mutex> hold(care_.lock());
    if (!care_.shortOfFlash()) return;
  }
  room_.keepMonths(RoomHistory::monthsWhenFull);
  while (room_.trim()) {
  }
  std::lock_guard<std::mutex> hold(care_.lock());
  care_.widen();
  widened_ = true;
}

bool StoreTask::saveVoc(const BoardReport& board, uint32_t now) {
  if (!board.voc.usable || board.time.quality() < TimeQuality::Clock) return false;
  VocSave save;
  save.utc = board.time.utc(now);
  save.state = board.voc;
  return save.save();
}

}  // namespace clover
