#include "Health.h"
#include <esp_system.h>

namespace clover {

void Health::begin() {
  switch (esp_reset_reason()) {
    case ESP_RST_POWERON: reason_ = "power on"; break;
    case ESP_RST_EXT: reason_ = "reset pin"; break;
    case ESP_RST_SW: reason_ = "restart"; break;
    case ESP_RST_PANIC: reason_ = "crash"; crash_ = true; break;
    case ESP_RST_INT_WDT:
    case ESP_RST_TASK_WDT:
    case ESP_RST_WDT: reason_ = "watchdog"; crash_ = true; break;
    case ESP_RST_BROWNOUT: reason_ = "brownout"; brownout_ = true; break;
    case ESP_RST_USB: reason_ = "USB"; break;
    case ESP_RST_DEEPSLEEP: reason_ = "deep sleep"; break;
    default: reason_ = "other"; break;
  }
}

}  // namespace clover
