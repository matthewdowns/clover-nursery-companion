// Keepsakes: hearts, the handoff after time away, one line a day, on this day, monthly chapters,
// growth and signatures. Family words only enter text nodes. Signatures are checked path data.
const keepsakeEl = id => document.getElementById(id);
const dayNumber = date => date.getFullYear()*10000+(date.getMonth()+1)*100+date.getDate();
const dayFromNumber = n => new Date(Math.floor(n/10000),Math.floor(n/100)%100-1,n%100);
const shortDate = new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'});
const otherParent = () => caregiver() ? 3-caregiver() : 0;
const signatureData = /^[MLQCZmlqcz0-9 .,-]*$/;
const gramsPerOunce = 28.349523125;
let keepsakes, keepsakesLoading = false, keepsakesRetry = 0;
let firstsCache, firstsCaching = false;
let awayVisit, visitSavedAt = 0;

// Family words from extras.json join the rotations. Dates and the lullaby are read where they are used.
for (const [group,lines] of Object.entries(extras.words || {})) {
  if (group==='garden') for (const pool of ['mixed','feeds','diapers','quiet']) gardenWords[pool].push(...lines);
  else if (group==='first') extraTitles.first += '|'+lines.join('|');
  else extraLines[group].push(...lines);
}
function familyDay(date) {
  const day = localDay(date);
  const match = extras.dates?.find(entry=>entry.date.slice(-5)===day.slice(5));
  if (!match) return '';
  const years = match.date.length>5 ? date.getFullYear()-Number(match.date.slice(0,4)) : 0;
  return years>0 ? match.title+' · '+plural(years,'year') : match.title;
}

function resetKeepsakes() {
  keepsakes = firstsCache = awayVisit = undefined;
  keepsakesRetry = 0;
  daysLoaded = undefined;
  for (const id of ['away-card','hearts-card','on-this-day','line-form','chapter-open','growth-chart']) keepsakeEl(id).hidden = true;
  for (const id of ['away-card','hearts-card','on-this-day']) delete keepsakeEl(id).dataset.stamp;
  for (const id of ['days-list','growth-list']) keepsakeEl(id).replaceChildren();
  growthStamp = '';
  bookPhotos = [];
  updatePhotoNote();
  clearGrowthForm();
}

// The care journal's last week and the same day in each of the past twelve months.
function keepsakeDays(now) {
  const days = [dayNumber(now), dayNumber(new Date(now.getFullYear(),now.getMonth(),now.getDate()-7))];
  for (let n = 1; n<=12; n++) {
    const length = new Date(now.getFullYear(),now.getMonth()-n+1,0).getDate();
    days.push(dayNumber(new Date(now.getFullYear(),now.getMonth()-n,Math.min(now.getDate(),length))));
  }
  return [...new Set(days)].filter(day=>day>=20240101);
}

async function loadKeepsakes(now) {
  const generation = careGeneration, version = state.keepsakeVersion, day = dayNumber(now);
  keepsakesLoading = true;
  try {
    // One request at a time keeps the board responsive.
    const {hearts} = await request('/api/hearts');
    const {lines} = await request('/api/lines?days='+keepsakeDays(now).join(','));
    const {growth} = await request('/api/growth');
    const {signatures} = await request('/api/signatures');
    if (generation!==careGeneration) return;
    keepsakes = {version, day, generation, hearts, lines, growth,
      signatures:signatures.map(path=>signatureData.test(path) ? path : '')};
    showSavedSignature();
  } catch {
    keepsakesRetry = Date.now()+15000;
  } finally {
    keepsakesLoading = false;
  }
  if (keepsakes) renderKeepsakes(new Date());
}

async function allFirsts(generation) {
  const rows = [];
  let before = 0;
  do {
    const page = await request(`/api/firsts?before=${before}`);
    if (generation!==careGeneration) throw new Error('Reset');
    if (page.before+page.firsts.length!==(before || page.count) || (page.before && !page.firsts.length)) throw new Error('Incomplete book');
    rows.push(...page.firsts);
    before = page.before;
  } while (before);
  return rows.reverse();
}

async function cacheFirsts(count) {
  firstsCaching = true;
  const generation = careGeneration;
  try {
    const rows = count ? await allFirsts(generation) : [];
    if (generation===careGeneration) firstsCache = {count, rows};
  } catch { /* Try again with the next garden update. */ }
  finally { firstsCaching = false; }
}

function renderKeepsakes(now) {
  if (!connected || !state?.storageReady || !Number.isInteger(state.keepsakeVersion)) return;
  if (!keepsakesLoading && Date.now()>=keepsakesRetry && (keepsakes?.version!==state.keepsakeVersion ||
      keepsakes.day!==dayNumber(now) || keepsakes.generation!==careGeneration)) loadKeepsakes(now);
  if (!keepsakes) return;
  if (garden && Number.isInteger(garden.firsts) && firstsCache?.count!==garden.firsts && !firstsCaching)
    cacheFirsts(garden.firsts).then(()=>renderOnThisDay(new Date()));
  renderHeartsCard();
  renderLineCard(now);
  renderOnThisDay(now);
  renderChapterButton(now);
  checkAway(now);
  paintHearts();
  if (!viewPanels.firsts.hidden) {
    renderGrowth();
    if (ourDays.open && daysLoaded?.version!==keepsakes.version) loadDays(daysLoaded?.windows || 1);
  }
}

