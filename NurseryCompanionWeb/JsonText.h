#pragma once

inline size_t escapeJsonByte(uint8_t byte, char (&out)[6]) {
  if (byte < 32) {
    constexpr char hex[] = "0123456789abcdef";
    out[0] = '\\';
    out[1] = 'u';
    out[2] = out[3] = '0';
    out[4] = hex[byte >> 4];
    out[5] = hex[byte & 15];
    return 6;
  }
  if (byte == '"' || byte == '\\') {
    out[0] = '\\';
    out[1] = static_cast<char>(byte);
    return 2;
  }
  out[0] = static_cast<char>(byte);
  return 1;
}
