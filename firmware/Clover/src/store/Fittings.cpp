#include "Fittings.h"
#include <Preferences.h>
#include <string.h>
#include "../Device.h"

namespace clover {

namespace {

constexpr const char* space = "clover";
constexpr const char* toldKey = "device";  // Everything told, in one value, so a power cut can't leave a mix
constexpr const char* madeKey = "password";
constexpr size_t toldMax = 512;

bool plain(const char* text, size_t least) {
  for (const char* p = text; *p; ++p) {
    if (*p < 0x20 || *p > 0x7E) return false;
  }
  return strlen(text) >= least;
}

// Lowercase letters, digits and inner hyphens
bool soundHostname(const char* name) {
  if (!plain(name, 1) || name[0] == '-' || name[strlen(name) - 1] == '-') return false;
  return strspn(name, "abcdefghijklmnopqrstuvwxyz0123456789-") == strlen(name);
}

// Each of R, G and B once, and W at most once
bool soundOrder(const char* order) {
  const size_t channels = strlen(order);
  if (channels < 3 || strspn(order, "RGBW") != channels) return false;
  for (const char* p = order; *p; ++p) {
    if (strchr(p + 1, *p)) return false;
  }
  return channels == 4 || !strchr(order, 'W');
}

bool readPlates(const Json& plates, lights::Fitted& to) {
  if (!plates.isArray()) return false;
  uint8_t count = 0, leds[lights::maxPlates] = {};
  int64_t total = 0;
  for (Json one = plates.first(); one.present(); one = one.next()) {
    int64_t number;
    if (count == lights::maxPlates || !one.number(number) || number < 1 || number > lights::maxLeds) return false;
    leds[count++] = uint8_t(number);
    total += number;
  }
  if (total > lights::maxLeds) return false;
  to.plateCount = count;
  memcpy(to.ledsOnPlate, leds, sizeof leds);
  return true;
}

bool readMilliamps(const Json& json, uint16_t least, uint16_t most, uint16_t& to) {
  int64_t number;
  if (!json.number(number) || number < least || number > most) return false;
  to = uint16_t(number);
  return true;
}

template <size_t size, typename Sound>
bool readText(const Json& json, char (&to)[size], Sound sound) {
  char text[size];
  if (!json.text(text, size) || !sound(text)) return false;
  memcpy(to, text, size);
  return true;
}

bool same(const Fittings::Values& a, const Fittings::Values& b) {
  return a.lights.plateCount == b.lights.plateCount &&
         memcmp(a.lights.ledsOnPlate, b.lights.ledsOnPlate, sizeof a.lights.ledsOnPlate) == 0 &&
         strcmp(a.lights.byteOrder, b.lights.byteOrder) == 0 &&
         a.lights.milliampsPerChannel == b.lights.milliampsPerChannel &&
         a.lights.capMilliamps == b.lights.capMilliamps && strcmp(a.hostname, b.hostname) == 0 &&
         strcmp(a.hotspotName, b.hotspotName) == 0 && strcmp(a.hotspotPassword, b.hotspotPassword) == 0;
}

}  // namespace

Fittings::Values Fittings::defaults() {
  static_assert(sizeof device::ledsOnPlate == sizeof Values().lights.ledsOnPlate, "one place for each plate");
  Values values;
  values.lights.plateCount = device::plateCount;
  memcpy(values.lights.ledsOnPlate, device::ledsOnPlate, sizeof values.lights.ledsOnPlate);
  snprintf(values.lights.byteOrder, sizeof values.lights.byteOrder, "%s", device::byteOrder);
  values.lights.milliampsPerChannel = device::milliampsPerChannel;
  values.lights.capMilliamps = device::capMilliamps;
  snprintf(values.hostname, sizeof values.hostname, "%s", device::hostname);
  snprintf(values.hotspotName, sizeof values.hotspotName, "%s", device::hotspotName);
  snprintf(values.hotspotPassword, sizeof values.hotspotPassword, "%s", device::hotspotPassword);
  return values;
}

bool Fittings::take(const char* section, const char* name, const Json& value, Values& values) {
  auto is = [&](const char* in, const char* what) { return strcmp(section, in) == 0 && strcmp(name, what) == 0; };
  if (is("lights", "plates")) {
    if (!readPlates(value, values.lights)) return false;
    values.lightsTold = true;
    return true;
  }
  if (is("lights", "byteOrder")) return readText(value, values.lights.byteOrder, soundOrder);
  if (is("lights", "milliampsPerChannel")) {
    return readMilliamps(value, leastChannelMilliamps, mostChannelMilliamps, values.lights.milliampsPerChannel);
  }
  if (is("lights", "capMilliamps")) {
    return readMilliamps(value, leastCapMilliamps, lights::ceilingMilliamps, values.lights.capMilliamps);
  }
  if (is("network", "hostname")) return readText(value, values.hostname, soundHostname);
  if (is("network", "hotspotName")) {
    return readText(value, values.hotspotName, [](const char* name) { return plain(name, 1); });
  }
  if (is("network", "hotspotPassword")) {
    return readText(value, values.hotspotPassword, [](const char* password) { return plain(password, 8); });
  }
  return false;
}

void Fittings::write(JsonOut& out, const lights::Fitted& lights) {
  out.key("plates").open('[');
  for (uint8_t p = 0; p < lights.plateCount; ++p) out.number(lights.ledsOnPlate[p]);
  out.close(']');
  out.key("byteOrder").text(lights.byteOrder);
  out.key("milliampsPerChannel").number(lights.milliampsPerChannel);
  out.key("capMilliamps").number(lights.capMilliamps);
}

void Fittings::begin(Print& log) {
  values_ = defaults();
  char told[toldMax] = "";
  Preferences flash;
  if (flash.begin(space, true)) {
    if (flash.isKey(toldKey)) flash.getString(toldKey, told, sizeof told);
    if (flash.isKey(madeKey)) flash.getString(madeKey, made_, sizeof made_);
    flash.end();
  }
  const Json device = Json::parse(told, strlen(told));
  if (told[0] && !device.isObject()) {
    log.println("What this Clover was told about itself can't be read. It uses the build's values.");
  }
  // Each is checked by itself, so one bad value costs only itself.
  for (Json section = device.first(); section.present(); section = section.next()) {
    char in[16] = "", name[24] = "";
    section.key(in, sizeof in);
    for (Json value = section.first(); value.present(); value = value.next()) {
      value.key(name, sizeof name);
      if (!take(in, name, value, values_)) {
        log.printf("The %s.%s in flash can't be right. Clover uses the build's.\n", in, name);
      }
    }
  }
  if (!plain(made_, 8)) made_[0] = '\0';
  if (!values_.hotspotPassword[0]) memcpy(values_.hotspotPassword, made_, sizeof made_);
  next_ = values_;
  const lights::Fitted& lights = values_.lights;
  if (lights.plateCount) {
    log.printf("Lights: %u plates, %s, %u mA for each channel, held to %u mA.\n", lights.plateCount, lights.byteOrder,
               lights.milliampsPerChannel, lights.capMilliamps);
  } else {
    log.println(values_.lightsTold ? "Lights: none." : "Lights: none. This Clover was never told of any.");
  }
}

void Fittings::makePassword(Print& log, uint32_t (*random)()) {
  if (values_.hotspotPassword[0]) return;
  static constexpr char letters[] = "abcdefghjkmnpqrstuvwxyz23456789";  // None that look alike
  char* end = made_;
  for (uint8_t i = 0; i < 12; ++i) {
    if (i && i % 4 == 0) *end++ = '-';
    *end++ = letters[random() % (sizeof letters - 1)];
  }
  *end = '\0';
  memcpy(values_.hotspotPassword, made_, sizeof made_);
  memcpy(next_.hotspotPassword, made_, sizeof made_);
  Preferences flash;
  const bool kept = flash.begin(space, false) && flash.putString(madeKey, made_) == strlen(made_);
  flash.end();
  log.printf("Made a password for the setup hotspot: %s. %s\n", made_,
             kept ? "Type hotspot to see it again." : "It couldn't be saved, so the next start makes another.");
}

bool Fittings::save(const Values& wanted) {
  const Values standard = defaults();
  Buffer text;
  JsonOut out(text);
  out.open('{');
  if (wanted.lightsTold) {
    out.key("lights").open('{');
    write(out, wanted.lights);
    out.close('}');
  }
  out.key("network").open('{');
  if (strcmp(wanted.hostname, standard.hostname) != 0) out.key("hostname").text(wanted.hostname);
  if (strcmp(wanted.hotspotName, standard.hotspotName) != 0) out.key("hotspotName").text(wanted.hotspotName);
  if (strcmp(wanted.hotspotPassword, standard.hotspotPassword) != 0 && strcmp(wanted.hotspotPassword, made_) != 0) {
    out.key("hotspotPassword").text(wanted.hotspotPassword);
  }
  out.close('}');
  out.close('}');
  text.append("", 1);
  if (!text.ok() || text.size() > toldMax) return false;
  Preferences flash;
  const bool kept = flash.begin(space, false) && flash.putString(toldKey, text.data()) == text.size() - 1;
  flash.end();
  if (!kept) return false;
  next_ = wanted;
  waiting_ = !same(next_, values_);
  return true;
}

}  // namespace clover
