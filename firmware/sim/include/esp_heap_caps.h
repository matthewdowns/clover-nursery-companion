// A stand-in for ESP-IDF's memory by kind: a computer has one kind.
#pragma once
#include <stdint.h>
#include <stdlib.h>
#include <atomic>
#define MALLOC_CAP_SPIRAM (1 << 10)
inline size_t heap_caps_most = SIZE_MAX;  // For tests: more than this at once is refused.
inline std::atomic<int> heap_caps_held {0};  // For tests: the blocks that haven't been given back
inline void* heap_caps_malloc(size_t size, uint32_t) {
  void* block = size > heap_caps_most ? nullptr : malloc(size);
  if (block) ++heap_caps_held;
  return block;
}
inline void* heap_caps_realloc(void* ptr, size_t size, uint32_t) {
  void* block = size > heap_caps_most ? nullptr : realloc(ptr, size);
  if (block && !ptr) ++heap_caps_held;
  return block;
}
inline void heap_caps_free(void* ptr) {
  if (ptr) --heap_caps_held;
  free(ptr);
}
