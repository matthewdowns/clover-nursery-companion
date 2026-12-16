const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const source = fs.readFileSync(require('node:path').join(__dirname,'../NurseryCompanionWeb/Dashboard.h'),'utf8');
const html = source.split('R"HTML(')[1].split(')HTML"')[0];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  try {
    const page = await browser.newPage({viewport:{width:320,height:730},isMobile:true,hasTouch:true,timezoneId:'America/Chicago'});
    await page.addInitScript(() => { localStorage.setItem('nursery-dedication-seen','seen'); localStorage.setItem('nursery-profile','1'); });
    const errors = [];
    let offline = false;
    const writes = [];
    const effects = [];
    page.on('pageerror', error => console.error(error) || errors.push(error.message));
    const status = {temperatureC:21,humidity:43,storageReady:true,trendClockReady:true,historyVersion:1,lights:[1,0,0,15,1320,420,0,-1],dataGeneration:0,recentCare:[]};

    page.setDefaultTimeout(8000);
    await page.clock.setFixedTime(new Date('2026-12-13T17:00:00Z'));
    await page.route('http://nursery.test/**', route => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      if (path === '/') return route.fulfill({body:html,contentType:'text/html; charset=utf-8'});
      if (offline) return route.abort();
      const fields = new URLSearchParams(req.postData() || '');
      if(path==='/api/status')return route.fulfill({json:status});
      if(path==='/api/lights'){
        assert.equal(req.headers()['x-nursery-client'],'1');
        assert.equal(fields.get('generation'),'0');
        if(fields.get('action')==='save'){
          if(+fields.get('revision')!==status.lights[0])return route.fulfill({status:409,body:'Changed elsewhere'});
          writes.push(+fields.get('level'));
          status.lights=[status.lights[0]+1,...['level','mode','flags','start','end','night'].map(k=>+fields.get(k)),660];
        }
        if(fields.get('action')==='cue')effects.push(+fields.get('id'));
        return route.fulfill({json:{lights:status.lights,played:true}});
      }
      return route.abort();
    });
    await page.goto('http://nursery.test/');
    const click=id=>page.click('#'+id);
    const settled=()=>page.waitForFunction(()=>!writingLight && !lightPending);
    await click('settings-open');
    await click('tab-lights');
    await page.waitForSelector('#light-soft:enabled');
    assert.ok(await page.isDisabled('#light-test'));
    if(process.env.LIGHT_SHOTS){
      await page.waitForTimeout(450);
      await page.screenshot({path:process.env.LIGHT_SHOTS+'/light-start.png'});
    }
    await click('light-soft'); await settled();
    assert.equal(status.lights[1],8);
    if(process.env.LIGHT_SHOTS){
      await page.evaluate(()=>document.getElementById('prefs-lights').scrollTop=0);
      await page.waitForTimeout(600);
      await page.screenshot({path:process.env.LIGHT_SHOTS+'/lights.png'});
      await page.locator('#light-night').scrollIntoViewIfNeeded();
      await page.screenshot({path:process.env.LIGHT_SHOTS+'/lights2.png'});
    }
    await click('light-test');
    await page.waitForFunction(()=>document.querySelector('#light-note').textContent.includes('Left'));
    await page.selectOption('#light-mode',{index:2});await settled();
    await click('light-preview');
    await page.waitForFunction(()=>document.querySelector('#light-note').textContent.includes('Previewing'));
    assert.deepEqual(effects,[10,11]);
    await click('light-events');await settled();
    assert.equal(status.lights[3],14);
    await page.evaluate(()=>sendLightCue(4));
    assert.deepEqual(effects,[10,11]);
    await page.fill('#light-from','11:00');await settled();
    assert.ok(await page.isDisabled('#light-test'));
    await page.fill('#light-night','4');await settled();
    assert.equal(status.lights[6],4);
    await click('light-off');await settled();
    assert.equal(status.lights[1],0);
    await page.reload();await click('settings-open');await click('tab-lights');
    assert.equal(await page.inputValue('#light-mode'),'Duet');
    assert.equal(await page.inputValue('#light-from'),'11:00');
    assert.equal(await page.inputValue('#light-level'),'0');
    assert.ok(await page.isDisabled('#light-preview'));
    assert.equal(await page.evaluate(()=>document.querySelector('#prefs-lights').scrollWidth>document.querySelector('#prefs-lights').clientWidth),false);
    assert.deepEqual(errors,[]);
    console.log('Shared lights, preview, quiet hours, events, persistence, 0%, narrow screen passed');
  }finally {await browser.close()}
})();
