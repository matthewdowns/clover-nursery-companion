const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../NurseryCompanionWeb/Dashboard.h'),'utf8');
const html = source.split('R"HTML(')[1].split(')HTML"')[0];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  try {
    const page = await browser.newPage({viewport:{width:320,height:730},isMobile:true,hasTouch:true,timezoneId:'America/Chicago'});
    await page.clock.setFixedTime(new Date('2026-12-12T18:00:00Z'));
    await page.addInitScript(() => { localStorage.setItem('nursery-dedication-seen','seen'); localStorage.setItem('nursery-profile','1'); });
    const errors = [];
    const stamp = value => Date.parse(value) / 1000;
    let rows = [
      [71,stamp('2026-12-12T17:45:00Z'),0,2,35,0,'Finished the bottle.',0,0,0,3],
      [68,stamp('2026-12-12T16:22:00Z'),1,1,0,2,'Changed after a nap.',0,0,0,2],
      [66,stamp('2026-12-11T18:31:00Z'),1,3,0,3,'Used the last diaper.',0,0,0,1]
    ];
    let version = 1;
    let reads=0;
    for(let i=0;i<12;i++)rows.push([80+i,rows[2][1]-i*60,1,1,0,2,'Note '+i,0,0,0,1]);
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.hostname !== 'nursery.test') return route.abort();
      if (url.pathname === '/') return route.fulfill({body:html,contentType:'text/html; charset=utf-8'});
      if (url.pathname === '/api/status') return route.fulfill({json:{temperatureC:21,humidity:43,
        storageReady:true,trendClockReady:true,historyVersion:version,dataGeneration:0,
        lastFeed:rows[0]?.[1] || 0,lastDiaper:rows[1]?.[1] || 0,
        recentCare:rows.slice(0,3).map(([id,epoch,kind,subtype,quantity,fullness])=>[id,epoch,kind,subtype,kind ? fullness : quantity])}});
      if (url.pathname === '/api/today') {
        reads++; const start = Number(url.searchParams.get('start'));
        const end = Number(url.searchParams.get('end'));
        const events = rows.filter(([,epoch]) => epoch >= start && epoch < end);
        return route.fulfill({json:{events,before:0,beforeEpoch:0,totals:[1,2]}});
      }
      if (url.pathname === '/api/feed-timer') return route.fulfill({json:{timerId:0,timerSince:0}});
      return route.abort();
    });
    await page.goto('http://nursery.test/');
    await page.locator('#temperature').getByText(/°F/).waitFor();
    assert.equal(reads,0);
    const view = async name => {
      await page.locator('[data-view='+name+']').tap();
      await page.locator('#view-'+name).waitFor();
    };
    await view('journal');
    await page.locator('#previous-day').tap();
    await page.locator('[data-journal-kind=diaper]').tap();
    const target=page.locator('#timeline [data-id="89"] .event-open');
    await target.tap();
    await page.waitForFunction(()=>document.querySelector('#journal-entry-89')?.hidden===false);
    const y=await page.evaluate(()=>scrollY);
    assert.ok(y>0);
    const url=page.url();
    await view('today');await view('journal');
    assert.equal(page.url(),url);
    assert.equal(await target.getAttribute('aria-expanded'),'true');
    assert.ok(Math.abs(await page.evaluate(()=>scrollY)-y)<2);
    await view('today');
    await page.locator('#recent-care-list li').first().locator('button').tap();
    await page.getByText('Finished the bottle.',{exact:true}).waitFor();
    await view('today');
    await page.locator('[data-event=diaper]').first().tap();
    await page.locator('#more-details summary').tap();
    await page.locator('#entry-notes').fill('Do not lose this.');
    await page.keyboard.press('Escape');
    await page.locator('#discard-keep').tap();
    await page.locator('#discard-dialog').waitFor({state:'hidden'});
    assert.equal(await page.locator('#entry-notes').inputValue(),'Do not lose this.');
    await page.locator('#entry-cancel').tap();
    await page.locator('#discard-confirm').tap();
    await page.locator('#entry-dialog').waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('Hidden journal stays idle, date, filter, scroll, open row, recent shortcut, and unsaved-note protection passed.');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
