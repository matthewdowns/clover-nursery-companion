#include "../NurseryCompanionWeb/Flowers.h"
#include <assert.h>
using namespace Flowers;
int main() {
  static_assert(pwmPeak*1023==255*pwmRange,"Preserve maximum power");
  const unsigned levels[]={8,38,53,100};
  for(unsigned level: levels) {
    Engine fade;
    fade.cfg.level=level;
    fade.cfg.mode=Breathing;
    unsigned previous=0, steps=0;
    for(unsigned t=frameMs;t<=7000;t+=frameMs) {
      Pair p=fade.update(t,600,false);
      assert(p.left==p.right && p.left>=previous && p.left<=brightness(level*.01f));
      steps+=p.left!=previous;
      previous=p.left;
    }
    assert(steps>(level==8?60u:400u));
    fade.cfg.night=4;
    assert(fade.update(7010,0,false).left<=brightness(.04f));
    fade.cfg.level=0;
    assert(!fade.update(7010,600,true).left);
    fade.cfg.level=level;
    fade.cfg.mode=Moonlight;
    assert(fade.update(7700,600,false).left<brightness(level*.001f));
  }
  Engine e;
  assert(e.cfg.valid());
  for (int i=0;i<12;i++) assert(!e.trigger(Cue(i),0,600));
  e.cfg.level=100;
  assert(e.cfg.quiet(1320) && e.cfg.quiet(419) && !e.cfg.quiet(420) && !e.cfg.quiet(1319));
  assert(e.cfg.limit(-1)==0 && e.cfg.limit(0)==0);
  e.cfg.night=4;
  assert(e.cfg.limit(0)==4 && !e.trigger(Feed,0,0));
  e.cfg.start=100; e.cfg.end=200;
  assert(e.cfg.quiet(100)&&!e.cfg.quiet(200)&&!e.cfg.quiet(99));
  e.cfg.start=e.cfg.end;assert(!e.cfg.valid());
  e.cfg=Settings{};e.cfg.level=100;
  for(int mode=0;mode<=Occasions;mode++){
    e.cfg.mode=mode;
    unsigned maxL=0,maxR=0;
    for(unsigned t=20;t<60000;t+=20){
      Pair p=e.update(t,600,false);
      assert(p.left<=pwmPeak && p.right<=pwmPeak);
      if(p.left>maxL)maxL=p.left;
      if(p.right>maxR)maxR=p.right;
    }
    assert((mode==Occasions)==(!maxL&&!maxR));
    Pair p=e.update(61000,600,true);
    assert(p.left && p.right);
    p=e.update(61020,0,true);
    assert(!p.left&&!p.right);
  }
  for(int id=Feed;id<=Preview;id++){
    e=Engine{};e.cfg.level=8;e.cfg.mode=Occasions;
    uint32_t start=0xfffff800;
    assert(e.trigger(Cue(id),start,720));
    unsigned l=0,r=0;
    for(int ms=0;ms<17000;ms+=20){
      Pair p=e.update(start+ms,720,false);
      l+=p.left;r+=p.right;
      if(id==Test && ms<3000)assert(!p.right);
      if(id==Test && ms==4500)assert(!p.left && p.right);
    }
    assert(l && (id==Flight?!r:!!r) && e.cue==Idle);
    e.cfg.level=0;
    Pair p=e.update(16000,720,true);
    assert(!p.left&&!p.right);
  }
}