function listItem(...parts) {
  const item = document.createElement('li');
  item.append(...parts);
  return item;
}
function quoteLine(author, text, label = familyNames[author]) {
  const row = document.createElement('p');
  const name = document.createElement('small');
  name.textContent = label;
  const words = document.createElement('span');
  words.className = 'family-note';
  words.textContent = text;
  row.append(name, words);
  return row;
}

// Hearts -----------------------------------------------------------------------------------
// A heart is [kind, id, from, epoch, at]: kind 0 is a feed, 1 a change and 2 a First.
const heartsOn = (kind, id) => keepsakes?.hearts.filter(heart=>heart[0]===kind && heart[1]===id) || [];
function heartButton(kind, id, who, epoch) {
  const me = caregiver();
  if (!me || !who || who===me || !id) return null;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'text-button heart-button';
  button.dataset.heart = [kind,id,epoch,who].join(':');
  button.append(journalIcon('heart','icon'), document.createElement('span'));
  updateHeartButton(button);
  button.addEventListener('click', async () => {
    if (button.getAttribute('aria-disabled')==='true') return;
    const remove = button.getAttribute('aria-pressed')==='true';
    button.setAttribute('aria-disabled','true');
    if (await sendHearts([[kind,id,epoch]], remove) && !remove)
      celebrateCare('heart', familyNames[who]+' will see it next time.');
    button.removeAttribute('aria-disabled');
  });
  return button;
}
function updateHeartButton(button) {
  const [kind,id,,who] = button.dataset.heart.split(':').map(Number);
  const sent = heartsOn(kind,id).some(heart=>heart[2]===caregiver());
  button.setAttribute('aria-pressed', String(sent));
  button.disabled = !keepsakes || !connected;
  setText(button.lastChild, sent ? 'Heart sent' : 'Send '+familyNames[who]+' a heart');
}
async function sendHearts(targets, remove = false) {
  const me = caregiver(), generation = careGeneration;
  if (!me || !keepsakes || !connected) return false;
  const at = Math.floor(Date.now()/1000);
  try {
    for (const [kind,id,epoch] of targets) {
      await familyPost('/api/hearts', {kind,id,from:me,epoch,at,generation,...(remove ? {remove:1} : {})});
      if (generation!==careGeneration) return false;
      keepsakes.hearts = keepsakes.hearts.filter(heart=>!(heart[0]===kind && heart[1]===id && heart[2]===me));
      if (!remove) keepsakes.hearts.push([kind,id,me,epoch,at]);
    }
    return true;
  } catch (error) {
    if (error.status===412) refresh();
    return false;
  } finally {
    paintHearts();
  }
}
function paintHearts() {
  for (const row of document.querySelectorAll('#timeline>li[data-id],#recent-care-list>li[data-id],#firsts-list>li[data-id]')) {
    const kind = row.parentElement===firstsList ? 2 : row.classList.contains('feed') ? 0 : 1;
    const from = heartsOn(kind, Number(row.dataset.id)).map(heart=>familyNames[heart[2]]);
    const host = kind===2 ? row.querySelector('.feedback') : row.querySelector('.event-copy strong');
    let mark = host?.querySelector('.heart-mark');
    if (!from.length) mark?.remove();
    else if (host) {
      if (!mark) {
        mark = document.createElement('span');
        mark.className = 'heart-mark';
        host.append(mark);
      }
      const label = 'A heart from '+from.join(' and ');
      if (mark.title!==label) {
        const words = document.createElement('span');
        words.className = 'sr-only';
        words.textContent = label;
        mark.title = label;
        mark.replaceChildren(journalIcon('heart','icon'), words);
      }
    }
    for (const button of row.querySelectorAll('[data-heart]')) updateHeartButton(button);
  }
  const away = keepsakeEl('away-heart');
  if (awayVisit?.rows) away.hidden = awayVisit.rows.every(row=>heartsOn(row[2],row[0]).some(heart=>heart[2]===caregiver()));
}

const heartsSeenKey = () => 'nursery-hearts-seen-'+caregiver();
function heartTarget(kind, epoch) {
  const date = new Date(epoch*1000);
  if (kind===2) return 'For your First from '+memoryDate.format(date);
  const when = (date.toDateString()===new Date().toDateString() ? timeFormat : dateFormat).format(date);
  return `For your ${kind ? 'change' : 'feed'} at ${when}`;
}
function renderHeartsCard() {
  const card = keepsakeEl('hearts-card'), me = caregiver(), other = otherParent();
  const seen = Number(familyPreference(heartsSeenKey())) || 0;
  const fresh = me ? keepsakes.hearts.filter(heart=>heart[2]===other && heart[4]>seen).sort((a,b)=>b[4]-a[4]) : [];
  card.hidden = !fresh.length;
  const stamp = me+'/'+fresh.map(heart=>heart.join(':')).join(',');
  if (!fresh.length || card.dataset.stamp===stamp) return;
  card.dataset.stamp = stamp;
  setText(keepsakeEl('hearts-title'), familyNames[other]+' sent you '+(fresh.length===1 ? 'a heart' : fresh.length+' hearts'));
  keepsakeEl('hearts-list').replaceChildren(...fresh.slice(0,4).map(([kind,,,epoch])=>listItem(heartTarget(kind,epoch))));
  keepsakeEl('hearts-done').onclick = () => {
    rememberFamily(heartsSeenKey(), String(fresh[0][4]));
    fadeAway(card, renderHeartsCard);
  };
}
// A card someone has finished with settles away before it is hidden.
function fadeAway(card, then) {
  if (reducedMotion.matches || card.hidden) return then();
  if ('leaving' in card.dataset) return;
  card.dataset.leaving = '';
  setTimeout(() => { delete card.dataset.leaving; then(); }, 340);
}

