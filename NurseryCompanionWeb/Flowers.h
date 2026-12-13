#pragma once
#include <stdint.h>

namespace Flowers {
enum Mode { Fireflies, Breathing, Duet, Moonlight, Occasions };
enum Flags { Celebrate=1, Timer=2, Schedule=4, Visitor=8 };
enum Cue { Idle, Feed, Diaper, First, Letter, Medal, Garden, Dedication, Birthday, Flight, Test, Preview };
struct Settings {
  uint16_t start=1320, end=420;
  uint8_t level=0, mode=Fireflies, night=0, flags=Celebrate|Timer|Schedule|Visitor;
  bool valid() const {
    return level<=100 && night<=100 && mode<=Occasions && flags<=15 &&
      start<1440 && end<1440 && (!(flags&Schedule) || start!=end);
  }
  bool quiet(int minute) const {
    return (flags&Schedule) && (minute<0 || (start<end ? minute>=start && minute<end : minute>=start || minute<end));
  }
  unsigned limit(int minute) const {
    if (!quiet(minute)) return level;
    return minute<0 ? 0 : (night<level ? night : level);
  }
};
// Preserve the old electrical ceiling and brightness curve, with finer duty increments.
constexpr unsigned dutyScale=16;
constexpr unsigned pwmRange=1023*dutyScale;
constexpr unsigned pwmPeak=255*dutyScale;
constexpr unsigned frameMs=10;
inline unsigned brightness(float x) {
  return unsigned(x*(54+201*x)*dutyScale+.5f);
}
struct Pair { unsigned left, right; };
inline float ease(float t) {
  return t<=0 ? 0 : t>=1 ? 1 : t*t*(3-2*t);
}
inline float wave(uint32_t t, unsigned period) {
  float x=float(t%period)*2/period;
  return ease(x>1 ? 2-x : x);
}
inline float pulse(uint32_t t, unsigned start, unsigned length) {
  return t<start || t-start>=length ? 0 : wave(t-start,length);
}
// Variable spacing and independent peaks, without allocating timers or random state.
inline float flicker(uint32_t t, unsigned side) {
  unsigned span=side?12300:9700;
  uint32_t seed=(t/span+side*7)*2654435761UL;
  return (.5f+.5f*((seed>>16)%100)/100)*pulse(t%span,seed%2400,4200+(seed>>8)%3000);
}
struct Engine {
  Settings cfg;
  Cue cue=Idle;
  uint32_t since=0, tick=0;
  float target[2]={}, glow[2]={};
  bool trigger(Cue what, uint32_t now, int minute) {
    if (!cfg.limit(minute)) return false;
    if (what!=Test && what!=Preview) {
      if (cfg.quiet(minute) || !(cfg.flags & (what==Flight ? Visitor : Celebrate))) return false;
      if (what==Flight && cue!=Idle) return false;
    }
    cue=what;
    since=now;
    return true;
  }
  float effect(uint32_t t,unsigned side,float base) const {
    switch (cue) {
      case Feed: return pulse(t,0,7600);
      case Diaper: return pulse(t,side?1800:0,3300)+(!side?pulse(t,3600,3300):0);
      case First: return pulse(t,side?2000:0,4800)+pulse(t,6900,4400);
      case Letter: return pulse(t,0,1800)+pulse(t,1900,2300);
      case Medal: return pulse(t,side?1100:0,3000)+pulse(t,4200,4000);
      case Garden: return .65f*(1-ease(float(t)/9500));
      case Dedication: return pulse(t,side?800:0,6100);
      case Birthday: return wave(t+side*1800,5400);
      case Flight: return side?base:pulse(t,0,5600);
      case Test: return pulse(t,side?3000:0,3000);
      case Preview: return cfg.mode==Occasions ? pulse(t,0,7000) : base;
      default: return base;
    }
  }
  Pair update(uint32_t now,int minute,bool nursing) {
    static constexpr uint16_t duration[]={0,7600,6900,11300,4200,8200,9500,6900,10800,5600,6000,15000};
    uint32_t age=now-since;
    bool quiet=cfg.quiet(minute);
    if (age>=duration[cue] || (quiet && cue!=Test && cue!=Preview)) cue=Idle;
    unsigned limit=cfg.limit(minute);
    if (!limit) {
      cue=Idle;
      target[0]=target[1]=glow[0]=glow[1]=0;
      tick=now;
      return {0,0};
    }
    // Two cascaded low-pass stages ease both ends of each change. Use elapsed
    // time so Wi-Fi activity cannot accelerate a fade or skip straight to full.
    uint32_t dt=now-tick;
    if (dt>40) dt=40;
    const float blend=float(dt)/(100.f+dt);
    const float cap=limit*.01f;
    tick=now;
    unsigned duty[2];
    for (unsigned i=0;i<2;i++) {
      uint32_t time=cue==Preview ? age : now;
      float v=0;
      if (nursing && (cfg.flags&Timer) && cue!=Preview) v=.14f+.86f*wave(now,12000);
      else switch (cfg.mode) {
        case Fireflies: v=flicker(time,i); break;
        case Breathing: v=.1f+.9f*wave(time,14000); break;
        case Duet: v=wave(time+i*6500,13000); break;
        case Moonlight: v=.68f; break;
      }
      v=effect(age,i,v);
      target[i]+=(v*cap-target[i])*blend;
      glow[i]+=(target[i]-glow[i])*blend;
      if (quiet && glow[i]>cap) glow[i]=target[i]=cap;
      duty[i]=brightness(glow[i]);
    }
    return {duty[0],duty[1]};
  }
};
}
