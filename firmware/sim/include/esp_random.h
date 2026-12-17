// A stand-in for ESP-IDF's hardware random numbers.
#pragma once
#include <stddef.h>
void esp_fill_random(void* buf, size_t len);