// While you were away ------------------------------------------------------------------------
// Each parent's phone remembers when they last looked. After three hours or more, the other
// parent's entries since then are gathered into one card.
const visitKey = () => 'nursery-last-visit-'+caregiver();
function saveVisit() {
  if (!caregiver() || awayVisit?.state!=='done') return;
  visitSavedAt = Date.now();
  rememberFamily(visitKey(), String(Math.floor(visitSavedAt/1000)));
}
function checkAway(now) {
  const me = caregiver();
  if (!me) return renderAway();
  if (awayVisit?.me!==me) awayVisit = {me, since:Number(familyPreference(visitKey())) || 0, state:'new'};
  const visit = awayVisit;
  if (visit.state==='new') {
    visit.state = visit.since && now.getTime()-visit.since*1000>3*3600000 ? 'loading' : 'done';
    if (visit.state==='loading') loadAway(visit, now);
  }
  if (!document.hidden && Date.now()-visitSavedAt>60000) saveVisit();
  renderAway();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveVisit();
  else if (awayVisit?.state==='done') awayVisit = undefined;
});
async function loadAway(visit, now) {
  const generation = careGeneration, other = otherParent();
  const end = Math.floor(now.getTime()/1000)+1, start = Math.max(visit.since, end-25*3600);
  try {
    const rows = [];
    let before = 0, beforeEpoch = 0, pages = 0;
    do {
      const page = await request(`/api/today?start=${start}&end=${end}&details=1&order=time&before=${before}&beforeEpoch=${beforeEpoch}&kind=`, undefined, 10000);
      rows.push(...page.events);
      before = page.before;
      beforeEpoch = page.beforeEpoch;
    } while (before && ++pages<4);
    if (generation!==careGeneration || awayVisit!==visit) return;
    visit.rows = rows.filter(row=>row[11]===other).sort((a,b)=>a[1]-b[1]);
    visit.state = visit.rows.length ? 'shown' : 'done';
  } catch {
    if (awayVisit===visit) visit.state = 'done';
  }
  renderAway();
  paintHearts();
}
function renderAway() {
  const card = keepsakeEl('away-card'), visit = awayVisit;
  card.hidden = visit?.state!=='shown' || visit.me!==caregiver();
  if (card.hidden || card.dataset.stamp===String(visit.since)) return;
  card.dataset.stamp = String(visit.since);
  const name = familyNames[otherParent()];
  const feeds = visit.rows.filter(row=>row[2]===0).length, changes = visit.rows.length-feeds;
  const since = new Date(visit.since*1000);
  const overnight = (since.getHours()>=19 || since.getHours()<4) && new Date().getHours()<12;
  setText(keepsakeEl('away-title'), overnight ? 'While you slept' : 'While you were away');
  setText(keepsakeEl('away-summary'), `${name} looked after ${[feeds && plural(feeds,'feed'), changes && plural(changes,'change')]
    .filter(Boolean).join(' and ')} since ${(since.toDateString()===new Date().toDateString() ? timeFormat : dateFormat).format(since)}.`);
  keepsakeEl('away-list').replaceChildren(...visit.rows.slice(-6).map(([,epoch,kind,subtype,quantity,fullness])=>listItem(
    [timeFormat.format(new Date(epoch*1000)), kind ? 'Change' : 'Feed', ...eventDetails(kind ? 'diaper' : 'feed', subtype, kind ? fullness : quantity, kind ? 0 : fullness)].join(' · '))));
  setText(keepsakeEl('away-heart').lastChild, 'Send '+name+' a heart');
}
function finishAway() {
  if (!awayVisit) return;
  awayVisit.state = 'done';
  saveVisit();
  fadeAway(keepsakeEl('away-card'), renderAway);
}
keepsakeEl('away-done').addEventListener('click', finishAway);
keepsakeEl('away-heart').addEventListener('click', async event => {
  const button = event.currentTarget;
  if (!awayVisit?.rows || button.getAttribute('aria-disabled')==='true') return;
  button.setAttribute('aria-disabled','true');
  const name = familyNames[otherParent()];
  if (await sendHearts(awayVisit.rows.slice(-6).map(([id,epoch,kind])=>[kind,id,epoch]))) {
    celebrateCare('heart', name+' will see it next time.');
    finishAway();
  }
  button.removeAttribute('aria-disabled');
});

