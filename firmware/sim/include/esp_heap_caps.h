// A stand-in for ESP-IDF's memory by kind: a computer has one kind.
#pragma once
#include <stdint.h>
#include <stdlib.h>
#define MALLOC_CAP_SPIRAM (1 << 10)
inline size_t heap_caps_most = SIZE_MAX;  // For tests: more than this at once is refused.
inline void* heap_caps_malloc(size_t size, uint32_t) { return size > heap_caps_most ? nullptr : malloc(size); }
inline void* heap_caps_realloc(void* ptr, size_t size, uint32_t) { return realloc(ptr, size); }
inline void heap_caps_free(void* ptr) { free(ptr); }
