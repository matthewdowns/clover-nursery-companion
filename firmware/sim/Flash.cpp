// The simulated storage partition. As in NOR flash, programming only clears bits and erasing works
// on whole 4 KB sectors. With a file, every change goes straight to it, so killing the simulator is
// a power cut.
#include <esp_partition.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <filesystem>
#include <string>
#include <vector>
#include "Sim.h"

namespace {
constexpr size_t sector = 4096;
esp_partition_t storage = {0x610000, 0x1D0000, "littlefs"};
std::vector<uint8_t> image;
FILE* file = nullptr;
uint32_t erases = 0;
std::string nvsPath;

std::vector<uint8_t>& flash() {
  if (image.empty()) image.assign(storage.size, 0xFF);
  return image;
}

void keep(size_t at, size_t size) {
  if (!file) return;
  fseek(file, long(at), SEEK_SET);
  fwrite(image.data() + at, 1, size, file);
  fflush(file);
}
}  // namespace

const esp_partition_t* esp_partition_find_first(esp_partition_type_t type, esp_partition_subtype_t, const char* label) {
  return type == ESP_PARTITION_TYPE_DATA && strcmp(label, storage.label) == 0 ? &storage : nullptr;
}

esp_err_t esp_partition_read(const esp_partition_t*, size_t at, void* out, size_t size) {
  if (at + size > storage.size) return ESP_FAIL;
  memcpy(out, flash().data() + at, size);
  return ESP_OK;
}

esp_err_t esp_partition_write(const esp_partition_t*, size_t at, const void* data, size_t size) {
  if (at + size > storage.size) return ESP_FAIL;
  const uint8_t* bytes = static_cast<const uint8_t*>(data);
  for (size_t i = 0; i < size; ++i) {
    if ((flash()[at + i] & bytes[i]) != bytes[i]) {
      fprintf(stderr, "Flash written before it was erased, at %zu\n", at + i);
      abort();
    }
    flash()[at + i] = bytes[i];
  }
  keep(at, size);
  return ESP_OK;
}

esp_err_t esp_partition_erase_range(const esp_partition_t*, size_t at, size_t size) {
  if (at % sector || size % sector || at + size > storage.size) return ESP_FAIL;
  memset(flash().data() + at, 0xFF, size);
  erases += uint32_t(size / sector);
  keep(at, size);
  return ESP_OK;
}

namespace sim {

// One line for each setting: its namespace and key, then its value in hex.
void nvsChanged() {
  if (nvsPath.empty()) return;
  FILE* out = fopen((nvsPath + ".new").c_str(), "wb");
  if (!out) return;
  for (const auto& entry : world().nvs) {
    fprintf(out, "%s ", entry.first.c_str());
    for (unsigned char c : entry.second) fprintf(out, "%02x", c);
    fputc('\n', out);
  }
  fclose(out);
  // In one step, so a kill leaves the old settings or the new. C's rename refuses to on Windows.
  std::error_code failed;
  std::filesystem::rename(nvsPath + ".new", nvsPath, failed);
}

bool openFlash(const std::string& path) {
  flash();
  nvsPath = path + ".nvs";
  if (FILE* in = fopen(nvsPath.c_str(), "rb")) {
    world().nvs.clear();
    char key[64], hex[9000];
    while (fscanf(in, "%63s", key) == 1) {
      std::string value;
      if (fgetc(in) == ' ' && fgets(hex, sizeof hex, in)) {
        unsigned byte;
        for (const char* p = hex; sscanf(p, "%2x", &byte) == 1; p += 2) value += char(byte);
      }
      world().nvs[key] = value;
    }
    fclose(in);
  }
  file = fopen(path.c_str(), "r+b");
  if (file) {
    const bool whole = fread(image.data(), 1, image.size(), file) == image.size();
    return whole;
  }
  file = fopen(path.c_str(), "w+b");
  if (!file) return false;
  keep(0, image.size());
  return true;
}

void eraseFlash() {
  flash().assign(storage.size, 0xFF);
  keep(0, image.size());
}

void garbleFlash() {
  for (size_t i = 0; i < 2 * sector; ++i) flash()[i] = uint8_t(i * 7);
  keep(0, 2 * sector);
}

uint32_t flashErases() { return erases; }

}  // namespace sim
