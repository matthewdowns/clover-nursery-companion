#pragma once
#include "FreeRTOS.h"

BaseType_t xTaskCreate(TaskFunction_t run, const char* name, uint32_t stack, void* arg, UBaseType_t priority,
                       TaskHandle_t* handle);
void vTaskDelay(TickType_t ticks);
