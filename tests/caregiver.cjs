const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const source = fs.readFileSync(require('node:path').join(__dirname,'../NurseryCompanionWeb/Dashboard.h'),'utf8');
const html = source.split('R"HTML(')[1].split(')HTML"')[0];

// Signed in as Dad: greeting, shared timer, journal split, Settings and letters between the parents.
async function personal(browser, rows, base) {
  const page = await browser.newPage({viewport:{width:320,height:730},isMobile:true,hasTouch:true,timezoneId:'America/Chicago'});
  await page.clock.setFixedTime(new Date('2026-12-12T18:00:00Z'));
  await page.addInitScript(() => { localStorage.setItem('nursery-dedication-seen','seen'); localStorage.setItem('nursery-profile','2'); });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const now = Date.parse('2026-12-12T18:00:00Z') / 1000;
  // The status poll carries the shared feed timer.
  const status = {...base, familyVersion:4, timerId:9, timerSince:now-125, timerBy:1};
  const family = {birth:0, revision:4, generation:0, letters:[
    [1,101,now-600,0,'Thank you for last night.',1,2],
    [2,102,now-600,0,'Dad wrote this for Mom.',2,1],
    [3,103,now+86400,0,'A surprise for tomorrow.',1,2],
    [4,104,now-7200,1,'For after your next feed.',1,2]
  ]};
  const saved = [];
  await page.route('http://nursery.test/**', route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const fields = new URLSearchParams(req.postData() || '');
    if (path === '/') return route.fulfill({body:html,contentType:'text/html; charset=utf-8'});
    if (path === '/api/status') return route.fulfill({json:status});
    if (path === '/api/today') return route.fulfill({json:{events:rows,before:0,beforeEpoch:0,totals:[1,2],people:[1,1,1]}});
    if (path === '/api/garden') return route.fulfill({json:{feeds:1,diapers:2,memories:0,entries:3,medals:[],firsts:0,generation:0,version:status.historyVersion}});
    if (path === '/api/family') {
      if (req.method() === 'POST') { saved.push(fields); status.familyVersion = ++family.revision; return route.fulfill({json:{saved:true}}); }
      return route.fulfill({json:family});
    }
    return route.abort();
  });
  await page.goto('http://nursery.test/');
  await page.locator('#today-date').getByText(/^Good afternoon, Dad · Saturday, Dec 12$/).waitFor();
  await page.locator('#shared-feed-timer').getByText('Breastfeeding timer · 2:05 · Mom').waitFor();

  // Letters: Mom's letter for Dad arrives; Dad's own letter and one waiting for Mom's feed do not.
  await page.locator('#mail-alert').getByText('A letter from Mom').waitFor();
  assert.deepEqual(await page.locator('#letters button').allTextContents(), ['From Mom · New']);
  await page.locator('#mail-alert').tap();
  await page.locator('#storybook').waitFor();
  assert.equal(await page.locator('#award-label').textContent(), 'A letter from Mom');
  assert.equal(await page.locator('#award-record').textContent(), 'With love, Mom');
  await page.locator('#storybook button').first().tap();
  await page.locator('#storybook').waitFor({state:'hidden'});
  status.feedDetails = [2,35,2];
  status.historyVersion++;
  await page.evaluate(() => refresh());
  await page.waitForFunction(() => document.querySelectorAll('#letters button').length === 2);

  // Settings: who you are, and letters still on their way to you stay sealed.
  await page.locator('#settings-open').tap();
  assert.match(await page.locator('#you-summary').textContent(), /knows you as Dad/);
  const slots = page.locator('[name=slot] option');
  assert.equal(await slots.nth(2).textContent(), 'Letter 3 · Sealed for you');
  assert.equal(await slots.nth(2).evaluate(option => option.disabled), true);
  assert.match(await slots.nth(1).textContent(), /^Letter 2 · For Mom · /);
  assert.equal(await page.locator('[name=slot]').inputValue(), '5');
  assert.equal(await page.locator('[name=to]').inputValue(), '1');
  assert.equal(await page.locator('[name=to] option[value="2"]').evaluate(option => option.disabled), true);
  assert.equal(await page.locator('[name=trigger] option[value="1"]').textContent(), 'After Mom’s next feed');
  await page.locator('#letter-settings summary').tap();
  await page.locator('[name=words]').fill('You are doing beautifully.');
  await page.locator('#letter-form button[type=submit]').tap();
  await page.waitForFunction(() => document.getElementById('family-status').textContent.includes('saved'));
  assert.deepEqual(['slot','from','to','text'].map(key => saved[0].get(key)), ['5','2','1','You are doing beautifully.']);
  await page.locator('#you-switch').tap();
  await page.locator('#profile-dialog').waitFor();
  await page.locator('#profile-dialog').getByRole('button',{name:'Mom'}).tap();
  await page.locator('#profile-dialog').waitFor({state:'hidden'});
  await page.locator('#today-date').getByText(/^Good afternoon, Mom/).waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('#letters button')].map(b => b.textContent).join() === 'From Dad · New');

  // The journal shows how the day was shared.
  await page.locator('[data-view=journal]').tap();
  await page.locator('#journal-totals').getByText('Shared: Mom 1 · Dad 1').waitFor();
  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  try {
    const page = await browser.newPage({viewport:{width:320,height:730},isMobile:true,hasTouch:true,timezoneId:'America/Chicago'});
    await page.clock.setFixedTime(new Date('2026-12-12T18:00:00Z'));
    await page.addInitScript(() => localStorage.setItem('nursery-dedication-seen','seen'));
    page.setDefaultTimeout(8000);
    const errors = [];
    const writes = [];
    const firsts = [];
    const stamp = value => Date.parse(value) / 1000;
    const rows = [
      [71,stamp('2026-12-12T17:45:00Z'),0,2,35,0,'',0,0,0,3,1],
      [68,stamp('2026-12-12T16:22:00Z'),1,1,0,2,'',0,0,0,2,2],
      [66,stamp('2026-12-12T15:31:00Z'),1,3,0,3,'',0,0,0,1,0]
    ];
    const status = {temperatureC:21,humidity:43,storageReady:true,trendClockReady:true,historyVersion:1,dataGeneration:0,
      lastFeed:rows[0][1],lastDiaper:rows[1][1],feedDetails:[2,35,1,0],diaperDetails:[1,2,2],
      nursing:[stamp('2026-12-12T16:50:00Z'),1],
      recentCare:rows.map(([id,epoch,kind,subtype,quantity,fullness,,,,,,who])=>[id,epoch,kind,subtype,kind ? fullness : quantity,who])};
    page.on('pageerror', error => errors.push(error.message));
    await page.route('http://nursery.test/**', route => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      const fields = new URLSearchParams(req.postData() || '');
      if (path === '/') return route.fulfill({body:html,contentType:'text/html; charset=utf-8'});
      if (path === '/api/status') return route.fulfill({json:status});
      if (path === '/api/today') return route.fulfill({json:{events:rows,before:0,beforeEpoch:0,totals:[1,2]}});
      if (path === '/api/feed-timer') return route.fulfill({json:{timerId:0,timerSince:0}});
      if (path === '/api/feed' || path === '/api/diaper') {
        writes.push(fields);
        return route.fulfill({json:{...status,savedId:90}});
      }
      if (path === '/api/firsts') {
        if (req.method() === 'POST') firsts.unshift([Number(fields.get('id')),Number(fields.get('epoch')),Number(fields.get('author')),fields.get('text')]);
        return route.fulfill({json:{firsts,before:0,count:firsts.length}});
      }
      return route.abort();
    });
    await page.goto('http://nursery.test/');

    // First visit: ask once, then remember on this browser.
    const picker = page.locator('#profile-dialog');
    await picker.waitFor();
    assert.ok(await page.locator('#profile-open').isHidden());
    assert.deepEqual(await picker.locator('.profile-initial').allTextContents(), ['M','D']);
    await picker.getByRole('button',{name:'Dad'}).tap();
    await picker.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(() => localStorage.getItem('nursery-profile')), '2');
    assert.equal((await page.locator('#profile-open').textContent()).trim(), 'DDad');
    await page.reload();
    await page.locator('#temperature').getByText(/°F/).waitFor();
    assert.ok(await picker.isHidden());

    // Who did what is shown everywhere an entry appears.
    await page.locator('#feed-meta').getByText(/Mom$/).waitFor();
    assert.match(await page.locator('#diaper-meta').textContent(), /· Dad$/);
    assert.deepEqual(await page.locator('#recent-care-list .event-line').allTextContents(),
      ['Bottled breast milk · 3.5 fl oz · Mom','Wet (pee) · Medium · Dad','Wet and dirty · Heavy']);
    await page.locator('[data-view=journal]').tap();
    await page.locator('#timeline [data-id="68"] .event-line').getByText('Wet (pee) · Medium · Dad').waitFor();

    // Saving signs the entry without asking.
    await page.locator('[data-view=today]').tap();
    await page.locator('[data-event=diaper]').first().tap();
    await page.locator('#entry-kind label').first().tap();
    await page.locator('#entry-save').tap();
    await page.waitForFunction(() => document.querySelector('#entry-dialog').open === false);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].get('caregiver'), '2');
    await page.locator('#storybook').waitFor();
    await page.locator('#storybook button').first().tap();
    await page.locator('#storybook').waitFor({state:'hidden'});

    // Only Mom nurses in this profile: Dad's feed form offers bottles and formula, and starts on
    // his last bottle after Mom's nursing. Editing Mom's nursing entry keeps the choice.
    await page.locator('[data-event=feed]').first().tap();
    assert.deepEqual(await page.locator('#entry-kind input').evaluateAll(inputs => inputs.map(input => input.value)), ['2','3']);
    await page.locator('#entry-cancel').tap();
    await page.locator('#entry-dialog').waitFor({state:'hidden'});
    const saved = await page.evaluate(() => [state.feedDetails, state.bottleDetails]);
    const board = [status.feedDetails, status.bottleDetails];
    // On the pretend board too, because the page may ask it again at any moment.
    [status.feedDetails, status.bottleDetails] = [[1,14,1,2], [3,20,2]];
    await page.evaluate(() => { state.feedDetails = [1,14,1,2]; state.bottleDetails = [3,20,2]; });
    await page.locator('[data-event=feed]').first().tap();
    assert.equal(await page.locator('#entry-kind input:checked').getAttribute('value'), '3');
    assert.equal(await page.evaluate(() => { populateTypes('feed', 1); return entryKind.querySelectorAll('input').length; }), 3);
    await page.locator('#entry-cancel').tap();
    await page.locator('#entry-dialog').waitFor({state:'hidden'});
    // Put the board's last feed back, rather than wait for the next status poll.
    [status.feedDetails, status.bottleDetails] = board;
    await page.evaluate(([feed, bottle]) => { state.feedDetails = feed; state.bottleDetails = bottle; }, saved);
    await page.locator('#profile-open').tap();
    await picker.waitFor();
    await picker.getByRole('button',{name:'Mom'}).tap();
    await picker.waitFor({state:'hidden'});

    // A new feed starts on the last type, suggests the other breast and takes a quick time.
    assert.equal(await page.locator('#feed-next').textContent(), 'Right side next');
    await page.locator('[data-event=feed]').first().tap();
    assert.equal(await page.locator('#entry-kind input').count(), 3);
    assert.equal(await page.locator('#entry-kind input:checked').getAttribute('value'), '2');
    assert.ok(await page.locator('#entry-side').isHidden());
    await page.locator('#entry-kind label').first().tap();
    assert.equal(await page.locator('#entry-side input:checked').getAttribute('value'), '2');
    await page.locator('#entry-ago label', {hasText:'30 min ago'}).tap();
    assert.ok(await page.locator('#entry-when').isHidden());
    await page.locator('#entry-save').tap();
    await page.waitForFunction(() => document.querySelector('#entry-dialog').open === false);
    assert.equal(writes[1].get('subtype'), '1');
    assert.equal(writes[1].get('side'), '2');
    assert.equal(Number(writes[1].get('epoch')), stamp('2026-12-12T17:30:00Z'));
    await page.locator('#storybook').waitFor();
    assert.match(await page.locator('#award-record').textContent(), /Breastfeeding · Right side/);
    await page.locator('#storybook button').first().tap();
    await page.locator('#storybook').waitFor({state:'hidden'});
    // Other time opens the field; an edit shows its saved time.
    await page.locator('[data-event=feed]').first().tap();
    await page.locator('#entry-ago label', {hasText:'Other time'}).tap();
    assert.ok(await page.locator('#entry-when').isVisible());
    await page.locator('#entry-cancel').tap();
    await page.locator('#entry-dialog').waitFor({state:'hidden'});
    assert.deepEqual(await page.evaluate(() => {
      const now = Date.now() / 1000, results = [];
      for (const nursing of [[now - 3600, 2], [now - 50000, 1], [now - 60, 3]]) {
        state.nursing = nursing;
        results.push(suggestedSide());
      }
      return [...results, eventDetails('feed', 1, 14, 3).join(' · '), eventDetails('feed', 2, 30, 1).join(' · ')];
    }), [1, 0, 0, 'Breastfeeding · Both sides · 14 min', 'Bottled breast milk · 3 fl oz']);
    await page.locator('#profile-open').tap();
    await picker.waitFor();
    await picker.getByRole('button',{name:'Dad'}).tap();
    await picker.waitFor({state:'hidden'});

    // Firsts are signed by the same profile; the author choice is only for a guest.
    await page.locator('[data-view=firsts]').tap();
    // An empty book opens the composer by itself.
    await page.waitForFunction(() => composer.open);
    assert.ok(await page.locator('#memory-author').isHidden());
    await page.getByLabel('Happened on').fill('2026-12-10');
    await page.locator('#compose-first textarea').fill('You laughed at the dog.');
    await page.getByText('Save memory',{exact:true}).tap();
    await page.locator('#storybook').waitFor();
    assert.equal(firsts[0][2], 2);
    await page.locator('#storybook button').first().tap();
    await page.locator('#storybook').waitFor({state:'hidden'});

    // Switching is one tap from the header.
    await page.locator('#profile-open').tap();
    await picker.waitFor();
    assert.equal(await picker.getByRole('button',{name:'Dad'}).getAttribute('aria-pressed'), 'true');
    await picker.getByRole('button',{name:/Someone else/}).tap();
    await picker.waitFor({state:'hidden'});
    assert.equal((await page.locator('#profile-open').textContent()).trim(), 'Guest');
    assert.equal(await page.locator('#memory-author').evaluate(label => label.hidden), false);
    assert.equal(await page.getByLabel('Written by').inputValue(), '');

    // Entries moved between phones keep who made them.
    const moved = await page.evaluate(() => parsePendingTransfer({format:pendingTransferFormat,version:1,entries:[
      {event:'feed',payload:{epoch:1797000000,requestId:5,subtype:3,quantity:20,notes:'',caregiver:'1'},savedAt:1}]}));
    assert.equal(moved[0].payload.caregiver, 1);
    await assert.rejects(page.evaluate(() => parsePendingTransfer({format:pendingTransferFormat,version:1,entries:[
      {event:'feed',payload:{epoch:1797000000,requestId:5,subtype:3,notes:'',caregiver:3}}]})));
    assert.deepEqual(errors, []);
    await page.close();
    await personal(browser, rows, status);
    console.log('Caregiver picker, remembered choice, bylines, signed entries and Firsts, nursing author, switching and transfer passed.');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
