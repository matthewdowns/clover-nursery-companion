// A stand-in for ESP-IDF's memory by kind: a computer has one kind.
#pragma once
#include <stdint.h>
#include <stdlib.h>
#define MALLOC_CAP_SPIRAM (1 << 10)
inline void* heap_caps_malloc(size_t size, uint32_t) { return malloc(size); }
inline void* heap_caps_realloc(void* ptr, size_t size, uint32_t) { return realloc(ptr, size); }
inline void heap_caps_free(void* ptr) { free(ptr); }
