#include "board.h"
#include <Arduino.h>
#include <Preferences.h>
#include <assert.h>
#include <esp_partition.h>
#include <esp_random.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <string.h>

namespace board {

Chip chip;
std::map<std::string, std::string> nvs;
bool nvsBroken = false;
bool nvsOnChip = false;
std::vector<uint8_t> crash;
int nvsWritesLeft = -1;
int nvsFailsOnce = 0;
long rests = 0;

static esp_partition_t storage = {0x610000, 464 * 4096, "littlefs"};
static esp_partition_t crashed = {0x7F0000, 0, "coredump"};
static uint32_t clock = 0;

static std::vector<uint8_t>& bytesOf(const esp_partition_t* partition) {
  return partition == &crashed ? crash : chip.bytes;
}

void power() {
  chip.operations = chip.failCount = 0;
  chip.cutAt = chip.failFrom = -1;
  chip.failReads.clear();
  chip.dead = false;
}

void blank(uint32_t blocks) {
  storage.size = blocks * 4096;
  chip.bytes.assign(storage.size, 0xFF);
  chip.torn = 0;
  power();
  nvs.clear();
  crash.clear();
  nvsBroken = nvsOnChip = false;
  nvsWritesLeft = -1;
  nvsFailsOnce = 0;
}

uint32_t random() {
  static uint32_t state = 77;
  return state = state * 1103515245u + 12345u;
}

void setMillis(uint32_t now) { clock = now; }

// How much of an operation of `size` bytes happens, and whether it's reported as done.
static size_t happens(size_t size, bool& done) {
  done = false;
  if (chip.dead) return 0;
  const long number = chip.operations++;
  const bool cut = number == chip.cutAt;
  const bool failed = chip.failFrom >= 0 && number >= chip.failFrom && number < chip.failFrom + chip.failCount;
  chip.dead = cut;
  done = !cut && !failed;
  return done || chip.torn == 2 ? size : chip.torn == 1 ? size / 2 : 0;
}

}  // namespace board

using board::chip;

const esp_partition_t* esp_partition_find_first(esp_partition_type_t, esp_partition_subtype_t, const char* label) {
  board::crashed.size = uint32_t(board::crash.size());
  if (strcmp(label, board::crashed.label) == 0 && board::crashed.size) return &board::crashed;
  return strcmp(label, board::storage.label) == 0 ? &board::storage : nullptr;
}

esp_err_t esp_partition_read(const esp_partition_t* partition, size_t at, void* out, size_t size) {
  const std::vector<uint8_t>& bytes = board::bytesOf(partition);
  assert(at + size <= bytes.size());
  if (chip.dead) return ESP_FAIL;
  for (size_t bad : chip.failReads) {
    if (bad >= at && bad < at + size) return ESP_FAIL;
  }
  memcpy(out, bytes.data() + at, size);
  return ESP_OK;
}

esp_err_t esp_partition_write(const esp_partition_t* partition, size_t at, const void* data, size_t size) {
  std::vector<uint8_t>& bytes = board::bytesOf(partition);
  assert(at + size <= bytes.size());
  bool done;
  const size_t count = board::happens(size, done);
  const uint8_t* from = static_cast<const uint8_t*>(data);
  for (size_t i = 0; i < count; ++i) {
    // Real flash can only clear bits, so a write that needs one set is a bug.
    assert(!done || (bytes[at + i] & from[i]) == from[i]);
    bytes[at + i] &= from[i];
  }
  return done ? ESP_OK : ESP_FAIL;
}

esp_err_t esp_partition_erase_range(const esp_partition_t* partition, size_t at, size_t size) {
  std::vector<uint8_t>& bytes = board::bytesOf(partition);
  assert(at % 4096 == 0 && size % 4096 == 0 && at + size <= bytes.size());
  bool done;
  const size_t count = board::happens(size, done);
  if (count) memset(bytes.data() + at, 0xFF, count);
  return done ? ESP_OK : ESP_FAIL;
}

bool Preferences::begin(const char* name, bool readOnly, const char* label) {
  space_ = std::string(label ? label : "nvs") + ":" + name;
  readOnly_ = readOnly;
  open_ = !board::nvsBroken && !(board::nvsOnChip && chip.dead);
  if (open_ && readOnly) {  // As in NVS, a namespace opened read-only must already exist.
    const auto at = board::nvs.lower_bound(space_ + "/");
    open_ = at != board::nvs.end() && at->first.compare(0, space_.size() + 1, space_ + "/") == 0;
  }
  return open_;
}
void Preferences::end() { open_ = false; }
// A write to NVS happens whole or not at all, but one that happened can still be reported as failed.
static bool mayWrite(bool& done) {
  if (board::nvsOnChip) return board::happens(2, done) == 2;
  done = true;
  if (board::nvsFailsOnce && --board::nvsFailsOnce == 0) return false;
  if (board::nvsWritesLeft == 0) return false;
  if (board::nvsWritesLeft > 0) --board::nvsWritesLeft;
  return true;
}
bool Preferences::remove(const char* key) {
  bool done;
  return open_ && !readOnly_ && mayWrite(done) && board::nvs.erase(space_ + "/" + key) > 0 && done;
}
bool Preferences::clear() {
  bool done;
  if (!open_ || readOnly_ || !mayWrite(done)) return false;
  const std::string first = space_ + "/";
  for (auto at = board::nvs.begin(); at != board::nvs.end();) {
    if (at->first.compare(0, first.size(), first) == 0) at = board::nvs.erase(at);
    else ++at;
  }
  return done;
}
bool Preferences::isKey(const char* key) { return open_ && board::nvs.count(space_ + "/" + key) > 0; }
size_t Preferences::putString(const char* key, const char* value) {
  assert(strlen(key) <= 15);
  bool done;
  if (!open_ || readOnly_ || !mayWrite(done)) return 0;
  board::nvs[space_ + "/" + key] = value;
  return done ? strlen(value) : 0;
}
size_t Preferences::getString(const char* key, char* value, size_t room) {
  const auto found = board::nvs.find(space_ + "/" + key);
  if (!open_ || found == board::nvs.end() || found->second.size() >= room) return 0;
  memcpy(value, found->second.c_str(), found->second.size() + 1);
  return found->second.size() + 1;
}

void esp_fill_random(void* out, size_t size) {
  for (size_t i = 0; i < size; ++i) static_cast<uint8_t*>(out)[i] = uint8_t(board::random() >> 16);
}

EspClass ESP;
uint32_t EspClass::getFreeHeap() { return 300 * 1024; }
uint32_t EspClass::getFreePsram() { return 8 * 1024 * 1024; }
uint32_t millis() { return board::clock; }
BaseType_t xTaskCreate(TaskFunction_t, const char*, uint32_t, void*, UBaseType_t, TaskHandle_t*) { return pdFAIL; }
void vTaskDelay(TickType_t) { ++board::rests; }
