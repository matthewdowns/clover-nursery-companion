const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../NurseryCompanionWeb/Dashboard.h'),'utf8');
const html = source.split('R"HTML(')[1].split(')HTML"')[0];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  try {
    const page = await browser.newPage({viewport:{width:390,height:820},isMobile:true,hasTouch:true});
    await page.addInitScript(() => { localStorage.setItem('nursery-dedication-seen','seen'); localStorage.setItem('nursery-profile','guest'); });
    const errors = [];
    await page.clock.setFixedTime(new Date('2026-12-13T17:00:00Z'));
    const firsts = Array.from({length:16},(_,i)=>[i+1,1796601600-i*86400,(i%2)+1,'Baby laughed when we sang together.']);
    page.on('pageerror', error => errors.push(error.message));
    const status = {temperatureC:21,humidity:43,storageReady:true,trendClockReady:true,historyVersion:1,dataGeneration:0,recentCare:[]};

    await page.route('**/*', route => {
      const req = route.request();
      if (new URL(req.url()).hostname !== 'nursery.test') return route.abort();
      const path = new URL(req.url()).pathname;
      if (path === '/') return route.fulfill({body:html,contentType:'text/html; charset=utf-8'});
      const fields = new URLSearchParams(req.postData() || '');
      if (path === '/api/garden') return route.fulfill({json:{firsts:firsts.length,generation:0,
        medals:[0,1796601600,1796601600-7*86400,1796901600],feedTimes:[]}});
      if (path === '/api/status') return route.fulfill({json:status});
      const query = new URL(req.url()).searchParams;
      if (path === '/api/today' && !query.has('details')) {
        // Compact rows for the book's month summaries: [epoch, kind, subtype, amount, who].
        const care = [[1794344400,0,1,15,1],[1794348000,1,1,0,2],[1796137200,0,2,30,2]];
        return route.fulfill({json:care.filter(row=>row[0]>=+query.get('start') && row[0]<+query.get('end'))});
      }
      if (path === '/api/today') return route.fulfill({json:{events:[],before:0,beforeEpoch:0,totals:[0,0]}});
      if (path === '/api/lines') return route.fulfill({json:{lines:[[20261120,1,1795700000,'A line <b>stays text</b>']]}});
      if (path === '/api/growth') return route.fulfill({json:{growth:[[6,20261201,4500,560,370,2],[5,20261101,3600,520,350,1]]}});
      if (path === '/api/signatures') return route.fulfill({json:{signatures:['M10 50L80 40L150 60','<script>']}});
      if (path === '/api/device') return route.fulfill({json:{careSlotsUsed:3,careSlotLimit:4000}});
      if (path === '/api/feed-timer') return route.fulfill({json:{timerId:0,timerSince:0}});
      if (path === '/api/firsts') {
        if (req.method() === 'POST') {
          const [id, epoch, author] = ['id','epoch','author'].map(key => Number(fields.get(key)));
          assert.equal(fields.get('generation'),String(status.dataGeneration));
          firsts.unshift([id,epoch,author,fields.get('text')]);
        }
        const before=Number(new URL(req.url()).searchParams.get('before'))||firsts.length;
        const from=firsts.length-before;
        return route.fulfill({json:{firsts:firsts.slice(from,from+12),before:Math.max(0,before-12),count:firsts.length}});
      }
      return route.abort();
    });
    await page.goto('http://nursery.test/');
    await page.waitForFunction(() => document.querySelector('#temperature').textContent.includes('°F'));
    await page.locator('[data-view=firsts]').tap();
    await page.locator('#firsts-list li').first().waitFor();
    assert.equal(new URL(page.url()).hash, '#book');
    assert.equal(await page.locator('[data-view=firsts] span').textContent(), 'Book');
    await page.locator('#compose-first summary').tap();
    await page.getByLabel('Written by').selectOption('2');
    await page.getByLabel('Happened on').fill('2026-11-03');
    const note='You found your toes!\nA little magic. 💜 <b>not markup</b>';
    await page.locator('#compose-first textarea').fill(note);
    await page.waitForFunction(()=>sessionStorage.getItem(memoryKey));

    await page.reload();
    await page.locator('#firsts-list li').first().waitFor();
    assert.equal(await page.locator('#compose-first textarea').inputValue(),note);
    assert.equal(await page.getByLabel('Written by').inputValue(),'2');
    assert.equal(await page.getByLabel('Happened on').inputValue(),'2026-11-03');
    await page.getByText('Save memory',{exact:true}).tap();
    await page.locator('#storybook').waitFor({timeout:4000});
    assert.match(await page.locator('#award-record').textContent(),/Nov 3, 2026/);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem(memoryKey)),null);
    await page.locator('#storybook button').tap();
    await page.locator('#storybook').waitFor({state:'hidden'});
    const messages=await page.evaluate(()=>localStorage.getItem(rotationKey));
    await page.locator('.revisit').first().tap();
    await page.locator('#storybook[data-replay]').waitFor();
    assert.ok((await page.locator('#award-detail').textContent()).includes(note));
    assert.equal(await page.evaluate(()=>localStorage.getItem(rotationKey)),messages);
    assert.equal(firsts.length,17);
    await page.getByText('Back to the book',{exact:true}).tap();
    await page.locator('#storybook').waitFor({state:'hidden'});
    for(const ext of ['html','txt']){
      const dl=page.waitForEvent('download',{timeout:6000});
      await page.locator(ext==='html'?'#firsts-export':'#firsts-text').click();
      const file=await dl;
      assert.equal(file.suggestedFilename(),'clover-firsts.'+ext);
      const contents=fs.readFileSync(await file.path(),'utf8');
      if(ext==='txt'){
        assert.ok(contents.includes(note));
        assert.ok(contents.includes('Medal · Double Trouble'));
        assert.ok(contents.includes('One line\nA line <b>stays text</b>'));
        continue;
      }
      const preview=await browser.newPage({viewport:{width:390,height:740},javaScriptEnabled:false});
      await preview.setContent(contents);
      assert.equal(await preview.locator('article').count(),21);
      assert.equal(await preview.locator('article.line p').textContent(),'A line <b>stays text</b>');
      assert.deepEqual(await preview.locator('.summary').allTextContents(),['1 feed · 1 change','1 feed']);
      assert.equal(await preview.locator('.growing tr').count(),3);
      assert.match(await preview.locator('.growing tr').nth(1).textContent(),/Nov 1, 2026.*7 lb 15 oz.*20.5 in.*13.8 in/);
      assert.equal(await preview.locator('.signatures figure').count(),1);
      assert.equal(await preview.locator('.birth').count(),0);
      assert.deepEqual(await preview.locator('.award h3').allTextContents(),['Little Sommelier','First Chapter','Double Trouble']);
      assert.equal(await preview.locator('.award .badge').count(),3);
      assert.ok(await preview.evaluate(()=>[...document.querySelectorAll('.badge use')].every(icon=>icon.getBBox().width>0)));
      assert.ok(await preview.locator('#i-calendar').count());
      assert.equal(await preview.locator('article').last().getAttribute('class'),'award');
      assert.equal(await preview.locator('article p').first().textContent(),note);
      assert.equal(await preview.locator('b,script').count(),0);

      assert.ok((await preview.pdf({format:'Letter'})).length>0);
      assert.equal(await preview.locator('.sheet.cover').count(),1);
      assert.ok(await preview.locator('.chapter').count()>1);
      await preview.emulateMedia({media:'print'});
      const fits=()=>preview.evaluate(()=>[...document.querySelectorAll('.chapter')].every(sheet=>{
        const entries=sheet.querySelector('.entries');
        const frame=sheet.querySelector('.frame').getBoundingClientRect();
        return entries.children.length>0 && entries.scrollHeight<=entries.clientHeight+1 &&
          entries.scrollWidth<=entries.clientWidth+1 &&
          sheet.querySelector('footer').getBoundingClientRect().bottom<frame.bottom;
      }));
      assert.ok(await fits());
      const stress=await page.evaluate(()=>illustratedBook(Array.from({length:22},(_,i)=>
        [i,1796601600+i*60,1,['W'.repeat(240),'hello\n'.repeat(40),'A day with Baby. '.repeat(12)][i%3]]),true));
      await preview.setContent(stress);
      assert.equal(await preview.locator('article').count(),22);
      assert.ok(await fits());
      assert.deepEqual(await preview.evaluate(()=>[...document.querySelectorAll('.sheet')].slice(0,3).map(s=>Math.round(s.querySelector('.frame').getBoundingClientRect().left))),[101,53,101]);
      await preview.close();
    }
    await page.locator('#compose-first summary').tap();
    await page.locator('#compose-first textarea').fill('Draft before reset');
    await page.locator('#clear-memory').tap();
    await page.keyboard.press('Escape');
    await page.locator('#discard-dialog').waitFor({state:'hidden'});
    assert.equal(await page.locator('#compose-first textarea').inputValue(),'Draft before reset');
    status.dataGeneration=8;
    await page.evaluate(()=>refresh());
    await page.waitForFunction(()=>careGeneration===8);
    assert.equal(await page.locator('#compose-first textarea').inputValue(),'');
    assert.equal(await page.evaluate(()=>sessionStorage.getItem(memoryKey)),null);
    await page.waitForFunction(()=>!firstsBusy);
    await page.locator('#compose-first textarea').fill('The first time you held my finger.');
    await page.getByText('Save memory',{exact:true}).tap();
    await page.locator('#storybook').waitFor({timeout:4000});
    assert.equal(firsts.length,18);
    assert.deepEqual(errors,[]);
    console.log('Firsts draft, date, authorship, generation, multi-page text and illustrated downloads, escaped text, PDF and reset passed.');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
