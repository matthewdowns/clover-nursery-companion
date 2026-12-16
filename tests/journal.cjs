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
        // The journal's own reads ask for details. The feeding rhythm reads a light day.
        const start = Number(url.searchParams.get('start'));
        if (!url.searchParams.has('details')) return route.fulfill({json:rows.filter(([,epoch]) => epoch >= start).map(([,epoch,kind]) => [epoch,kind,0,0,0])});
        reads++;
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
    // The usual gap between sittings: a top-up joins its feed and overnight gaps are left out.
    assert.deepEqual(await page.evaluate(() => {
      const hour = 3600;
      return [gapLabel(feedGap([0, 2 * hour, 2 * hour + 1200, 5 * hour, 7.67 * hour, 18 * hour])), feedGap([0, hour, 2 * hour])];
    }), ['2h 40m', 0]);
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
    // A tap on the dimmed page works like Escape, so the note is protected first.
    await page.touchscreen.tap(160,8);
    await page.locator('#discard-dialog').waitFor();
    await page.waitForTimeout(450);
    await page.touchscreen.tap(160,8);
    await page.locator('#discard-dialog').waitFor({state:'hidden'});
    assert.ok(await page.locator('#entry-dialog').isVisible());
    // A drag that starts inside the sheet and ends outside it leaves the sheet open.
    const title = await page.locator('#entry-title').boundingBox();
    await page.mouse.move(title.x+20,title.y+10);
    await page.mouse.down();
    await page.mouse.move(160,8);
    await page.mouse.up();
    await page.waitForTimeout(300);
    assert.ok(await page.locator('#entry-dialog').isVisible());
    assert.ok(!await page.locator('#discard-dialog').isVisible());
    await page.locator('#entry-cancel').tap();
    await page.locator('#discard-confirm').tap();
    await page.locator('#entry-dialog').waitFor({state:'hidden'});
    // With nothing typed, a tap outside simply closes the sheet.
    await page.locator('[data-event=feed]').first().tap();
    await page.locator('#entry-dialog').waitFor();
    await page.waitForTimeout(450);
    await page.touchscreen.tap(160,8);
    await page.locator('#entry-dialog').waitFor({state:'hidden'});
    // A sideways swipe turns the journal day like the arrows; a mostly vertical drag does not.
    await view('journal');
    const swipeDay = (dx, dy = 0) => page.evaluate(([dx, dy]) => {
      const target = document.getElementById('timeline');
      const point = (x, y) => new Touch({identifier:1, target, clientX:x, clientY:y});
      target.dispatchEvent(new TouchEvent('touchstart', {bubbles:true, touches:[point(160, 300)], changedTouches:[point(160, 300)]}));
      target.dispatchEvent(new TouchEvent('touchend', {bubbles:true, touches:[], changedTouches:[point(160 + dx, 300 + dy)]}));
    }, [dx, dy]);
    await swipeDay(100, 80);
    assert.equal(await page.textContent('#today'), 'Today');
    await swipeDay(100);
    assert.equal(await page.textContent('#today'), 'Yesterday');
    await swipeDay(-100);
    assert.equal(await page.textContent('#today'), 'Today');
    await swipeDay(-100);
    assert.equal(await page.textContent('#today'), 'Today');
    await view('today');
    // A backup in the board's format: two records, the first with a note, the second removed.
    const backup = await page.evaluate(() => {
      const note = new TextEncoder().encode('Hi');
      const body = new Uint8Array(32 * 2 + note.length);
      const view = new DataView(body.buffer);
      view.setUint32(0, 1781000000, true); view.setUint32(4, 1, true); body[31] = note.length; body.set(note, 32);
      view.setUint32(34, 1781000600, true); view.setUint32(38, 2, true); body[34 + 26] = 1; body[34 + 30] = 0x80;
      const pack = data => {
        const file = new Uint8Array(16 + data.length + 4);
        const out = new DataView(file.buffer);
        file.set(new TextEncoder().encode('NURSERY4'));
        out.setUint32(8, 2, true); out.setUint32(12, data.length, true); file.set(data, 16);
        let checksum = 2166136261;
        for (const byte of data) checksum = Math.imul(checksum ^ byte, 16777619);
        out.setUint32(16 + data.length, checksum >>> 0, true);
        return file.buffer;
      };
      const tryParse = data => { try { return parseCareBackup(pack(data)); } catch (error) { return error.message; } };
      const zeroInNote = body.slice(); zeroInNote[33] = 0;
      return [tryParse(body), tryParse(zeroInNote), tryParse(body.subarray(0, 60))];
    });
    assert.deepEqual(backup, [{slots:2, records:1, earliest:1781000000, latest:1781000000}, 'Invalid record', 'Invalid backup size']);
    assert.deepEqual(errors,[]);
    console.log('Hidden journal stays idle, date, filter, scroll, open row, recent shortcut, unsaved-note protection, tap-outside closing, day swipes, feeding rhythm and backup checks passed.');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
