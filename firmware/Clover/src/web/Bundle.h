// The web app's files, compressed and embedded at build time. Bundle.cpp is generated.
#pragma once
#include <stdint.h>

namespace clover {

struct BundleFile {
  const char* path;
  const char* type;
  const char* etag;   // Of the uncompressed bytes, quoted
  bool fixed;         // Its name has a hash in it, so it may be kept for a year
  const uint8_t* data;
  uint32_t size;
};

extern const BundleFile bundle[];
extern const uint32_t bundleCount;

}  // namespace clover
