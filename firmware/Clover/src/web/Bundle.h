// The web app's files, compressed and embedded at build time. Bundle.cpp is generated.
#pragma once
#include <stdint.h>

namespace clover {

struct BundleFile {
  const char* path;
  const char* type;
  const char* etag;   // Of the uncompressed bytes, quoted
  bool fixed;         // Phones may keep it for a year: its name has a hash in it, or it looks for a newer one itself
  const uint8_t* data;
  uint32_t size;
  const char* script; // The hashes of what a page has inside it, a script and a map of its files, for its security policy, or nullptr
};

extern const BundleFile bundle[];
extern const uint32_t bundleCount;

}  // namespace clover
