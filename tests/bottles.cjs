const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const source = fs.readFileSync(require('node:path').join(__dirname,'../NurseryCompanionWeb/Dashboard.h'),'utf8');
const html = source.split('R"HTML(')[1].split(')HTML"')[0];

// Bottles in milliliters, with decimals. Entries saved in ounces keep their stored amount.
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'America/Chicago'});
    await page.clock.setFixedTime(new Date('2026-12-12T18:00:00Z'));
    await page.addInitScript(() => { localStorage.setItem('nursery-dedication-seen','seen'); localStorage.setItem('nursery-profile','2'); });
    page.setDefaultTimeout(8000);
    const errors = [], writes = [];
    page.on('pageerror', error => errors.push(error.message));
    const now = Date.parse('2026-12-12T18:00:00Z') / 1000;
    const rows = [[72,now-600,0,3,10625,0,'',0,0,0,4,1], [71,now-7200,0,2,30,0,'',0,0,0,3,1]];
    const status = {temperatureC:21,humidity:43,storageReady:true,trendClockReady:true,historyVersion:1,dataGeneration:0,
      lastFeed:rows[0][1],lastDiaper:0,feedDetails:[3,10625,1,0],bottleDetails:[3,10625],diaperDetails:[0,0,0],nursing:[0,0],
      recentCare:rows.map(row => [row[0],row[1],0,row[3],row[4],1])};
    await page.route('http://nursery.test/**', route => {
      const req = route.request(), path = new URL(req.url()).pathname;
      if (path === '/') return route.fulfill({body:html,contentType:'text/html; charset=utf-8'});
      if (path === '/api/status') return route.fulfill({json:status});
      if (path === '/api/today') return route.fulfill({json:{events:rows,before:0,beforeEpoch:0,totals:[2,0]}});
      if (path === '/api/feed') {
        writes.push(new URLSearchParams(req.postData()));
        return route.fulfill({json:{...status,savedId:90+writes.length}});
      }
      return route.abort();
    });
    const amount = page.locator('#entry-quantity'), dialog = page.locator('#entry-dialog');
    const open = async () => {
      await page.goto('http://nursery.test/');
      await page.locator('#recent-care-list .event-line').first().waitFor();
    };
    const save = async () => {
      const before = writes.length;
      await page.locator('#entry-save').tap();
      await dialog.waitFor({state:'hidden'});
      assert.equal(writes.length, before + 1);
      return writes.at(-1).get('quantity');
    };
    await open();
    assert.deepEqual(await page.locator('#recent-care-list .event-line').allTextContents(),
      ['Formula · 62.5 mL · Mom','Bottled breast milk · 88.7 mL · Mom']);

    for (const [typed, stored] of [['60','10600'],['62.5','10625'],['62.25','10623'],['0.1','10001'],['999','19990'],['','0']]) {
      await open();
      await page.locator('[data-event=feed]').first().tap();
      assert.equal(await page.locator('#quantity-label').textContent(), 'Amount (mL, optional)');
      await amount.fill(typed);
      assert.equal(await save(), stored, typed);
    }

    await open();
    await page.locator('[data-event=feed]').first().tap();
    await amount.fill('1000');
    assert.equal(await amount.evaluate(input => input.validity.valid), false);
    await page.locator('#repeat-bottle').tap();
    assert.equal(await amount.inputValue(), '62.5');
    assert.equal(await save(), '10625');

    // Editing the entry in ounces: untouched, it is stored as before. A new amount is in milliliters.
    for (const [typed, stored] of [[undefined,'30'],['90.5','10905']]) {
      await open();
      await page.locator('[data-view=journal]').tap();
      await page.locator('#timeline [data-id="71"] .event-open').tap();
      await page.locator('#timeline [data-id="71"]').getByRole('button',{name:/^Edit/}).tap();
      assert.equal(await amount.inputValue(), '88.7');
      if (typed) await amount.fill(typed);
      assert.equal(await save(), stored);
    }
    assert.deepEqual(errors, []);
    console.log('Bottle amounts passed');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