// One line a day ---------------------------------------------------------------------------
// A line is [day, author, epoch, text]. Each parent keeps one line per day.
const lineForm = keepsakeEl('line-form');
const lineField = lineForm.elements.text;
const lineStatus = keepsakeEl('line-status');
function renderLineCard(now) {
  const me = caregiver(), day = dayNumber(now);
  const rows = keepsakes.lines.filter(row=>row[0]===day);
  const mine = rows.find(row=>row[1]===me), theirs = rows.filter(row=>row[1]!==me);
  lineForm.hidden = !me && !theirs.length;
  keepsakeEl('line-mine').hidden = !me;
  const other = keepsakeEl('line-other');
  const stamp = theirs.map(row=>row.join(':')).join(',');
  if (other.dataset.stamp!==stamp) {
    other.dataset.stamp = stamp;
    other.replaceChildren(...theirs.map(([,author,,text])=>quoteLine(author,text)));
  }
  other.hidden = !theirs.length;
  if (lineForm.dataset.day!==String(day) || (!lineForm.dataset.dirty && document.activeElement!==lineField)) {
    if (lineForm.dataset.day!==String(day)) delete lineForm.dataset.dirty;
    lineForm.dataset.day = String(day);
    lineField.value = mine?.[3] || '';
  }
  lineForm.querySelector('button').disabled = !connected || lineForm.dataset.busy==='true';
}
lineForm.addEventListener('input', () => {
  lineForm.dataset.dirty = 'true';
  const bytes = encoder.encode(lineField.value.trim()).length;
  lineField.setCustomValidity(bytes>140 ? 'Shorten your line. Emoji and some letters take extra space.' : '');
  setText(lineStatus, bytes>100 ? (140-bytes)+' bytes left.' : '');
});
lineForm.addEventListener('submit', async event => {
  event.preventDefault();
  const me = caregiver(), text = lineField.value.trim(), now = new Date(), day = dayNumber(now), generation = careGeneration;
  if (!me || !keepsakes || lineForm.dataset.busy==='true') return;
  if (encoder.encode(text).length>140) return setText(lineStatus, 'Shorten your line to 140 bytes.');
  const epoch = Math.floor(now.getTime()/1000);
  lineForm.dataset.busy = 'true';
  setText(lineStatus, 'Saving…');
  try {
    await familyPost('/api/lines', {day,author:me,epoch,text,generation});
    if (generation!==careGeneration) return;
    keepsakes.lines = keepsakes.lines.filter(row=>!(row[0]===day && row[1]===me));
    if (text) keepsakes.lines.push([day,me,epoch,text]);
    delete lineForm.dataset.dirty;
    setText(lineStatus, text ? 'Saved in [[child]]’s book.' : 'Removed.');
  } catch (error) {
    setText(lineStatus, error.fromDevice ? error.message : 'Could not confirm the save. Your line is still here.');
    if (error.status===412) refresh();
  } finally {
    delete lineForm.dataset.busy;
    renderLineCard(new Date());
  }
});

// On this day ------------------------------------------------------------------------------
function agoLabel(day, now) {
  const date = dayFromNumber(day);
  if (Math.round((new Date(now.getFullYear(),now.getMonth(),now.getDate())-date)/86400000)===7) return 'A week ago';
  const months = (now.getFullYear()-date.getFullYear())*12+now.getMonth()-date.getMonth();
  return months===12 ? 'One year ago today' : months===1 ? 'One month ago today' : months+' months ago today';
}
function renderOnThisDay(now) {
  if (!keepsakes) return;
  const card = keepsakeEl('on-this-day');
  const items = [];
  for (const day of keepsakeDays(now).slice(1)) {
    const label = agoLabel(day, now);
    for (const [,author,,text] of keepsakes.lines.filter(row=>row[0]===day)) items.push([label+' · '+familyNames[author], text]);
    for (const [,epoch,author,text] of firstsCache?.rows || [])
      if (dayNumber(new Date(epoch*1000))===day) items.push([label+' · A First, by '+familyNames[author], text]);
  }
  card.hidden = !items.length;
  const stamp = JSON.stringify(items.slice(0,3));
  if (card.dataset.stamp===stamp) return;
  card.dataset.stamp = stamp;
  keepsakeEl('on-this-day-list').replaceChildren(...items.slice(0,3).map(([label,text])=>listItem(quoteLine(0,text,label))));
}

