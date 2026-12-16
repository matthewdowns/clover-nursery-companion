const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const source = fs.readFileSync(require('node:path').join(__dirname,'../NurseryCompanionWeb/Dashboard.h'),'utf8');
const html = source.split('R"HTML(')[1].split(')HTML"')[0];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  try {
    const page = await browser.newPage({viewport:{width:320,height:730},isMobile:true,hasTouch:true});
    await page.addInitScript(() => { localStorage.setItem('nursery-dedication-seen','seen'); localStorage.setItem('nursery-profile','1'); });
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('http://nursery.test/**',route=>route.request().url().endsWith('/') ?
      route.fulfill({body:html,contentType:'text/html; charset=utf-8'}) : route.abort());
    await page.setViewportSize({width:320,height:530});
    await page.goto('http://nursery.test/');
    const result=await page.evaluate(()=>{
      const issues=[];
      const check=(arr,n)=>{
        for(let i=0;i<arr.length;i++){
          if(i%n===0 && new Set(arr.slice(i,i+n)).size!==n) issues.push('Incomplete deck '+arr[i]);
          if(arr.slice(Math.max(0,i-Math.floor(n/2)),i).includes(arr[i])) issues.push('Repeat '+arr[i]);
        }
      };
      for(const [kind,cases] of Object.entries(storySamples)){
        for(const entry of cases){
          const pairs=Array.from({length:120},()=>storyCopy(kind,entry));
          check(pairs.map(pair=>pair[0]),24);
          if(kind!=='first')check(pairs.map(pair=>pair[1]),20);
          const before=familyPreference(rotationKey);
          for(let i=0;i<24;i++) {
            const item={...entry,quantity:[0,1,35,1440][i%4],fullness:i%4};
            reveal(kind,item,i*(kind==='first'?1:3));
            const detail=document.getElementById('award-detail');
            if(/undefined|NaN|#|@/.test(story.innerText)||detail.scrollHeight>detail.clientHeight+1||
                story.scrollWidth>story.clientWidth+1)issues.push(story.innerText);
            story.close();
          }
          if(before!==familyPreference(rotationKey))issues.push('Preview changed save order');
        }
      }
      for(const [feeds,diapers,memories,n] of [[0,0,0,8],[1,0,0,8],[0,1,0,8],[1,1,0,16],[1,1,1,8]]){
        const scenes=Array.from({length:80},()=>gardenCopy({feeds,diapers,memories}));
        check(scenes.map(scene=>scene[0]),20);
        check(scenes.map(scene=>scene[1]),n);
      }
      for(const kind of ['feed','diaper']) {
        for(const [period,hour] of [2,8,15,19].entries()){
          const label=storyLabel(kind,{epoch:new Date(2026,1,1,hour).getTime()/1000});
          if(!byHour[kind][period].split('|').includes(label))issues.push(label);
        }
      }
      const last=storyCopy('feed',storySamples.feed[0]);
      return {issues,last};
    });
    assert.deepEqual(result.issues,[]);
    await page.reload();
    const next=await page.evaluate(()=>storyCopy('feed',storySamples.feed[0]));
    assert.notEqual(next[0],result.last[0]);
    assert.notEqual(next[1],result.last[1]);
    for(const reducedMotion of ['no-preference','reduce']){
      await page.emulateMedia({reducedMotion});
      await page.evaluate(()=>showCeremony(dedication));
      assert.ok(await page.isVisible('#wax'));
      assert.equal(await page.isVisible('#dedication .moonrise'),false);
      await page.click('#wax');
      await page.waitForSelector('#parchment:not([inert])');
      assert.ok(await page.isVisible('#dedication .moonrise'));
      assert.ok(await page.evaluate(()=>document.activeElement===dedicationOpen));
      assert.equal(await page.isVisible('#dedication .gift'),false);
      assert.ok(await page.evaluate(()=>dedication.scrollWidth<=dedication.clientWidth));
      await page.click('#dedication-open');
      if(reducedMotion==='no-preference'){
        await page.waitForTimeout(1700);
        assert.ok(await page.isVisible('#dedication[data-celebrating]'));
      }
      await page.waitForSelector('#dedication',{state:'hidden',timeout:reducedMotion==='reduce'?1200:3200});
      await page.waitForSelector('#dedication-open:not([aria-disabled])',{state:'attached'});
    }
    assert.deepEqual(errors,[]);
    console.log('Story variety, preview isolation, narrow layouts, event times, garden branches and persistence passed.');
  } finally {await browser.close()}
})();
