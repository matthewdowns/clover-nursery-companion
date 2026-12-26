#pragma once

#include <stdio.h>
#include <time.h>

#include "Timeline.h"

class CareCsv {
 public:
  CareCsv(void (*send)(const char*, size_t), const char* const* caregivers) : send_(send), caregivers_(caregivers) {}

  void header() {
    append("\xef\xbb\xbf" "record_id,timestamp_utc,event,feeding_type,breast_side,feeding_amount,feeding_unit,diaper_type,diaper_amount,notes,stool_color,stool_texture,stool_seediness,logged_by\r\n");
  }

  bool row(const CareEvent& event) {
    static constexpr const char* feeding[] = {"", "Breastfeeding", "Bottled breast milk", "Formula"};
    static constexpr const char* diaper[] = {"", "Wet (pee)", "Dirty (poo)", "Wet and dirty"};
    static constexpr const char* fullness[] = {"", "Light", "Medium", "Heavy"};
    static constexpr const char* sides[] = {"", "Left", "Right", "Both"};
    static constexpr const char* colors[] = {"", "Yellow", "Brown", "Green", "Orange", "Tan", "Black", "Red", "White or gray"};
    static constexpr const char* textures[] = {"", "Watery", "Loose or mushy", "Soft", "Formed", "Firm or hard", "Sticky or pasty"};
    static constexpr const char* seeds[] = {"", "No seeds seen", "Some seeds", "Many seeds"};
    static_assert(sizeof(colors) / sizeof(colors[0]) == stoolColorLimit + 1 &&
                  sizeof(textures) / sizeof(textures[0]) == stoolTextureLimit + 1 &&
                  sizeof(seeds) / sizeof(seeds[0]) == seedinessLimit + 1, "CSV labels must cover every saved stool detail.");
    char timestamp[21];
    tm utc{};
    const time_t seconds = event.epoch;
    if (!gmtime_r(&seconds, &utc) || !strftime(timestamp, sizeof(timestamp), "%Y-%m-%dT%H:%M:%SZ", &utc)) {
      return false;
    }
    const bool feed = event.kind == EventKind::Feed;
    const auto subtype = event.subtype <= 3 ? event.subtype : 0;
    const auto level = event.fullness <= 3 ? event.fullness : 0;
    char amount[12] = "";
    const char* unit = "";
    if (feed && event.quantity) {
      if (subtype == 1) {
        snprintf(amount, sizeof(amount), "%u", static_cast<unsigned>(event.quantity));
        unit = "minutes";
      } else {
        const unsigned tenths = bottleTenthsOfMl(event.quantity);
        snprintf(amount, sizeof(amount), "%u.%u", tenths / 10, tenths % 10);
        unit = "mL";
      }
    }
    char fields[130];
    snprintf(fields, sizeof(fields), "%lu,%s,%s,%s,%s,%s,%s,%s,%s,",
             static_cast<unsigned long>(event.id), timestamp, feed ? "Feed" : "Diaper change",
             feed ? feeding[subtype] : "", sides[event.side() <= 3 ? event.side() : 0], amount, unit, feed ? "" : diaper[subtype],
             feed ? "" : fullness[level]);
    append(fields);
    writeNote(event.notes);
    const bool dirty = !feed && subtype >= 2;
    add(',');
    if (dirty && event.stoolColor() <= stoolColorLimit) append(colors[event.stoolColor()]);
    add(',');
    if (dirty && event.stoolTexture() <= stoolTextureLimit) append(textures[event.stoolTexture()]);
    add(',');
    if (dirty && event.seediness() <= seedinessLimit) append(seeds[event.seediness()]);
    add(',');
    if (event.caregiver() && event.caregiver() <= caregiverLimit) append(caregivers_[event.caregiver()]);
    append("\r\n");
    return true;
  }

  void flush() {
    if (used_) send_(buffer_, used_);
    used_ = 0;
  }

 private:
  void (*send_)(const char*, size_t);
  const char* const* caregivers_;
  char buffer_[768];
  size_t used_ = 0;

  void add(char byte) {
    if (used_ == sizeof(buffer_)) flush();
    buffer_[used_++] = byte;
  }

  void append(const char* text) {
    for (; *text; ++text) add(*text);
  }

  void writeNote(const char* note) {
    add('"');
    const auto* first = reinterpret_cast<const unsigned char*>(note);
    while (*first && *first <= ' ') ++first;
    // Keep user-written notes out of spreadsheet formula evaluation.
    if (*note == '\t' || *note == '\r' || *note == '\n' ||
        *first == '=' || *first == '+' || *first == '-' || *first == '@') add('\'');
    for (; *note; ++note) {
      if (*note == '"') add('"');
      add(*note);
    }
    add('"');
  }
};