// Monthly chapters -------------------------------------------------------------------------
function monthiversary(n) {
  const [y,m,d] = birthday().split('-').map(Number);
  return new Date(y,m-1+n,Math.min(d,new Date(y,m+n,0).getDate()));
}
function renderChapterButton(now) {
  const age = ageAt(now), button = keepsakeEl('chapter-open');
  button.hidden = !(age && !age.days && age.months);
  if (!button.hidden) setText(button.querySelector('span'), age.months%12 ? `Month ${age.months}: a chapter` : `Year ${age.months/12}: a chapter`);
}
// Compact care rows are [epoch, kind, subtype, amount, who], at most 32 days per request.
async function careSummary(start, end) {
  const rows = await request(`/api/today?start=${start.getTime()/1000}&end=${end.getTime()/1000}`, undefined, 15000);
  const summary = {feeds:0, changes:0, by:[0,0,0], nights:0, minutes:0, ounces:0, busiest:['',0]};
  const days = new Map();
  for (const [epoch,kind,subtype,amount,who] of rows) {
    const date = new Date(epoch*1000);
    if (kind===0) {
      summary.feeds++;
      if (date.getHours()<5) summary.nights++;
      if (subtype===1) summary.minutes += amount;
      else summary.ounces += amount/10;
    } else summary.changes++;
    summary.by[who] = (summary.by[who] || 0)+1;
    const key = localDay(date), count = (days.get(key) || 0)+1;
    days.set(key, count);
    if (count>summary.busiest[1]) summary.busiest = [key,count];
  }
  return summary;
}
function chapterWords(summary, firsts, weight) {
  const lines = [draw('chapterOpening',[
    'Look how much love fit into one month.','One more month of learning each other by heart.',
    'A month of small moments, and every one of them counted.','Every number here was a moment with [[child]].',
    'Another month in the garden. Look what grew.','The days were long. The month went by in a blink.'
  ])];
  lines.push(`${plural(summary.feeds,'feed')} and ${plural(summary.changes,'change')}.`);
  if (summary.by[1] && summary.by[2]) lines.push(`${familyNames[1]} logged ${summary.by[1]} and ${familyNames[2]} logged ${summary.by[2]}.`);
  if (summary.nights) lines.push(`${plural(summary.nights,'feed')} between midnight and five.`);
  if (summary.minutes>=60) lines.push(`${roomNumber.format(summary.minutes/60)} hours of nursing.`);
  if (summary.ounces) lines.push(`${roomNumber.format(summary.ounces)} fl oz from bottles.`);
  if (summary.busiest[1]>1) lines.push(`The busiest day was ${shortDate.format(new Date(summary.busiest[0]+'T12:00:00'))}, with ${summary.busiest[1]} entries.`);
  if (firsts) lines.push(plural(firsts,'new First')+' in the book.');
  if (weight) lines.push('Latest weight: '+weightLabel(weight)+'.');
  return lines.join('\n');
}
keepsakeEl('chapter-open').addEventListener('click', async event => {
  const button = event.currentTarget, now = new Date(), age = ageAt(now), generation = careGeneration;
  if (!age || button.getAttribute('aria-disabled')==='true') return;
  button.setAttribute('aria-disabled','true');
  try {
    const start = monthiversary(age.months-1), end = monthiversary(age.months);
    const summary = await careSummary(start, end);
    if (generation!==careGeneration) return;
    const firsts = (firstsCache?.rows || []).filter(([,epoch])=>epoch*1000>=start.getTime() && epoch*1000<end.getTime()).length;
    const weight = (keepsakes?.growth || []).filter(row=>row[2] && dayFromNumber(row[1])<end).sort((a,b)=>b[1]-a[1])[0]?.[2];
    const last = new Date(end.getFullYear(),end.getMonth(),end.getDate()-1);
    showStory('chapter', 'A chapter in [[child]]’s story', age.months%12 ? 'Month '+age.months : 'Year '+age.months/12,
      chapterWords(summary, firsts, weight), shortDate.format(start)+' – '+shortDate.format(last));
  } catch {
    message = 'Could not gather this month’s chapter. Try again in a moment.';
    tone = 'error';
    render();
  } finally {
    button.removeAttribute('aria-disabled');
  }
});

