// Takes a firmware image in chunks from any transport, and only switches to it once the sender has
// proved it holds the update key and the image matches what it promised:
//   proof = HMAC-SHA256(key, nonce ‖ image SHA-256 ‖ image size as 4 bytes, little-endian)
// The nonce is used once. Pure logic over an UpdateSlot, so host tests can drive it.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <mutex>
#include "Sha256.h"

namespace clover {

enum class UpdateResult : uint8_t {
  Ok,
  NoKey,        // No update key stored: set it over USB first.
  Busy,         // Another update is running.
  OnTrial,      // The running firmware hasn't proved itself yet.
  NoNonce,      // Ask for a nonce first; each one works once, for 10 minutes.
  BadProof,     // The sender doesn't hold the key, or changed the image's promise.
  TooBig,       // Empty, or larger than the slot.
  WriteFailed,  // Flash refused it.
  BadDigest,    // The data didn't match the SHA-256 and size promised.
  BadImage,     // Not a valid app image for this chip.
  Stalled,      // The sender stopped sending partway through.
};

const char* updateResultText(UpdateResult result);

// The app slot that isn't running.
class UpdateSlot {
 public:
  virtual ~UpdateSlot() = default;
  virtual size_t capacity() const = 0;
  virtual bool onTrial() const = 0;
  virtual bool begin(size_t size) = 0;
  virtual bool write(const uint8_t* data, size_t length) = 0;
  // Checks the image and makes it the next to boot. False if it isn't a valid app image.
  virtual bool finish() = 0;
  virtual void abort() = 0;
};

class UpdateEngine {
 public:
  static constexpr size_t keySize = 32;
  static constexpr size_t nonceSize = 16;
  static constexpr uint32_t nonceMs = 10UL * 60 * 1000;
  using Random = void (*)(void* buffer, size_t length);

  UpdateEngine(UpdateSlot& slot, Random random) : slot_(slot), random_(random) {}

  static void proof(const uint8_t key[keySize], const uint8_t nonce[nonceSize], const uint8_t sha[32], uint32_t size,
                    uint8_t out[32]);

  void setKey(const uint8_t key[keySize]);
  bool hasKey() const;

  // A new nonce. Any earlier one stops working.
  void issueNonce(uint32_t now, uint8_t out[nonceSize]);
  // Checks the proof, using up the nonce whatever the result, then opens the slot.
  UpdateResult start(uint32_t size, const uint8_t sha[32], const uint8_t proof[32], uint32_t now);
  UpdateResult write(const uint8_t* data, size_t length);
  UpdateResult finish();
  void abort();
  bool running() const { return running_; }

 private:
  UpdateSlot& slot_;
  Random random_;
  mutable std::mutex lock_;  // The key and nonce are set from the console and used by the transport.
  uint8_t key_[keySize] {};
  bool hasKey_ = false;
  uint8_t nonce_[nonceSize] {};
  bool nonceLive_ = false;
  uint32_t nonceAt_ = 0;
  bool running_ = false;
  uint32_t remaining_ = 0;
  uint8_t promised_[32] {};
  Sha256 hash_;
};

// The first boots of a new image. It marks itself good after 2 minutes of health: running, and
// on home Wi-Fi if a network is saved. If it never gets there within 10 minutes, it rolls back.
// Somebody at the cable who has seen it work can vouch for it.
// A crash or reboot before then rolls back in the bootloader. Pure logic.
class TrialBoot {
 public:
  static constexpr uint32_t healthyMs = 2UL * 60 * 1000;
  static constexpr uint32_t limitMs = 10UL * 60 * 1000;
  enum class Verdict : uint8_t { None, Keep, RollBack };

  void begin(bool onTrial, uint32_t now) {
    onTrial_ = onTrial;
    since_ = now;
    healthySince_ = 0;
    healthy_ = vouched_ = false;
  }

  void vouch() { vouched_ = true; }

  Verdict tick(bool healthy, uint32_t now) {
    if (!onTrial_) return Verdict::None;
    if (!healthy) {
      healthy_ = false;
    } else if (!healthy_) {
      healthy_ = true;
      healthySince_ = now;
    }
    if (vouched_ || (healthy_ && now - healthySince_ >= healthyMs)) {
      onTrial_ = false;
      return Verdict::Keep;
    }
    if (now - since_ >= limitMs) {
      onTrial_ = false;
      return Verdict::RollBack;
    }
    return Verdict::None;
  }

  bool onTrial() const { return onTrial_; }
  uint32_t trialFor(uint32_t now) const { return onTrial_ ? now - since_ : 0; }

 private:
  bool onTrial_ = false;
  bool healthy_ = false;
  bool vouched_ = false;
  uint32_t since_ = 0;
  uint32_t healthySince_ = 0;
};

}  // namespace clover
