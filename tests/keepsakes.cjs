const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const source = fs.readFileSync(require('node:path').join(__dirname,'../NurseryCompanionWeb/Dashboard.h'),'utf8');
const html = source.split('R"HTML(')[1].split(')HTML"')[0];

// Dad's phone, five hours after he last looked. Mom fed and changed the baby meanwhile.
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  try {
    const page = await browser.newPage({viewport:{width:390,height:820},isMobile:true,hasTouch:true,timezoneId:'America/New_York'});
    const now = Date.parse('2026-12-13T17:00:00Z')/1000;
    await page.addInitScript(lastVisit => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded','1');
      localStorage.setItem('nursery-dedication-seen','seen');
      localStorage.setItem('nursery-profile','2');
      localStorage.setItem('nursery-last-visit-2',String(lastVisit));
    }, now-5*3600);
    const errors = [], posts = [];
    page.on('pageerror', error => errors.push(error.message));
    const status = {temperatureC:21,humidity:43,storageReady:true,trendClockReady:true,historyVersion:1,familyVersion:11,
      keepsakeVersion:1,dataGeneration:0,recentCare:[]};
    const family = {birth:20260913,generation:0,revision:11,letters:[]};
    // [id, epoch, kind, subtype, quantity, fullness, notes, color, texture, seediness, requestId, who]
    const events = [[41,now-3600,0,2,40,0,'',0,0,0,7,1],[42,now-7200,1,1,0,2,'',0,0,0,8,1],[43,now-9000,0,1,12,0,'',0,0,0,9,2]];
    let hearts = [[0,43,1,now-9000,now-600]];
    let lines = [[20261213,1,now-1000,'You held my finger the whole feed.'],[20261113,1,now-30*86400,'First real smile.']];
    let growth = [[5,20261201,4500,560,370,1]];
    const signatures = ['',''];
    page.setDefaultTimeout(8000);
    await page.clock.setFixedTime(new Date(now*1000));
    await page.route('http://nursery.test/**', route => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname, query = url.searchParams;
      const fields = new URLSearchParams(req.postData() || '');
      if (path === '/') return route.fulfill({body:html,contentType:'text/html; charset=utf-8'});
      if (req.method() === 'POST' && path !== '/api/garden') posts.push([path, Object.fromEntries(fields)]);
      if (path === '/api/status') return route.fulfill({json:status});
      if (path === '/api/family') return route.fulfill({json:family});
      if (path === '/api/feed-timer') return route.fulfill({json:{timerId:0,timerSince:0}});
      if (path === '/api/firsts') return route.fulfill({json:{firsts:[],before:0,count:0}});
      if (path === '/api/garden') return route.fulfill({json:{feeds:5,diapers:4,feedsBy:[0,2,3],diapersBy:[0,2,2],sharedNights:1,
        memories:0,firsts:0,entries:9,medals:[0,0,0,0,0,0,0,0,0,0,0,0,0,now-86400],generation:0,version:1}});
      if (path === '/api/today' && !query.has('details')) {
        const care = [[now-20*86400,0,1,20,1],[now-20*86400+60,1,3,2,2],[now-19*86400,0,3,40,2]];
        return route.fulfill({json:care.filter(row=>row[0]>=+query.get('start') && row[0]<+query.get('end'))});
      }
      if (path === '/api/today') {
        const rows = events.filter(row=>row[1]>=+query.get('start') && row[1]<+query.get('end'));
        return route.fulfill({json:{events:rows,before:0,beforeEpoch:0,totals:[2,1],people:[0,2,1]}});
      }
      if (path === '/api/hearts') {
        if (req.method() === 'POST') {
          const heart = ['kind','id','from','epoch','at'].map(key=>+fields.get(key));
          hearts = hearts.filter(row=>!(row[0]===heart[0] && row[1]===heart[1] && row[2]===heart[2]));
          if (!fields.get('remove')) hearts.push(heart);
          status.keepsakeVersion++;
          return route.fulfill({json:{saved:true}});
        }
        return route.fulfill({json:{hearts}});
      }
      if (path === '/api/lines') {
        if (req.method() === 'POST') {
          const day = +fields.get('day'), author = +fields.get('author');
          lines = lines.filter(row=>!(row[0]===day && row[1]===author));
          if (fields.get('text')) lines.push([day,author,+fields.get('epoch'),fields.get('text')]);
          status.keepsakeVersion++;
          return route.fulfill({json:{saved:true}});
        }
        const days = (query.get('days') || '').split(',').map(Number);
        return route.fulfill({json:{lines:lines.filter(row=>query.has('days') ? days.includes(row[0]) :
          row[0]>=+query.get('from') && row[0]<=+query.get('to'))}});
      }
      if (path === '/api/growth') {
        if (req.method() === 'POST') {
          if (fields.get('remove')) growth = growth.filter(row=>row[0]!==+fields.get('id'));
          else growth.push([9,+fields.get('day'),+fields.get('grams'),+fields.get('length'),+fields.get('head'),+fields.get('author')]);
          status.keepsakeVersion++;
          return route.fulfill({json:{saved:true}});
        }
        return route.fulfill({json:{growth}});
      }
      if (path === '/api/signatures') {
        if (req.method() === 'POST') {
          signatures[+fields.get('author')-1] = fields.get('path');
          status.keepsakeVersion++;
          return route.fulfill({json:{saved:true}});
        }
        return route.fulfill({json:{signatures}});
      }
      return route.abort();
    });
    await page.goto('http://nursery.test/');

    // While you slept: only Mom's entries since Dad last looked, then a heart for each.
    await page.locator('#away-card').waitFor();
    assert.equal(await page.textContent('#away-title'), 'While you were away');
    assert.match(await page.textContent('#away-summary'), /^Mom looked after 1 feed and 1 change since 7:00\sAM\.$/);
    assert.equal(await page.locator('#away-list li').count(), 2);
    assert.equal(await page.textContent('#away-heart span'), 'Send Mom a heart');
    await page.locator('#away-heart').click();
    await page.locator('#away-card').waitFor({state:'hidden'});
    assert.equal(await page.textContent('#celebration-title'), 'Heart sent');
    assert.deepEqual(posts.filter(([path])=>path==='/api/hearts').map(([,f])=>[f.kind,f.id,f.from]), [['1','42','2'],['0','41','2']]);
    assert.ok(await page.evaluate(()=>Number(localStorage.getItem('nursery-last-visit-2'))) >= now);

    // Hearts from Mom for Dad's own feed.
    await page.locator('#hearts-card').waitFor();
    assert.equal(await page.textContent('#hearts-title'), 'Mom sent you a heart');
    assert.match(await page.textContent('#hearts-list'), /^For your feed at 9:30\sAM$/);
    await page.locator('#hearts-done').click();
    await page.locator('#hearts-card').waitFor({state:'hidden'});

    // Today in one line, and on this day a month ago.
    assert.equal(await page.textContent('#line-other .family-note'), 'You held my finger the whole feed.');
    await page.locator('#line-form textarea').fill('You laughed at the dog.');
    await page.locator('#line-form button').click();
    await page.waitForFunction(()=>document.getElementById('line-status').textContent.startsWith('Saved'));
    assert.deepEqual(lines.at(-1).slice(0,2), [20261213,2]);
    assert.equal(await page.textContent('#on-this-day small'), 'One month ago today · Mom');
    assert.equal(await page.textContent('#on-this-day .family-note'), 'First real smile.');

    // Three months today: the chapter gathers last month from compact rows.
    await page.locator('#chapter-open').waitFor();
    assert.equal(await page.textContent('#chapter-open span'), 'Month 3: a chapter');
    await page.locator('#chapter-open').click();
    await page.locator('#storybook[data-kind=chapter]').waitFor();
    assert.equal(await page.textContent('#award-title'), 'Month 3');
    const chapter = await page.textContent('#award-detail');
    assert.ok(chapter.includes('2 feeds and 1 change.'), chapter);
    assert.ok(chapter.includes('Mom logged 1 and Dad logged 2.'), chapter);
    assert.ok(chapter.includes('Latest weight: 9 lb 14.7 oz.'), chapter);
    assert.match(await page.textContent('#award-record'), /^Nov 13 – Dec 12$/);
    await page.locator('#storybook button').click();
    await page.locator('#storybook').waitFor({state:'hidden'});

    // A flower each in the garden, the split in the reflection and the shared-night medal.
    assert.equal(await page.locator('#garden-plants use[href="#buttercup"]').count(), 3);
    await page.locator('#reflect').click();
    assert.equal(await page.textContent('#award-record'), '5 feeds · 4 changes · Mom 4 · Dad 5');
    await page.locator('#storybook button').click();
    await page.locator('#storybook').waitFor({state:'hidden'});

    // Hearts in the journal: Mom's feed already has Dad's heart, and the toggle removes it.
    await page.locator('[data-view=journal]').click();
    await page.locator('#timeline li[data-id="41"] .heart-mark').waitFor();
    await page.locator('#timeline li[data-id="41"] .event-open').click();
    const heart = page.locator('#timeline li[data-id="41"] .heart-button');
    assert.equal(await heart.getAttribute('aria-pressed'), 'true');
    await heart.click();
    await page.waitForFunction(()=>!document.querySelector('#timeline li[data-id="41"] .heart-mark'));
    assert.equal(await heart.textContent(), 'Send Mom a heart');
    assert.equal(posts.at(-1)[1].remove, '1');
    assert.equal(await page.locator('#timeline li[data-id="43"] .heart-button').count(), 0);
    assert.equal(await page.locator('#timeline li[data-id="43"] .heart-mark').count(), 1);

    // Growing, in pounds and inches, stored as grams and millimetres.
    await page.locator('[data-view=firsts]').click();
    await page.locator('#growing summary').click();
    await page.locator('#growth-list li').first().waitFor();
    assert.match(await page.textContent('#growth-list li p'), /Dec 1, 2026 · 9 lb 14.7 oz · 22 in long · head 14.6 in · Mom/);
    await page.getByLabel('Measured on').fill('2026-12-12');
    await page.getByLabel('Weight (lb)').fill('10');
    await page.getByLabel('and oz').fill('4.5');
    await page.getByLabel('Length (in)').fill('22.5');
    await page.locator('#growth-save').click();
    await page.waitForFunction(()=>document.getElementById('growth-status').textContent.startsWith('Saved'));
    const saved = posts.findLast(([path])=>path==='/api/growth')[1];
    assert.deepEqual([saved.day,saved.grams,saved.length,saved.head,saved.author], ['20261212','4663','572','0','2']);
    await page.waitForFunction(()=>document.querySelectorAll('#growth-list li').length===2);
    assert.equal(await page.isVisible('#growth-chart'), true);

    // Our days collects both parents' lines.
    await page.locator('#our-days summary').click();
    await page.locator('#days-list li').first().waitFor();
    assert.equal(await page.locator('#days-list li').first().locator('p').count(), 2);

    // A signature drawn in Settings closes Dad's letters.
    await page.locator('#settings-open').click();
    await page.locator('#signature-pad').waitFor();
    const box = await page.locator('#signature-canvas').boundingBox();
    await page.mouse.move(box.x+20, box.y+60);
    await page.mouse.down();
    for (let i = 1; i <= 12; i++) await page.mouse.move(box.x+20+i*15, box.y+60-(i%3)*12);
    await page.mouse.up();
    await page.locator('#signature-save').click();
    await page.waitForFunction(()=>document.getElementById('signature-note').textContent.startsWith('Saved'));
    assert.match(signatures[1], /^M\d+ \d+(L\d+ \d+)+$/);
    await page.locator('#letter-settings summary').click();
    await page.locator('#letter-form textarea').fill('Thank you for tonight.');
    await page.locator('#preview-letter').click();
    await page.locator('#storybook[data-kind=letter]').waitFor();
    assert.equal(await page.isVisible('#award-signature'), true);
    assert.equal(await page.getAttribute('#award-signature path','d'), signatures[1]);
    await page.locator('#storybook button').click();
    await page.locator('#storybook').waitFor({state:'hidden'});

    // Late in the evening the page keeps the chosen appearance.
    await page.clock.setFixedTime(new Date('2026-12-14T04:00:00Z'));
    await page.evaluate(()=>render());
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme), 'light');

    // Family dates and the lullaby's notes, which come from a family's extras.json.
    assert.deepEqual(await page.evaluate(()=>{
      extras.dates=[{date:'12-13',title:'Our anniversary'},{date:'2019-12-13',title:'Moving day'}];
      const today=familyDay(new Date());
      extras.dates.shift();
      return [today,familyDay(new Date()),familyDay(new Date(2026,0,2)),pitch('A4'),Math.round(pitch('C5')*100),Math.round(pitch('F#3')*100)];
    }), ['Our anniversary','Moving day · 7 years','',440,52325,18500]);

    // The home-screen guide: hidden on a computer, offered once on an iPhone, kept in Settings.
    assert.ok(await page.locator('#home-tip').isHidden());
    await page.evaluate(()=>{ Object.defineProperty(navigator,'userAgent',{get:()=>'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'}); renderHomeTip(); });
    if (await page.locator('#settings-dialog').isVisible()) {
      assert.equal(await page.locator('#home-settings li').count(), 3);
      assert.deepEqual(await page.locator('[role=tab]').allTextContents(), ['Style','Lights','Device','Data']);
      await page.keyboard.press('Escape');
      await page.locator('#settings-dialog').waitFor({state:'hidden'});
    }
    await page.locator('[data-view=today]').tap();
    await page.locator('#home-tip').waitFor();
    assert.equal(await page.locator('#home-tip li').count(), 3);
    assert.match(await page.locator('#home-tip li').first().textContent(), /Share/);
    await page.locator('#home-tip-done').tap();
    await page.locator('#home-tip').waitFor({state:'hidden'});
    await page.evaluate(()=>renderHomeTip());
    assert.ok(await page.locator('#home-tip').isHidden());
    assert.equal(await page.locator('#home-settings li').count(), 3);
    assert.deepEqual(await page.locator('[role=tab]').allTextContents(), ['Style','Lights','Device','Data']);

    assert.deepEqual(errors, []);
    console.log('Away handoff, hearts, one line a day, on this day, chapters, a flower each, growth, our days, signatures, family dates and the home-screen guide passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