// Growing ----------------------------------------------------------------------------------
// Growth rows are [id, day, grams, lengthMm, headMm, author]. The form uses pounds and inches.
const growthForm = keepsakeEl('growth-form');
const growthFields = growthForm.elements;
const growthStatus = keepsakeEl('growth-status');
let growthStamp = '';
function weightLabel(grams) {
  let ounces = grams/gramsPerOunce, pounds = Math.floor(ounces/16);
  ounces = Math.round((ounces-pounds*16)*10)/10;
  if (ounces>=16) { pounds++; ounces = 0; }
  return pounds ? `${pounds} lb ${roomNumber.format(ounces)} oz` : `${roomNumber.format(ounces)} oz`;
}
const inches = mm => roomNumber.format(mm/25.4)+' in';
function growthParts([,,grams,length,head]) {
  return [grams && weightLabel(grams), length && inches(length)+' long', head && 'head '+inches(head)].filter(Boolean);
}
function renderGrowth() {
  if (!keepsakes) return;
  const rows = [...keepsakes.growth].sort((a,b)=>b[1]-a[1] || b[0]-a[0]);
  const stamp = JSON.stringify([rows, connected, caregiver()]);
  if (stamp===growthStamp) return;
  growthStamp = stamp;
  keepsakeEl('growth-list').replaceChildren(...rows.map(row=>{
    const [id,day,,,,author] = row;
    const label = document.createElement('p');
    label.textContent = [memoryDate.format(dayFromNumber(day)), ...growthParts(row), familyNames[author]].filter(Boolean).join(' · ');
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'text-button';
    edit.textContent = 'Edit';
    edit.disabled = !connected;
    edit.onclick = () => editGrowth(row);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'text-button journal-delete';
    remove.textContent = 'Delete';
    remove.disabled = !connected;
    remove.onclick = () => confirmDiscard('Delete this measurement?', 'It will be removed from the nursery device for both of you.',
      () => saveGrowth({id, remove:1}), 'Keep measurement');
    const actions = document.createElement('div');
    actions.className = 'journal-actions';
    actions.append(edit, remove);
    return listItem(label, actions);
  }));
  const weights = rows.filter(row=>row[2]).reverse();
  const chart = keepsakeEl('growth-chart');
  chart.hidden = weights.length<2;
  if (chart.hidden) return;
  const times = weights.map(row=>dayFromNumber(row[1]).getTime()), grams = weights.map(row=>row[2]);
  const [t0,t1] = [Math.min(...times), Math.max(...times)], [g0,g1] = [Math.min(...grams), Math.max(...grams)];
  const x = t => 8+284*(t-t0)/Math.max(1,t1-t0), y = g => 66-58*(g-g0)/Math.max(1,g1-g0);
  chart.querySelector('path').setAttribute('d', weights.map((row,i)=>(i ? 'L' : 'M')+x(times[i]).toFixed(1)+' '+y(grams[i]).toFixed(1)).join(''));
  setText(chart.querySelector('small'), `${weightLabel(weights[0][2])} on ${shortDate.format(new Date(t0))} to ${weightLabel(weights.at(-1)[2])} on ${shortDate.format(new Date(t1))}`);
}
function clearGrowthForm() {
  growthForm.reset();
  growthFields.id.value = '0';
  growthFields.day.max = localDay(new Date());
  keepsakeEl('growth-cancel').hidden = true;
  setText(keepsakeEl('growth-save'), 'Save measurement');
}
function editGrowth([id,day,grams,length,head]) {
  clearGrowthForm();
  growthFields.id.value = String(id);
  growthFields.day.value = localDay(dayFromNumber(day));
  if (grams) {
    const ounces = grams/gramsPerOunce;
    growthFields.lb.value = String(Math.floor(ounces/16));
    growthFields.oz.value = String(Math.round((ounces-Math.floor(ounces/16)*16)*10)/10);
  }
  if (length) growthFields.lengthInches.value = String(Math.round(length/25.4*10)/10);
  if (head) growthFields.head.value = String(Math.round(head/25.4*10)/10);
  keepsakeEl('growth-cancel').hidden = false;
  setText(keepsakeEl('growth-save'), 'Save changes');
  growthFields.day.focus();
}
keepsakeEl('growth-cancel').addEventListener('click', clearGrowthForm);
async function saveGrowth(fields) {
  const generation = careGeneration;
  if (growthForm.dataset.busy==='true' || !connected) return;
  growthForm.dataset.busy = 'true';
  setText(growthStatus, 'Saving…');
  try {
    await familyPost('/api/growth', {...fields, generation});
    if (generation!==careGeneration) return;
    if (fields.remove) keepsakes.growth = keepsakes.growth.filter(row=>row[0]!==fields.id);
    setText(growthStatus, fields.remove ? 'Measurement removed.' : 'Saved in [[child]]’s book.');
    clearGrowthForm();
    refresh();
  } catch (error) {
    setText(growthStatus, error.fromDevice ? error.message : 'Could not confirm the save. Try again.');
    if (error.status===412) refresh();
  } finally {
    delete growthForm.dataset.busy;
    growthStamp = '';
    renderGrowth();
  }
}
growthForm.addEventListener('submit', event => {
  event.preventDefault();
  const number = field => Number(field.value) || 0;
  const day = growthFields.day.value;
  const grams = Math.round((number(growthFields.lb)*16+number(growthFields.oz))*gramsPerOunce);
  const length = Math.round(number(growthFields.lengthInches)*25.4), head = Math.round(number(growthFields.head)*25.4);
  if (!day || day>localDay(new Date())) return setText(growthStatus, 'Choose today or an earlier day.');
  if (!grams && !length && !head) return setText(growthStatus, 'Enter a weight, length or head size.');
  saveGrowth({id:Number(growthFields.id.value), day:Number(day.replaceAll('-','')), grams, length, head, author:caregiver()});
});

// Our days: the one-line diary in the book ----------------------------------------------
const ourDays = keepsakeEl('our-days');
let daysLoaded, daysBusy = false;
async function loadDays(windows) {
  if (daysBusy || !keepsakes) return;
  daysBusy = true;
  const generation = careGeneration, version = keepsakes.version, now = new Date();
  const from = Math.max(20240101, dayNumber(new Date(now.getFullYear(),now.getMonth(),now.getDate()-60*windows+1)));
  try {
    const {lines} = await request(`/api/lines?from=${from}&to=${dayNumber(now)}`, undefined, 10000);
    if (generation!==careGeneration) return;
    const days = new Map();
    for (const row of lines.sort((a,b)=>b[0]-a[0] || a[1]-b[1])) {
      if (!days.has(row[0])) days.set(row[0], []);
      days.get(row[0]).push(row);
    }
    keepsakeEl('days-list').replaceChildren(...[...days].map(([day,rows])=>{
      const heading = document.createElement('h3');
      const date = dayFromNumber(day);
      heading.textContent = [memoryDate.format(date), ageLabel(date)].filter(Boolean).join(' · ');
      return listItem(heading, ...rows.map(([,author,,text])=>quoteLine(author,text)));
    }));
    setText(keepsakeEl('days-status'), days.size ? '' : 'Write a line on the Today page, and your days collect here.');
    const start = birthday() ? Number(birthday().replaceAll('-','')) : 20240101;
    keepsakeEl('days-more').hidden = from<=Math.max(start, 20240101);
    daysLoaded = {windows, version};
  } catch {
    setText(keepsakeEl('days-status'), 'Could not load your days. Try reopening this section.');
  } finally {
    daysBusy = false;
  }
}
ourDays.addEventListener('toggle', () => { if (ourDays.open) loadDays(daysLoaded?.windows || 1); });
keepsakeEl('days-more').addEventListener('click', () => loadDays((daysLoaded?.windows || 1)+1));

