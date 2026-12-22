// A stand-in for the few FreeRTOS calls the firmware makes itself. See Tasks.cpp.
#pragma once
#include <stdint.h>

typedef int BaseType_t;
typedef unsigned UBaseType_t;
typedef uint32_t TickType_t;
typedef void* TaskHandle_t;
typedef void (*TaskFunction_t)(void*);
#define pdPASS 1
#define pdFAIL 0
#define pdMS_TO_TICKS(ms) TickType_t(ms)
