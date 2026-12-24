// Host tests for updates: SHA-256 and HMAC against published vectors, the update proof against
// tools/v2.py, the engine's refusals over a fake slot, and the trial boot.
// c++ -std=c++17 -Ifirmware/Clover/src tests/v2/updates.cpp firmware/Clover/src/update/Sha256.cpp
//     firmware/Clover/src/update/UpdateEngine.cpp -o v2-updates-test
#include <assert.h>
#include <algorithm>
#include <stdio.h>
#include <string.h>
#include <string>
#include <vector>
#include "update/UpdateEngine.h"

using namespace clover;

static std::string hex(const uint8_t* data, size_t n) {
  std::string out;
  char pair[3];
  for (size_t i = 0; i < n; ++i) {
    snprintf(pair, sizeof pair, "%02x", data[i]);
    out += pair;
  }
  return out;
}

static std::string sha(const std::string& text) {
  Sha256 h;
  h.update(reinterpret_cast<const uint8_t*>(text.data()), text.size());
  uint8_t d[32];
  h.finish(d);
  return hex(d, 32);
}

static std::string hmac(const std::string& key, const std::string& data) {
  const uint8_t* parts[1] = {reinterpret_cast<const uint8_t*>(data.data())};
  const size_t lengths[1] = {data.size()};
  uint8_t out[32];
  hmacSha256(reinterpret_cast<const uint8_t*>(key.data()), key.size(), parts, lengths, 1, out);
  return hex(out, 32);
}