// The birth story from extras.json ------------------------------------------------------
if (extras.birth) {
  const story = keepsakeEl('birth-story');
  story.hidden = false;
  setText(keepsakeEl('birth-title'), extras.birth.title);
  keepsakeEl('birth-facts').replaceChildren(...extras.birth.facts.map(([label,value])=>{
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    row.append(term, detail);
    return row;
  }));
  setText(keepsakeEl('birth-text'), extras.birth.story);
}

// Signatures ---------------------------------------------------------------------------
// Strokes are drawn in a 300 x 100 box and saved as SVG path data.
const pad = keepsakeEl('signature-canvas');
const padNote = keepsakeEl('signature-note');
let strokes = [], stroke, signatureDirty = false;
function padPoint(event) {
  const box = pad.getBoundingClientRect();
  return [Math.round(Math.max(0,Math.min(300,(event.clientX-box.left)/box.width*300))),
    Math.round(Math.max(0,Math.min(100,(event.clientY-box.top)/box.height*100)))];
}
function strokesPath(list) {
  return list.map(points=>'M'+points.map(point=>point.join(' ')).join('L')+(points.length===1 ? 'L'+points[0].join(' ') : '')).join('');
}
function fittedPath() {
  let list = strokes, path = strokesPath(list);
  // Long signatures drop every other point until they fit the board's limit.
  while (path.length>1800) {
    list = list.map(points=>points.length>2 ? points.filter((_,i)=>i%2===0 || i===points.length-1) : points);
    path = strokesPath(list);
    if (list.every(points=>points.length<=2) && path.length>1800) return '';
  }
  return path;
}
function drawPad(path = strokesPath(strokes)) {
  const context = pad.getContext('2d');
  context.setTransform(1,0,0,1,0,0);
  context.clearRect(0,0,pad.width,pad.height);
  if (!path) return;
  context.setTransform(pad.width/300,0,0,pad.height/100,0,0);
  context.lineWidth = 2.2;
  context.lineCap = context.lineJoin = 'round';
  context.strokeStyle = getComputedStyle(pad).color;
  context.stroke(new Path2D(path));
}
function showSavedSignature() {
  const me = caregiver();
  keepsakeEl('signature-pad').hidden = !me || !keepsakes;
  if (!me || !keepsakes || signatureDirty) return;
  strokes = [];
  drawPad(keepsakes.signatures[me-1]);
  setText(padNote, keepsakes.signatures[me-1] ? 'Your signature closes your letters and the printed book.' :
    'Sign with your finger. It closes your letters and the printed book.');
}
pad.addEventListener('pointerdown', event => {
  event.preventDefault();
  pad.setPointerCapture(event.pointerId);
  if (!signatureDirty) strokes = [];
  signatureDirty = true;
  stroke = [padPoint(event)];
  strokes.push(stroke);
  drawPad();
});
pad.addEventListener('pointermove', event => {
  if (!stroke) return;
  const point = padPoint(event), last = stroke.at(-1);
  if (Math.hypot(point[0]-last[0], point[1]-last[1])<2) return;
  stroke.push(point);
  drawPad();
});
for (const type of ['pointerup','pointercancel']) pad.addEventListener(type, () => { stroke = undefined; });
keepsakeEl('signature-clear').addEventListener('click', () => {
  strokes = [];
  signatureDirty = true;
  drawPad();
  setText(padNote, 'Save to remove your signature, or sign again.');
});
keepsakeEl('signature-save').addEventListener('click', async event => {
  const button = event.currentTarget, me = caregiver(), generation = careGeneration;
  if (!me || !keepsakes || button.getAttribute('aria-disabled')==='true') return;
  const path = fittedPath();
  if (strokes.length && !path) return setText(padNote, 'That signature is too detailed. Clear it and sign a little more simply.');
  button.setAttribute('aria-disabled','true');
  setText(padNote, 'Saving…');
  try {
    await familyPost('/api/signatures', {author:me, path, generation});
    if (generation!==careGeneration) return;
    keepsakes.signatures[me-1] = path;
    signatureDirty = false;
    showSavedSignature();
    setText(padNote, path ? 'Saved. Your next letter will carry it.' : 'Signature removed.');
  } catch (error) {
    setText(padNote, error.fromDevice ? error.message : 'Could not confirm the save. Try again.');
  } finally {
    button.removeAttribute('aria-disabled');
  }
});
function signStory(author) {
  const mark = keepsakeEl('award-signature'), path = keepsakes?.signatures[author-1];
  // An svg element has no hidden property, so set the attribute.
  mark.toggleAttribute('hidden', !path);
  if (path) mark.firstElementChild.setAttribute('d', path);
}

