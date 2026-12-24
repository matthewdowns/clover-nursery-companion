#include "UpdateEngine.h"
#include <string.h>

namespace clover {

const char* updateResultText(UpdateResult result) {
  switch (result) {
    case UpdateResult::Ok: return "the update is in; restarting into it";
    case UpdateResult::NoKey: return "no update key is stored: upload over USB once to set it";
    case UpdateResult::Busy: return "another update is running";
    case UpdateResult::OnTrial: return "the running firmware is still on trial; try again in a few minutes";
    case UpdateResult::NoNonce: return "ask for a new nonce first";
    case UpdateResult::BadProof: return "the proof is wrong: this computer's key isn't the board's";
    case UpdateResult::TooBig: return "the image is empty or doesn't fit in the app slot";
    case UpdateResult::WriteFailed: return "writing to flash failed";
    case UpdateResult::BadDigest: return "the image doesn't match its SHA-256 and size";
    case UpdateResult::BadImage: return "that isn't a valid firmware image for this board";
    case UpdateResult::Stalled: return "the sender stopped partway through";
  }
  return "unknown";
}

void UpdateEngine::proof(const uint8_t key[keySize], const uint8_t nonce[nonceSize], const uint8_t sha[32],
                         uint32_t size, uint8_t out[32]) {
  const uint8_t sizeBytes[4] = {uint8_t(size), uint8_t(size >> 8), uint8_t(size >> 16), uint8_t(size >> 24)};
  const uint8_t* const parts[3] = {nonce, sha, sizeBytes};
  const size_t lengths[3] = {nonceSize, 32, 4};
  hmacSha256(key, keySize, parts, lengths, 3, out);
}

void UpdateEngine::setKey(const uint8_t key[keySize]) {
  std::lock_guard<std::mutex> hold(lock_);
  memcpy(key_, key, keySize);
  hasKey_ = true;
}

bool UpdateEngine::hasKey() const {
  std::lock_guard<std::mutex> hold(lock_);
  return hasKey_;
}

void UpdateEngine::issueNonce(uint32_t now, uint8_t out[nonceSize]) {
  std::lock_guard<std::mutex> hold(lock_);
  // The same one for a while. Otherwise anyone on the network could spoil an update by asking too.
  if (!nonceLive_ || now - nonceAt_ >= nonceMs / 2) {
    random_(nonce_, nonceSize);
    nonceLive_ = true;
    nonceAt_ = now;
  }
  memcpy(out, nonce_, nonceSize);
}

UpdateResult UpdateEngine::start(uint32_t size, const uint8_t sha[32], const uint8_t proof[32], uint32_t now) {
  {
    std::lock_guard<std::mutex> hold(lock_);
    if (!hasKey_) return UpdateResult::NoKey;
    if (running_) return UpdateResult::Busy;
    if (!nonceLive_ || now - nonceAt_ >= nonceMs) return UpdateResult::NoNonce;
    uint8_t expected[32];
    this->proof(key_, nonce_, sha, size, expected);
    if (!sameBytes(expected, proof, 32)) return UpdateResult::BadProof;
    nonceLive_ = false;  // Used up, whatever happens next. A wrong proof doesn't do that: anyone could send one.
  }
  if (slot_.onTrial()) return UpdateResult::OnTrial;
  if (size == 0 || size > slot_.capacity()) return UpdateResult::TooBig;
  if (!slot_.begin(size)) return UpdateResult::WriteFailed;
  memcpy(promised_, sha, 32);
  remaining_ = size;
  hash_.reset();
  running_ = true;
  return UpdateResult::Ok;
}

UpdateResult UpdateEngine::write(const uint8_t* data, size_t length) {
  if (!running_) return UpdateResult::NoNonce;
  if (length > remaining_) {
    abort();
    return UpdateResult::BadDigest;
  }
  hash_.update(data, length);
  if (!slot_.write(data, length)) {
    abort();
    return UpdateResult::WriteFailed;
  }
  remaining_ -= uint32_t(length);
  return UpdateResult::Ok;
}

UpdateResult UpdateEngine::finish() {
  if (!running_) return UpdateResult::NoNonce;
  uint8_t digest[32];
  hash_.finish(digest);
  if (remaining_ != 0 || !sameBytes(digest, promised_, 32)) {
    abort();
    return UpdateResult::BadDigest;
  }
  running_ = false;
  if (!slot_.finish()) return UpdateResult::BadImage;
  return UpdateResult::Ok;
}

void UpdateEngine::abort() {
  if (running_) slot_.abort();
  running_ = false;
}

}  // namespace clover
