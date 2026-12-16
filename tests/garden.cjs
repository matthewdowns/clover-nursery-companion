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
    let offline = false;
    const writes = [];
    const firsts = [];
    page.on('pageerror', error => console.error(error) || errors.push(error.message));
    const status = {temperatureC:21,humidity:43,storageReady:true,trendClockReady:true,historyVersion:1,familyVersion:11,dataGeneration:0,recentCare:[]};

    page.setDefaultTimeout(8000);
    await page.clock.setFixedTime(new Date('2026-12-13T17:00:00Z'));
    const family={birth:20260228,generation:0,revision:11,letters:[[1,33,1,0,'Sample letter'],[2,34,1,1,'Feed letter']]};
    await page.route('http://nursery.test/**', route => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      if (path === '/') return route.fulfill({body:html,contentType:'text/html; charset=utf-8'});
      if (offline) return route.abort();
      const fields = new URLSearchParams(req.postData() || '');
      if(path==='/api/family'){
        if(req.method()==='GET') return route.fulfill({json:family});
        const slot=+fields.get('slot');
        assert.equal(+fields.get('revision'),family.revision);
        if(!slot) family.birth=+fields.get('birth');
        else {
          family.letters=family.letters.filter(row=>row[0]!==slot);
          if(!fields.has('remove')) family.letters.push([slot,39,+fields.get('when'),+fields.get('trigger'),fields.get('text')]);
        }
        status.familyVersion=++family.revision;
        return route.fulfill({json:{saved:true}});
      }
      if(path==='/api/garden') return route.fulfill({json:{feeds:7,diapers:5,allFeeds:20,allChanges:40,sharedNights:3,memories:0,entries:130,medals:[1797130800,1797030800,1796930800,1796830800,1796730800],firsts:2,early:1,both:1,bottle:1,generation:0,version:1}});
      if (path === '/api/status') return route.fulfill({json:status});
      if (path === '/api/today') return route.fulfill({json:{events:[],before:0,beforeEpoch:0,totals:[0,0]}});
      if (path === '/api/feed-timer') return route.fulfill({json:{timerId:0,timerSince:0}});
      if (path === '/api/feed' || path === '/api/diaper') {
        writes.push(path);
        return route.fulfill({json:{...status,savedId:writes.length}});
      }
      if (path === '/api/firsts') {
        if (req.method() === 'POST') {
          const [id, epoch, author] = ['id','epoch','author'].map(key => Number(fields.get(key)));
          firsts.unshift([id, epoch, author, fields.get('text')]);
        }
        return route.fulfill({json:{firsts,before:0,count:firsts.length}});
      }
      return route.abort();
    });
    await page.goto('http://nursery.test/');
    const click=selector=>page.locator(selector).first().click();
    await page.evaluate(()=>reveal('feed',{epoch:Date.now()/1000,subtype:2,quantity:40},0));
    assert.ok(await page.isVisible('.bottle'));
    await click('#storybook button');
    await page.waitForSelector('#reflect');
    assert.deepEqual(errors,[]);
    await click('#clover');
    await click('#reflect');
    assert.equal(await page.textContent('#award-record'),'7 feeds · 5 changes');
    await click('#storybook button');
    await click('#mail-alert');
    assert.equal(await page.textContent('#award-detail'),'Sample letter');
    await click('#storybook button');
    await click('[data-view=firsts]');
    await click('#milestones summary');
    assert.equal(await page.locator('#medals button').count(),9);
    // The path ahead: closest first, one medal per series, and the birthday countdown.
    assert.deepEqual(await page.locator('#path-list small').allTextContents(),
      ['20 of 25 feeds','40 of 50 changes','77 days to go']);
    assert.deepEqual(await page.evaluate(()=>pathAhead(garden).map(step=>step.caption).slice(3)),
      ['130 of 250 feeds and changes','3 of 7 nights shared','2 of 10 memories']);
    assert.equal(await page.evaluate(()=>nextStep('diaper').caption),'40 of 50 changes');
    assert.equal(await page.evaluate(()=>{state.historyVersion=2; const step=nextStep('feed'); state.historyVersion=1; return step.caption;}),'21 of 25 feeds');
    assert.equal(await page.locator('#medals small').first().textContent(),await page.evaluate(()=>medalDate(1797130800)));
    for(let replay=0;replay<2;replay++){
      await click('#medals button');
      assert.equal(await page.textContent('#award-title'),'Midnight Club');
      assert.equal(await page.getAttribute('.emblem use','href'),'#i-moon');
      await page.waitForSelector('.coin');
      await click('#storybook button');
      await page.waitForSelector('#storybook',{state:'hidden'});
    }
    await page.evaluate(()=>{
      lastAwards=lastAwards.filter(name=>!['Midnight Club','First Chapter'].includes(name));
      reveal('first',{author:1,text:'She smiled',epoch:Date.now()/1000});
      drawMedals();
    });
    assert.ok(await page.isVisible('.keepsake'));
    await click('#storybook button');
    await page.waitForSelector('.coin');
    assert.equal(await page.textContent('#award-title'),'Midnight Club');
    await click('#storybook button');
    await page.waitForSelector('.emblem use[href="#i-flower"]',{state:'attached'});
    assert.equal(await page.textContent('#award-title'),'First Chapter');
    await click('#storybook button');
    await page.waitForSelector('#storybook',{state:'hidden'});
    await click('#settings-open');
    await click('#letter-settings summary');
    await page.fill('[name=words]','A long message. '.repeat(24));
    await page.selectOption('[name=trigger]','2');
    await page.locator('#preview-letter').scrollIntoViewIfNeeded();
    await click('#preview-letter');
    await click('#storybook button');
    await click('#birthday-settings summary');
    await page.fill('[name=birth]','2026-01-31');
    await click('#birth-form button');
    await page.waitForFunction(()=>profile.birth===20260131);
    assert.equal(await page.evaluate(()=>ageLabel(new Date(2026,1,28))),'1 month old');
    assert.deepEqual(await page.evaluate(()=>{
      const earned=earnedMedals({medals:[]},new Date(2027,0,31));
      return earned.map(m=>localDay(new Date(m[3]*1000)));
    }),['2027-01-31','2026-07-31','2026-04-30','2026-02-28','2026-02-07']);
    const times=await page.evaluate(()=>[new Date(2026,10,1,5),new Date(2026,10,2,0)].map(d=>d.getTime()/1000));
    await page.route('**/api/garden',route=>{
      const form=new URLSearchParams(route.request().postData());
      const epoch=Number(form.get('midnight'));
      return route.fulfill({json:{medals:[epoch],feedTimes:epoch?[]:times}});
    });
    assert.equal(await page.evaluate(async()=>(await syncGarden(new Date(),careGeneration)).medals[0]),times[1]);
    await page.unroute('**/api/garden');
    assert.equal(await page.inputValue('[name=words]'),'A long message. '.repeat(24));
    await click('#letter-form button');
    await page.waitForFunction(()=>profile.letters.length===3);
    assert.equal(family.letters.at(-1)[3],2);
    await click('#settings-close');
    await click('[data-view=today]');
    await click('[data-event=feed]');
    await click('#entry-kind label:nth-child(2)');
    await page.fill('#entry-quantity','3');
    await click('#entry-cancel');
    await page.evaluate(()=>{state.lastDiaper=Date.now()/1000; renderMail()});
    assert.ok(await page.isVisible('#mail-alert'));
    await page.evaluate(()=>applyCareGeneration(2));
    assert.equal(await page.inputValue('[name=words]'),'');
    assert.equal(await page.locator('#medals button').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Garden checks passed');
  } finally {await browser.close()}
})();