// Photos for the downloaded book only. They stay in this tab and never reach the board.
let bookPhotos = [];
const photosFile = keepsakeEl('photos-file');
function updatePhotoNote() {
  setText(keepsakeEl('photos-note'), bookPhotos.length ? plural(bookPhotos.length,'photo')+' ready for this copy. They stay on this phone.' :
    'Photos go into the downloaded copy only. They aren’t saved anywhere else.');
  keepsakeEl('photos-clear').hidden = !bookPhotos.length;
}
function shrinkPhoto(file) {
  return new Promise((resolve, reject) => {
    const image = new Image(), url = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, 1400/Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.naturalWidth*scale);
      canvas.height = Math.round(image.naturalHeight*scale);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', .82));
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Unreadable photo')); };
    image.src = url;
  });
}
keepsakeEl('photos-add').addEventListener('click', () => photosFile.click());
keepsakeEl('photos-clear').addEventListener('click', () => { bookPhotos = []; updatePhotoNote(); });
photosFile.addEventListener('change', async () => {
  const files = [...photosFile.files].slice(0, Math.max(0, 40-bookPhotos.length));
  photosFile.value = '';
  setText(keepsakeEl('photos-note'), 'Preparing photos…');
  let skipped = 0;
  for (const file of files) {
    try { bookPhotos.push(await shrinkPhoto(file)); } catch { skipped++; }
  }
  updatePhotoNote();
  if (skipped) setText(keepsakeEl('photos-note'), keepsakeEl('photos-note').textContent+' '+plural(skipped,'photo')+' couldn’t be read.');
});
updatePhotoNote();

// Everything the printed book adds to the memories and medals.
async function bookKeepsakes(generation, now, rows) {
  const {lines} = await request(`/api/lines?from=20240101&to=${dayNumber(now)}`, undefined, 15000);
  const {growth} = await request('/api/growth');
  const {signatures} = await request('/api/signatures');
  if (generation!==careGeneration) throw new Error('Reset');
  for (const [day,author,,text] of lines) rows.push([null, dayFromNumber(day).getTime()/1000+43200, author, text, null, 'line']);
  // Month summaries come from the care log. When the log is full, its oldest month is partial.
  const summaries = new Map();
  const dated = rows.filter(row=>row[1]).map(row=>row[1]*1000);
  const first = new Date(Math.max(new Date(2024,0,1).getTime(),
    birthday() ? new Date(birthday()+'T00:00:00').getTime() : dated.length ? Math.min(...dated) : now.getTime()));
  const info = await request('/api/device');
  const months = [];
  for (let month = new Date(first.getFullYear(), first.getMonth(), 1); month<=now;
       month = new Date(month.getFullYear(), month.getMonth()+1, 1)) {
    const next = new Date(month.getFullYear(), month.getMonth()+1, 1);
    const summary = await careSummary(month, next<=now ? next : new Date(Math.floor(now.getTime()/1000)*1000+1000));
    if (generation!==careGeneration) throw new Error('Reset');
    if (summary.feeds || summary.changes) months.push([month, summary]);
  }
  if (info.careSlotsUsed>=info.careSlotLimit) months.shift();
  const label = new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric'});
  for (const [month,summary] of months) {
    summaries.set(label.format(month), [summary.feeds && plural(summary.feeds,'feed'), summary.changes && plural(summary.changes,'change'),
      summary.nights && plural(summary.nights,'night feed')].filter(Boolean).join(' · '));
  }
  return {summaries, growth:growth.sort((a,b)=>a[1]-b[1]), photos:bookPhotos,
    signatures:signatures.map(path=>signatureData.test(path) ? path : ''), birth:extras.birth};
}

// Home screen ------------------------------------------------------------------------------
// Added to the home screen, Clover opens full screen with its own icon. Today offers the steps
// once on a phone using it in the browser, and Settings → Style keeps them.
const homeTipKey = 'nursery-home-tip-seen';
const shareSymbol = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-label="Share"><path d="M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
function homePlatform() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return 'installed';
  const agent = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  return /Android/.test(agent) ? 'android' : 'other';
}
// Fixed wording with one fixed icon, so the steps can be markup.
const homeSteps = {
  ios:['In Safari, tap '+shareSymbol+' <b>Share</b>. On newer iPhones it sits under <b>⋯</b> next to the address.',
    'Scroll down and tap <b>Add to Home Screen</b>.', 'Tap <b>Add</b>. Clover opens full screen from its new icon.'],
  android:['In Chrome, tap <b>⋮</b> at the top right.', 'Tap <b>Add to Home screen</b>.', 'Tap <b>Add</b>, then open Clover from its new icon.']
};
const homeSummary = {
  ios:'Open Clover from an icon, full screen, without Safari’s toolbars. The home-screen copy asks who you are once, the first time.',
  android:'Open Clover from an icon on your home screen.',
  installed:'Clover is on this phone’s home screen.',
  other:'On your phone, open this page and add it to the home screen to open Clover from an icon.'
};
function renderHomeTip() {
  const platform = homePlatform(), steps = homeSteps[platform] || [];
  for (const list of document.querySelectorAll('.home-steps')) list.innerHTML = steps.map(step => '<li>'+step+'</li>').join('');
  setText(keepsakeEl('home-summary'), homeSummary[platform]);
  keepsakeEl('home-tip').hidden = !steps.length || familyPreference(homeTipKey) === 'seen';
}
keepsakeEl('home-tip-done').addEventListener('click', () => {
  rememberFamily(homeTipKey, 'seen');
  fadeAway(keepsakeEl('home-tip'), renderHomeTip);
});
renderHomeTip();