static void hashTests() {
  // FIPS 180-2 examples.
  assert(sha("") == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  assert(sha("abc") == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert(sha("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq") ==
         "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1");
  // A million a's, fed in uneven pieces.
  Sha256 h;
  const std::string piece(997, 'a');
  size_t fed = 0;
  while (fed + piece.size() <= 1000000) {
    h.update(reinterpret_cast<const uint8_t*>(piece.data()), piece.size());
    fed += piece.size();
  }
  const std::string rest(1000000 - fed, 'a');
  h.update(reinterpret_cast<const uint8_t*>(rest.data()), rest.size());
  uint8_t d[32];
  h.finish(d);
  assert(hex(d, 32) == "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0");

  // RFC 4231 test cases 1, 2 and 6.
  assert(hmac(std::string(20, '\x0b'), "Hi There") == "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7");
  assert(hmac("Jefe", "what do ya want for nothing?") ==
         "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
  assert(hmac(std::string(131, '\xaa'), "Test Using Larger Than Block-Size Key - Hash Key First") ==
         "60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54");

  const uint8_t a[3] = {1, 2, 3}, b[3] = {1, 2, 4};
  assert(sameBytes(a, a, 3) && !sameBytes(a, b, 3));
}

static void proofTests() {
  // The same vector tools/v2.py checks, so the board and the sender agree.
  uint8_t key[32], nonce[16], digest[32], out[32];
  for (int i = 0; i < 32; ++i) key[i] = uint8_t(i);
  for (int i = 0; i < 16; ++i) nonce[i] = uint8_t(0xa0 + i);
  Sha256 h;
  h.update(reinterpret_cast<const uint8_t*>("abc"), 3);
  h.finish(digest);
  UpdateEngine::proof(key, nonce, digest, 1234, out);
  assert(hex(out, 32) == "90f360351d6f8126667f6b204a4717c4024b1b693fccf10e2867892e9f842222");
}

struct FakeSlot : UpdateSlot {
  size_t room = 1000;
  bool trial = false;
  bool valid = true;
  bool failWrite = false;
  std::vector<uint8_t> data;
  bool begun = false, finished = false, aborted = false;
  size_t capacity() const override { return room; }
  bool onTrial() const override { return trial; }
  bool begin(size_t) override {
    begun = true;
    data.clear();
    return true;
  }
  bool write(const uint8_t* d, size_t n) override {
    if (failWrite) return false;
    data.insert(data.end(), d, d + n);
    return true;
  }
  bool finish() override {
    finished = true;
    return valid;
  }
  void abort() override { aborted = true; }
};

static uint8_t counter = 0;
static void fakeRandom(void* buf, size_t n) {
  for (size_t i = 0; i < n; ++i) static_cast<uint8_t*>(buf)[i] = counter++;
}

// Everything a sender does for one image, with the given key.
static UpdateResult send(UpdateEngine& e, const uint8_t key[32], const std::string& image, uint32_t now,
                         const std::string& promised = "") {
  uint8_t nonce[16], digest[32], proof[32];
  e.issueNonce(now, nonce);
  const std::string claim = promised.empty() ? image : promised;
  Sha256 h;
  h.update(reinterpret_cast<const uint8_t*>(claim.data()), claim.size());
  h.finish(digest);
  UpdateEngine::proof(key, nonce, digest, uint32_t(image.size()), proof);
  UpdateResult r = e.start(uint32_t(image.size()), digest, proof, now);
  if (r != UpdateResult::Ok) return r;
  for (size_t at = 0; at < image.size(); at += 100) {
    r = e.write(reinterpret_cast<const uint8_t*>(image.data()) + at, std::min<size_t>(100, image.size() - at));
    if (r != UpdateResult::Ok) return r;
  }
  return e.finish();
}

static void engineTests() {
  uint8_t key[32], other[32];
  for (int i = 0; i < 32; ++i) {
    key[i] = uint8_t(i * 7);
    other[i] = uint8_t(i * 7 + 1);
  }
  const std::string image(777, 'x');
  FakeSlot slot;
  UpdateEngine e(slot, fakeRandom);

  assert(send(e, key, image, 0) == UpdateResult::NoKey && !slot.begun);
  e.setKey(key);
  assert(send(e, other, image, 0) == UpdateResult::BadProof && !slot.begun);
  assert(send(e, key, image, 0, "something else") == UpdateResult::BadDigest && slot.aborted);
  slot.valid = false;
  assert(send(e, key, image, 0) == UpdateResult::BadImage);
  slot.valid = true;
  assert(send(e, key, std::string(1001, 'x'), 0) == UpdateResult::TooBig);
  slot.failWrite = true;
  assert(send(e, key, image, 0) == UpdateResult::WriteFailed);
  slot.failWrite = false;
  slot.trial = true;
  assert(send(e, key, image, 0) == UpdateResult::OnTrial);
  slot.trial = false;
  assert(send(e, key, image, 0) == UpdateResult::Ok && slot.finished && slot.data.size() == 777);

  // A nonce works once, and for 10 minutes.
  uint8_t nonce[16], digest[32], proof[32];
  e.issueNonce(1000, nonce);
  Sha256 h;
  h.update(reinterpret_cast<const uint8_t*>(image.data()), image.size());
  h.finish(digest);
  UpdateEngine::proof(key, nonce, digest, 777, proof);
  assert(e.start(777, digest, proof, 1000) == UpdateResult::Ok);
  e.abort();
  assert(e.start(777, digest, proof, 1001) == UpdateResult::NoNonce);
  e.issueNonce(2000, nonce);
  UpdateEngine::proof(key, nonce, digest, 777, proof);
  assert(e.start(777, digest, proof, 2000 + UpdateEngine::nonceMs) == UpdateResult::NoNonce);

  // Somebody without the key can't spoil it for the one who is about to send, by asking too or with a wrong proof.
  const uint32_t then = 2000 + UpdateEngine::nonceMs, later = then + UpdateEngine::nonceMs / 2;
  uint8_t again[16];
  e.issueNonce(then, nonce);
  e.issueNonce(later - 1, again);
  assert(memcmp(nonce, again, 16) == 0);
  UpdateEngine::proof(other, nonce, digest, 777, proof);
  assert(e.start(777, digest, proof, later) == UpdateResult::BadProof);
  UpdateEngine::proof(key, nonce, digest, 777, proof);
  assert(e.start(777, digest, proof, later) == UpdateResult::Ok);
  e.abort();
  // After half its time another one takes its place, so there's always time to send.
  e.issueNonce(then, nonce);
  e.issueNonce(later, again);
  assert(memcmp(nonce, again, 16) != 0);
  UpdateEngine::proof(key, nonce, digest, 777, proof);
  assert(e.start(777, digest, proof, later) == UpdateResult::BadProof);

  // Only one update runs at a time.
  UpdateEngine::proof(key, again, digest, 777, proof);
  assert(e.start(777, digest, proof, later) == UpdateResult::Ok);
  e.issueNonce(later, nonce);
  UpdateEngine::proof(key, nonce, digest, 777, proof);
  assert(e.start(777, digest, proof, later) == UpdateResult::Busy);

  // More data than promised, or less, fails the check.
  const uint8_t extra[800] = {};
  assert(e.write(extra, 800) == UpdateResult::BadDigest && !e.running());
  assert(send(e, key, image, 5000) == UpdateResult::Ok);
}

static void trialTests() {
  TrialBoot t;
  t.begin(false, 0);
  assert(t.tick(true, 999999) == TrialBoot::Verdict::None);

  // Two minutes of health keeps it. A lapse starts the two minutes again.
  t.begin(true, 0);
  assert(t.tick(true, 1000) == TrialBoot::Verdict::None);
  assert(t.tick(false, 60000) == TrialBoot::Verdict::None);
  assert(t.tick(true, 61000) == TrialBoot::Verdict::None);
  assert(t.tick(true, 61000 + TrialBoot::healthyMs - 1) == TrialBoot::Verdict::None);
  assert(t.tick(true, 61000 + TrialBoot::healthyMs) == TrialBoot::Verdict::Keep && !t.onTrial());

  // Never healthy for long enough within 10 minutes: roll back.
  t.begin(true, UINT32_MAX - 1000);  // Across the millis() rollover
  uint32_t now = UINT32_MAX - 1000;
  TrialBoot::Verdict v = TrialBoot::Verdict::None;
  for (int i = 0; v == TrialBoot::Verdict::None; ++i, now += 1000) v = t.tick(i % 100 < 90, now);
  assert(v == TrialBoot::Verdict::RollBack && now - (UINT32_MAX - 1000) >= TrialBoot::limitMs);

  // Somebody saw it work. That counts for this trial only, and means nothing outside of one.
  t.begin(true, 0);
  t.vouch();
  assert(t.tick(false, 1) == TrialBoot::Verdict::Keep && !t.onTrial());
  t.vouch();
  assert(t.tick(true, 2) == TrialBoot::Verdict::None);
  t.begin(true, 3);
  assert(t.tick(true, 4) == TrialBoot::Verdict::None && t.onTrial());
}

int main() {
  hashTests();
  proofTests();
  engineTests();
  trialTests();
  puts("v2 updates tests passed");
}
