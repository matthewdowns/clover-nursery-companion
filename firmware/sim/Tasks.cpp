// The simulated board's own tasks. Each is a real thread, but only one thread runs at a time: a task
// gets its turn between two passes of the loop, once its delay is over in simulated time. So a run
// is the same every time, and a jump ahead takes the tasks with it.
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <condition_variable>
#include <mutex>
#include <thread>
#include <vector>
#include "Sim.h"

namespace {

struct Task {
  uint32_t wakeAt = 0;
};

// Never freed: threads still wait on these while the program ends.
std::mutex& lock = *new std::mutex;
std::condition_variable& changed = *new std::condition_variable;
std::vector<Task*>& tasks = *new std::vector<Task*>;
Task* turn = nullptr;  // The task that may run, or none for the loop
thread_local Task* self = nullptr;

void waitForTurn(std::unique_lock<std::mutex>& held) {
  changed.wait(held, [] { return turn == self; });
}

}  // namespace

BaseType_t xTaskCreate(TaskFunction_t run, const char*, uint32_t, void* arg, UBaseType_t, TaskHandle_t* handle) {
  Task* task = new Task;
  task->wakeAt = sim::world().nowMs;
  tasks.push_back(task);
  if (handle) *handle = task;
  std::thread([task, run, arg] {
    self = task;
    {
      std::unique_lock<std::mutex> held(lock);
      waitForTurn(held);
    }
    run(arg);
  }).detach();
  return pdPASS;
}

void vTaskDelay(TickType_t ticks) {
  std::unique_lock<std::mutex> held(lock);
  self->wakeAt = sim::world().nowMs + (ticks ? ticks : 1);
  turn = nullptr;
  changed.notify_all();
  waitForTurn(held);
}

namespace sim {

void runTasks() {
  for (Task* task : tasks) {
    if (int32_t(world().nowMs - task->wakeAt) < 0) continue;
    std::unique_lock<std::mutex> held(lock);
    turn = task;
    changed.notify_all();
    changed.wait(held, [] { return turn == nullptr; });
  }
}

}  // namespace sim
