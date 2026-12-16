// Local days follow the phone's calendar, including short and long DST days.
const gardenEl = id => document.getElementById(id);
const localDay = date => localInput(date).slice(0,10);
const birthForm = gardenEl('birth-form');
const letterForm = gardenEl('letter-form');
const mailFields = letterForm.elements;
const familyNote = gardenEl('family-status');
const collection = gardenEl('milestones');
const reflection = gardenEl('reflect');
const mailAlert = gardenEl('mail-alert');
const welcome = todayDate.parentElement;
let garden, profile, gardenLoading, profileSaving, gardenRetry = 0;
let gardenStamp = '', medalStamp = '', mailStamp = '', seasonStamp = '', pathStamp = '';
let mailDirty = false, birthDirty = false;
let lastAwards, savedMoment;
const storyProgress = 'nursery-garden-progress';
let progress = readProgress();

function readProgress() {
  try {
    const stored = JSON.parse(familyPreference(storyProgress));
    if (stored?.generation === careGeneration && Array.isArray(stored.read) && Array.isArray(stored.delivered)) return stored;
  } catch { /* No saved progress. */ }
  return {generation:careGeneration, read:[], delivered:[]};
}

function keepProgress() {
  rememberFamily(storyProgress, JSON.stringify(progress));
}

function resetGarden() {
  garden = profile = lastAwards = savedMoment = null;
  medalsToShow.length=0;
  gardenStamp = medalStamp = mailStamp = seasonStamp = pathStamp = '';
  rememberFamily(storyProgress,'');
  progress = readProgress();
  mailAlert.onclick=null;
  gardenRetry=0;
  birthForm.reset();
  letterForm.reset();
  mailFields.slot.replaceChildren();
  birthDirty = mailDirty = false;
  for (const id of ['medals','path-list','letters','garden-plants','garden-lights','season-art']) gardenEl(id).replaceChildren();
  for (const id of ['mailbox','mail-alert','milestones','reflect','child-age']) gardenEl(id).hidden = true;
  setText(familyNote,'');
  setText(gardenEl('letter-count'),'');
  gardenEl('remove-letter').hidden = true;
  setFamilyControls();
}

function birthday() {
  if (!profile?.birth) return '';
  return String(profile.birth).replace(/^(....)(..)(..)$/, '$1-$2-$3');
}
const plural = (n,word) => n+' '+word+(n===1?'':'s');
function ageAt(date) {
  const start = birthday();
  if (!start || localDay(date) < start) return null;
  const [y,m,d] = start.split('-').map(Number);
  const end = Date.UTC(date.getFullYear(),date.getMonth(),date.getDate());
  let months = 12*(date.getFullYear()-y)+date.getMonth()+1-m;
  // A Jan 31 birthday reaches a month on the last day of February.
  const anniversary = n => Date.UTC(y,m-1+n,Math.min(d,new Date(Date.UTC(y,m+n,0)).getUTCDate()));
  if (anniversary(months)>end) months--;
  return {months, days:(end-anniversary(months))/86400000, total:(end-Date.UTC(y,m-1,d))/86400000};
}
function ageLabel(date) {
  const age = ageAt(date);
  if (!age) return '';
  if (!age.total) return 'First day here';
  const parts = [];
  if (age.months >= 12) parts.push(plural(Math.floor(age.months/12),'year'));
  if (age.months%12) parts.push(plural(age.months%12,'month'));
  if (age.days && age.months<12) parts.push(plural(age.days,'day'));
  return parts.join(', ')+' old';
}
function annotateAge(row) {
  const age = ageLabel(new Date(Number(row.dataset.epoch)*1000));
  setText(row.querySelector('.then-age'),age);
}

function setFamilyControls() {
  const ready = Boolean(profile && connected && state?.storageReady && !profileSaving && state?.familyVersion === profile.revision);
  for (const form of [birthForm,letterForm]) {
    for (const control of form.elements) control.disabled = !ready || (control===mailFields.when && mailFields.trigger.value!=='0');
  }
}

// Letter rows are [slot, id, when, trigger, text, from, to]. From and to are 0 for anyone, or an author.
// Older letters have no writer. When the profile's sender is one of the authors, they are that author's.
const letterFrom = row => row?.[5] || Math.max(0, familyNames.indexOf('[[sender]]'));
const letterTo = row => row?.[6] || 0;
const letterAuthor = row => familyNames[letterFrom(row)] || '[[sender]]';
// A letter waiting for the person on this phone stays sealed in the editor until it arrives.
function sealed(row) {
  return Boolean(row && letterTo(row) && letterTo(row) === caregiver() && !progress.delivered.includes(row[1]));
}
function letterChoice(i) {
  const row = letterAt(i+1);
  const label = !row ? 'Empty' : sealed(row) ? 'Sealed for you' :
    [letterTo(row) ? 'For '+familyNames[letterTo(row)] : 'For everyone', dateFormat.format(new Date(row[2]*1000))].join(' · ');
  const option = new Option('Letter '+(i+1)+' · '+label, String(i+1));
  option.disabled = sealed(row);
  return option;
}
function displayProfile(data) {
  const pendingSlot = mailDirty && mailFields.slot.value;
  if (!profile) setText(familyNote,'');
  profile = data;
  if (!birthDirty) birthForm.elements.birth.value = birthday();
  birthForm.elements.birth.max = localDay(new Date());
  mailFields.slot.replaceChildren(...Array.from({length:8},(_,i) => letterChoice(i)));
  const me = caregiver();
  for (const option of mailFields.to.options) option.hidden = option.disabled = Boolean(me) && Number(option.value) === me;
  mailFields.slot.value = [...mailFields.slot.options].find(option=>!letterAt(option.value))?.value ||
    [...mailFields.slot.options].find(option=>!option.disabled)?.value || '';
  if (pendingSlot && !mailFields.slot.querySelector(`[value="${pendingSlot}"]`).disabled) mailFields.slot.value = pendingSlot;
  else loadLetter();
  for (const row of firstsList.children) annotateAge(row);
  setFamilyControls();
  drawGarden();
}

function letterAt(slot) {
  return profile?.letters.find(row=>row[0]===Number(slot));
}
function letterHint() {
  const reader = familyNames[Number(mailFields.to.value)];
  setText(mailFields.trigger.options[1], reader ? `After ${reader}’s next feed` : 'After the next feed');
  setText(mailFields.trigger.options[2], reader ? `After ${reader}’s next change` : 'After the next change');
  const scheduled = mailFields.trigger.value==='0';
  gardenEl('send-time').hidden = mailFields.when.disabled = !scheduled;
  const length = encoder.encode(mailFields.words.value.trim()).length;
  const invalid = length>400 ? 'Shorten this letter to 400 bytes.' : '';
  mailFields.words.setCustomValidity(invalid);
  setText(gardenEl('letter-count'),invalid || (length ? (400-length)+' bytes left.' : 'A few words from you can make a long night feel shorter.'));
}
// New letters go to the other parent by default.
function defaultRecipient() {
  return caregiver() ? 3 - caregiver() : 0;
}
function lettersForProfile() {
  if (!profile) return;
  mailStamp = '';
  renderMail();
  if (!mailDirty) displayProfile(profile);
}
function loadLetter() {
  const row = letterAt(mailFields.slot.value);
  mailFields.slot.dataset.current = mailFields.slot.value;
  mailFields.to.value = String(row ? letterTo(row) : defaultRecipient());
  if (mailFields.to.selectedOptions[0]?.disabled) mailFields.to.value = '0';
  mailFields.trigger.value = String(row?.[3] || 0);
  mailFields.words.value = row?.[4] || '';
  mailFields.when.value = localInput(row ? new Date(row[2]*1000) : new Date());
  gardenEl('remove-letter').hidden = !row;
  mailDirty = false;
  letterHint();
}
birthForm.addEventListener('input',()=>{birthDirty=true;});
letterForm.addEventListener('input',event=>{
  if (event.target===mailFields.slot) return;
  mailDirty = true;
  letterHint();
});
mailFields.slot.addEventListener('change',()=>{
  if (!mailDirty) return loadLetter();
  const next = mailFields.slot.value;
  mailFields.slot.value = mailFields.slot.dataset.current;
  confirmDiscard('Switch letters?', 'Unsaved changes to this letter will be lost.',()=>{
    mailFields.slot.value=next;
    loadLetter();
  });
});

async function writeProfile(fields) {
  if (!profile || profileSaving || !connected) return;
  const generation = careGeneration;
  const revision = profile.revision;
  profileSaving = true;
  setFamilyControls();
  setText(familyNote,'Saving…');
  try {
    await familyPost('/api/family',{...fields,revision,generation});
    const updated = await request('/api/family');
    if (generation!==careGeneration || updated.generation!==generation) return;
    state.familyVersion = updated.revision;
    if (fields.slot) mailDirty = false;
    else birthDirty = false;
    displayProfile(updated);
    setText(familyNote,fields.remove ? 'Letter removed.' : fields.slot ? 'Letter saved on the nursery device.' :
      fields.birth ? '[[child]]’s birthday is saved.' : 'Birthday removed.');
  } catch (error) {
    if (generation!==careGeneration) return;
    setText(familyNote,error.fromDevice?error.message:'Could not confirm changes. Check the connection before trying again.');
    if (error.status===412) refresh();
  } finally {
    profileSaving=false;
    setFamilyControls();
  }
}
birthForm.addEventListener('submit',event=>{
  event.preventDefault();
  writeProfile({slot:0,birth:Number(birthForm.elements.birth.value.replaceAll('-',''))});
});
letterForm.addEventListener('submit', event=>{
  event.preventDefault();
  const text = mailFields.words.value.trim();
  if (!text) return setText(familyNote,'Write a message before saving.');
  if (!mailFields.slot.value) return setText(familyNote,'All eight letters are in use.');
  const trigger = Number(mailFields.trigger.value);
  const when = Math.floor((trigger ? Date.now() : new Date(mailFields.when.value).getTime())/1000);
  // Editing keeps the original writer. A new letter is signed by the person on this phone.
  const existing = letterAt(mailFields.slot.value);
  const from = existing ? letterFrom(existing) : caregiver();
  writeProfile({slot:mailFields.slot.value,when,trigger,text,from,to:Number(mailFields.to.value)});
});
gardenEl('remove-letter').addEventListener('click',()=>{
  const slot = mailFields.slot.value;
  confirmDiscard('Delete this letter?', 'The letter will be removed from the nursery device for both of you.',
    ()=>writeProfile({slot,remove:1}), 'Keep letter');
});

function openLetter(row) {
  const preview = !row;
  const text = preview ? mailFields.words.value.trim() : row[4];
  if (!text) return mailFields.words.focus();
  if (!preview) sendLightCue(4);
  const from = preview ? letterAt(mailFields.slot.value) ? letterFrom(letterAt(mailFields.slot.value)) : caregiver() : letterFrom(row);
  const author = familyNames[from] || '[[sender]]';
  // The profile's signature belongs to the sender. A letter from the other parent signs with their name.
  const signature = author === '[[sender]]' ? '[[signature]]' : 'With love, '+author;
  showStory('letter',preview?'Preview · Nothing saved':'A letter from '+author,'For you',text,signature);
  signStory(from);
  if (!preview && !progress.read.includes(row[1])) {
    progress.read.push(row[1]);
    keepProgress();
    renderMail();
  }
}
gardenEl('preview-letter').addEventListener('click',()=>openLetter());
// A letter for one parent waits for that parent's next feed or change. Letters for everyone skip
// the phones of the person who wrote them.
function forThisPhone(row) {
  const me = caregiver();
  return (!letterTo(row) || letterTo(row) === me) && !(letterFrom(row) && letterFrom(row) === me);
}
function letterArrived([,id,when,trigger], to) {
  if (progress.delivered.includes(id)) return true;
  if (when > Date.now()/1000) return false;
  if (!trigger) return true;
  const latest = trigger===1 ? state.lastFeed : state.lastDiaper;
  const by = (trigger===1 ? state.feedDetails : state.diaperDetails)?.[2];
  return latest>=when && (!to || by===to);
}
function renderMail() {
  if (!profile) return;
  const arrived = profile.letters.filter(row=>letterArrived(row, letterTo(row)));
  const ready = arrived.filter(forThisPhone);
  const stamp = ready.map(row=>row[1]+':'+progress.read.includes(row[1])).join(',')+'-'+profile.revision+'-'+caregiver();
  if (mailStamp===stamp) return;
  mailStamp=stamp;
  progress.delivered = arrived.map(row=>row[1]);
  progress.read = progress.read.filter(id=>progress.delivered.includes(id));
  keepProgress();
  const unread = ready.filter(row=>!progress.read.includes(row[1]));
  mailAlert.hidden = !unread.length;
  mailAlert.onclick = ()=>openLetter(unread[0]);
  if (unread.length) setText(mailAlert.lastElementChild, 'A letter from '+letterAuthor(unread[0]));
  gardenEl('mailbox').hidden = !ready.length;
  gardenEl('letters').replaceChildren(...ready.map(row=>{
    const button = document.createElement('button');
    button.type='button';
    button.className='text-button';
    button.append(journalIcon('letter','icon'), 'From '+letterAuthor(row)+(progress.read.includes(row[1])?'':' · New'));
    button.onclick=()=>openLetter(row);
    return button;
  }));
}
setFamilyControls();
async function syncGarden(now,generation) {
  const at = hour => new Date(now.getFullYear(),now.getMonth(),now.getDate(),hour).getTime()/1000;
  const sync = midnight => request('/api/garden',{method:'POST',headers:{'X-Nursery-Client':'1'},
    body:new URLSearchParams({start:at(0),end:at(24),night:at(5),generation,midnight})},15000);
  let data=await sync(0);
  const midnight=data.feedTimes?.find(epoch=>new Date(epoch*1000).getHours()<5);
  if (midnight && generation===careGeneration) data=await sync(midnight);
  delete data.feedTimes;
  return data;
}

async function renderGarden(now) {
  setFamilyControls();
  if (!connected || !state.storageReady || !Number.isInteger(state.familyVersion)) return;
  renderMail();
  const day = localDay(now);
  const stamp = [day,state.historyVersion,welcome.dataset.sky,now.getTimezoneOffset()].join('/');
  const conflict=profile && profile.revision!==state.familyVersion && (mailDirty || birthDirty);
  if (conflict) setText(familyNote,'Settings changed elsewhere. Copy your draft and reload before saving.');
  if (gardenLoading || profileSaving || Date.now()<gardenRetry) return;
  const generation = careGeneration;
  gardenLoading = true;
  try {
    if (!conflict && profile?.revision !== state.familyVersion) {
      const data = await request('/api/family');
      if (profileSaving || generation!==careGeneration || data.generation!==generation || data.revision!==state.familyVersion) return;
      if (profile && (mailDirty || birthDirty)) {
        setText(familyNote,'Settings changed elsewhere. Copy your draft and reload before saving.');
      } else displayProfile(data);
    }
    if (gardenStamp !== stamp) {
      const data = await syncGarden(now,generation);
      if (generation!==careGeneration || data.generation!==generation || data.version!==state.historyVersion) return;
      garden = data;
      gardenStamp = stamp;
      drawGarden();
    }
  } catch {
    gardenRetry = Date.now()+15000;
    if (!profile) setText(familyNote,'Waiting for the nursery device…');
  } finally { gardenLoading=false; }
}

// All SVG fragments below are fixed artwork and numeric coordinates.
function paintGroup(id, count, make) {
  gardenEl(id).innerHTML = Array.from({length:Math.min(count,28)},(_,i)=>make(i)).join('');
}
function specialDay(date,age) {
  const month=date.getMonth()+1, day=date.getDate();
  if (age && !age.days && age.months) return age.months%12 ? plural(age.months,'month')+' today!' : 'Happy birthday, [[child]]';
  const family=familyDay(date);
  if (family) return family;
  if (month===12 && day===25) return 'Merry Christmas, [[child]]';
  if (month===2 && day===14) return 'A little Valentine';
  // Gregorian Easter, Sunday following the paschal full moon.
  const y=date.getFullYear(), a=y%19, b=Math.floor(y/100), c=y%100;
  const h=(19*a+b-Math.floor(b/4)-Math.floor((b-Math.floor((b+8)/25)+1)/3)+15)%30;
  const l=(32+2*(b%4)+2*Math.floor(c/4)-h-c%4)%7;
  const n=h+l-7*Math.floor((a+11*h+22*l)/451)+114;
  return month===Math.floor(n/31) && day===n%31+1 ? 'Happy Easter, [[child]]' : '';
}
function drawGarden() {
  const date=new Date(), age=ageAt(date), special=specialDay(date,age);
  birthForm.elements.birth.max=localDay(date);
  const label=gardenEl('child-age');
  label.hidden=!special && !age;
  setText(label,special || ageLabel(date));
  renderMail();
  if (!garden) return;
  const night=['evening','night'].includes(welcome.dataset.sky);
  const month=date.getMonth();
  const season=localDay(date)+'/'+special;
  if (seasonStamp!==season) {
    seasonStamp=season;
    paintGroup('season-art',special?6:month===11||month<2?12:month>=8?4:0,i=>{
      const x=48+i*47%125,y=12+i*31%80;
      if (special) return '<use href="#spark" x="'+x+'" y="'+y+'" fill="#fff1b9"/>';
      if (month>=8 && month<11) return '<path transform="translate('+x+' '+y+') rotate('+i*43+')" fill="#f9ad7b" d="M0 0Q-9-7 1-12Q6-5 0 0"/>';
      return '<circle cx="'+x+'" cy="'+y+'" r="1.6" fill="#fff" opacity=".75"/>';
    });
  }
  // A flower each: [[author2]]'s feeds bloom as buttercups and their changes bring sky-blue
  // butterflies, spread evenly through the garden.
  const second=(counts,i,total)=>{
    const shown=Math.min(total,28), share=Math.round(shown*(counts?.[2]||0)/Math.max(1,total));
    return Math.floor((i+1)*share/shown)>Math.floor(i*share/shown);
  };
  paintGroup('garden-plants',garden.feeds,i=>{
    const x=155-(i*49)%116,y=182+(i*13)%28;
    const bloom=second(garden.feedsBy,i,garden.feeds)?'<use href="#buttercup" transform="scale('+(i%2?.2:.24)+')"/>':
      '<use href="#blossom" transform="scale('+(i%2?.17:.21)+')"/>';
    return '<g transform="translate('+x+' '+y+')"><path d="M0 32Q-3 16 0 0m0 18q15-13 10-4Z" stroke="#96c8ab" fill="#98c5a3"/>'+bloom+'</g>';
  });
  paintGroup('garden-lights',garden.diapers,i=>{
    let x=54+i*53%115,y=83+i*31%67;
    if (x>65 && x<135) y=23+i*19%68;
    const sky=second(garden.diapersBy,i,garden.diapers);
    return '<g transform="translate('+x+' '+y+')"><g class="wings" style="animation-delay:'+(-i*.7)+'s">'+(night?
      '<circle r="8" fill="'+(sky?'#bfe3ff':'#ffd77a')+'" opacity=".24"/><circle r="2.6" fill="'+(sky?'#eef8ff':'#fff8c0')+'"/>':
      '<path fill="'+(sky?'#bfe3ff':'#ffd4bc')+'" d="M0 0C-13-18-12-1-5-1Q-7 7 0 1Q7 7 5-1C12-1 13-18 0 0"/><path stroke="#824561" d="M0-4V3"/>')+'</g></g>';
  });
  reflection.hidden=false;
  setText(reflection.querySelector('span'),night?'Goodnight garden':'Today’s garden');
  drawMedals();
  drawPath();
  gardenLights(age,date);
}
let hopTimer, hops=0;
gardenEl('clover').onclick=()=>{
  clearTimeout(hopTimer);
  welcome.classList.remove('hop','leap');
  void welcome.offsetWidth;
  welcome.classList.add(++hops>=3?'leap':'hop');
  hopTimer=setTimeout(()=>{welcome.classList.remove('hop','leap');hops=0;},1400);
};
reflection.onclick=()=>{
  if (!garden) return;
  const {feeds,diapers,memories}=garden;
  const art=welcome.querySelector('.meadow').cloneNode(true);
  art.querySelector('#clover-kiss').remove();
  for(const node of art.querySelectorAll('[id]')) node.removeAttribute('id');
  art.setAttribute('class','dream');
  art.setAttribute('data-sky','night');
  art.querySelectorAll('.wings').forEach(node=>node.innerHTML='<circle r="7" fill="#ffefa5" opacity=".25"/><circle r="2.4" fill="#ffefa5"/>');
  story.querySelector('.dream')?.remove();
  story.querySelector('.prize').prepend(art);
  const [title,words]=gardenCopy(garden);
  // Who did what today, when both parents helped.
  const shares=[1,2].map(who=>(garden.feedsBy?.[who]||0)+(garden.diapersBy?.[who]||0));
  showStory('reflection',dashboardDate.format(new Date()),title,words,
    [plural(feeds,'feed'),plural(diapers,'change'),memories?plural(memories,'First'):'',
      ...(shares[0]&&shares[1]?[familyNames[1]+' '+shares[0],familyNames[2]+' '+shares[1]]:[])].filter(Boolean).join(' · '));
};
// Same permanent slot order as Garden::Medal. Display order follows the earned dates.
const medalCatalog=[
  ['Midnight Club','moon','A feed between midnight and five. Just you, [[child]] and the moon.'],
  ['First Chapter','flower','The first memory in [[child]]’s book. One day you can read it to them.'],
  ['Little Sommelier','milk','[[child]]’s first recorded bottle. A little moment in your arms.'],
  ['Double Trouble','both','Wet and dirty, all in one. Clover brought a raincoat.'],
  ['Love One Hundred Times','heart','A hundred little acts of care, written down one by one.'],
  ['At Your Table','feed','The first feed in the journal. A quiet beginning.'],
  ['Fresh as a Daisy','diaper','The first change in the journal. A fresh start for [[child]].'],
  ['A Table for Two','nurse','Twenty-five feeds. Twenty-five pauses in the day for [[child]].'],
  ['Fifty Fresh Starts','drop','Fifty changes, down to the very last little snap.'],
  ['In Both Our Voices','letter','[[author1]] and [[author2]] have each written a memory for [[child]].'],
  ['A Little Library','archive','Ten memories tucked between the covers of the book.'],
  ['A Meadow of Care','flower','Two hundred and fifty feeds and changes. A whole meadow of little moments.'],
  ['A Sky Full of Stars','star','Five hundred acts of care. Imagine a star for every one.'],
  ['Tag Team','moon','[[author1]] and [[author2]] both fed [[child]] between midnight and five. A night shared.'],
  ['Night Owls','star','Seven nights shared between you. The moon knows you both by name.']
];
const birthdays=[
  [0,'A Week of [[child]]','calendar','Seven mornings since the day you met.'],
  [1,'One Little Month','star','A whole month of getting to know [[child]].'],
  [3,'A Season Together','flower','Three months of discovering each other.'],
  [6,'Halfway Around the Sun','moon','Six months. Half a trip around the sun together.'],
  [12,'[[child]]’s First Birthday','heart','One whole year since the day you met. Happy birthday, [[child]].']
];
// The local midnight a birthday medal arrives: a week after birth, then whole months.
function medalDay(months) {
  const [y,m,d]=birthday().split('-').map(Number);
  return new Date(y,m-1+months,months?Math.min(d,new Date(y,m+months,0).getDate()):d+7);
}
function earnedMedals(data,now=new Date()) {
  const earned=[];
  for (const [slot,medal] of medalCatalog.entries()) {
    const epoch=data.medals?.[slot];
    if (epoch) earned.push([...medal,epoch]);
  }
  if (birthday()) {
    for (const [months,...medal] of birthdays) {
      const day=medalDay(months);
      if (day<=now) earned.push([...medal,day.getTime()/1000]);
    }
  }
  return earned.sort((a,b)=>b[3]-a[3]);
}
// Counted medals: [slot, goal, garden count, unit, the care that moves it].
// A series waits its turn, so 250 appears once 100 is earned.
const medalGoals=[
  [7,25,'allFeeds','feeds','feed'],
  [8,50,'allChanges','changes','diaper'],
  [4,100,'entries','feeds and changes','feed diaper'],
  [11,250,'entries','feeds and changes','feed diaper'],
  [12,500,'entries','feeds and changes','feed diaper'],
  [10,10,'firsts','memories','first'],
  [14,7,'sharedNights','nights shared','']
];
// The medals still ahead, closest first.
function pathAhead(data,now=new Date()) {
  const steps=[], series=new Set();
  for (const [slot,need,count,unit,kinds] of medalGoals) {
    const have=Math.max(0,data[count]||0);
    if (data.medals?.[slot] || series.has(count) || have>=need) continue;
    series.add(count);
    const [name,icon]=medalCatalog[slot];
    steps.push({name,icon,have,need,kinds,caption:`${have} of ${need} ${unit}`});
  }
  if (birthday()) {
    const [y,m,d]=birthday().split('-').map(Number);
    const born=new Date(y,m-1,d), today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    const next=birthdays.find(([months])=>medalDay(months)>now);
    if (next) {
      const [months,name,icon]=next, day=medalDay(months);
      const need=Math.round((day-born)/864e5), left=Math.round((day-today)/864e5);
      steps.push({name,icon,have:Math.max(0,need-left),need,kinds:'',
        caption:left===1?'Tomorrow':plural(left,'day')+' to go'});
    }
  }
  return steps.sort((a,b)=>b.have/b.need-a.have/a.need);
}
// The counted medal a new feed or change moves closest to. The garden may not count it yet.
function nextStep(kind) {
  if (!garden || !['feed','diaper'].includes(kind)) return null;
  const data={...garden};
  if (garden.version!==state.historyVersion) {
    const count=kind==='feed'?'allFeeds':'allChanges';
    data[count]=(data[count]||0)+1;
    data.entries=(data.entries||0)+1;
  }
  return pathAhead(data).find(step=>step.kinds.includes(kind)) || null;
}
function pathRow(step) {
  const row=document.createElement('li');
  const name=document.createElement('strong');
  name.textContent=step.name;
  const caption=document.createElement('small');
  caption.textContent=step.caption;
  row.append(journalIcon(step.icon,'icon'),name,pathBar(step.have/step.need),caption);
  return row;
}
function pathBar(fraction,from=0) {
  const bar=document.createElement('span');
  bar.className='path-bar';
  bar.setAttribute('aria-hidden','true');
  bar.style.setProperty('--from',from);
  bar.style.setProperty('--progress',Math.min(1,fraction));
  return bar;
}
function drawPath() {
  const steps=pathAhead(garden).slice(0,3);
  const stamp=steps.map(step=>step.name+step.caption).join('/');
  collection.hidden=!lastAwards?.length && !steps.length;
  if (stamp===pathStamp) return;
  pathStamp=stamp;
  gardenEl('path-ahead').hidden=!steps.length;
  gardenEl('path-list').replaceChildren(...steps.map(pathRow));
}
// After a save, the bar moves one step toward the next medal.
function showPath(kind) {
  const path=gardenEl('award-path'), step=nextStep(kind);
  path.hidden=!step;
  if (!step) return;
  setText(path.querySelector('strong'),step.name);
  setText(path.querySelector('small'),step.caption);
  path.querySelector('.path-bar').replaceWith(pathBar(step.have/step.need,Math.max(0,step.have-1)/step.need));
}
function medalDate(epoch) {
  return epoch ? memoryDate.format(new Date(epoch*1000)) : 'Date unknown';
}
function presentMedal([name,icon,meaning,epoch], replay) {
  story.querySelector('.coin').replaceChildren(journalIcon(icon,'emblem'));
  const age=epoch && ageLabel(new Date(epoch*1000));
  showStory('medal',replay?'[[child]]’s medals':'A new medal',name,meaning,
    [medalDate(epoch),age].filter(Boolean).join(' · '),replay);
  if (medalsToShow.length) setText(story.querySelector('button'),'Next medal');
}

function drawMedals() {
  const earned=earnedMedals(garden);
  const names=earned.map(item=>item[0]);
  const stamp=earned.map(item=>item[0]+item[3]).join('/');
  const newOnes=names.filter(name=>lastAwards && !lastAwards.includes(name));
  lastAwards=names;
  if (newOnes.length && savedMoment && story.open && story.dataset.kind===savedMoment) {
    const notice=gardenEl('medal-earned');
    setText(notice,'✦  '+newOnes.join('  ·  '));
    notice.hidden=false;
    gardenEl('award-path').hidden=true;
    medalsToShow.push(...earned.filter(([name])=>newOnes.includes(name)));
    setText(story.querySelector('button'),newOnes.length===1?'See your medal':'See your medals');
    savedMoment=null;
  }
  if (stamp===medalStamp) return;
  medalStamp=stamp;
  gardenEl('medal-count').textContent=earned.length?plural(earned.length,'medal'):'None yet';
  gardenEl('medals-help').hidden=!earned.length;
  if (earned.length) bookDownloads.hidden=false;
  gardenEl('medals').replaceChildren(...earned.map(award=>{
    const [name,icon,,epoch]=award;
    const button=document.createElement('button');
    button.type='button';
    const when=document.createElement('small');
    when.textContent=medalDate(epoch);
    button.append(journalIcon(icon,'icon'),name,when);
    button.onclick=()=>presentMedal(award,true);
    return button;
  }));
}
function fillBottle() {
  const line=gardenEl('bottle-line');
  line.hidden=quantityField.hidden || selectedSubtype()<2;
  gardenEl('milk-level').style.width=Math.min(100,Math.max(0,Number(entryQuantity.value)*12.5))+'%';
}
entryQuantity.addEventListener('input',fillBottle);
const sounds=gardenEl('sounds');
sounds.checked=familyPreference('nursery-chime')==='on';
let synth;
function prepareChime() {
  if (!sounds.checked || !window.AudioContext) return;
  try {
    synth ||= new AudioContext();
    if (synth.state==='suspended') synth.resume().catch(()=>{});
  } catch { /* Audio is optional. */ }
}
document.addEventListener('pointerdown',prepareChime,{passive:true});
sounds.onchange=()=>{
  rememberFamily('nursery-chime',sounds.checked?'on':'off');
  prepareChime();
  chime();
};
let playing=[];
// A song is [[note, beats], ...] with notes such as "E5", "F#4" or "rest".
function pitch(name) {
  const [,letter,accidental,octave]=/^([A-G])([#b]?)(\d)$/.exec(name);
  const step={C:-9,D:-7,E:-5,F:-4,G:-2,A:0,B:2}[letter]+(accidental==='#')-(accidental==='b');
  return 440*2**((Number(octave)-4)+step/12);
}
function hush() {
  for (const note of playing) try { note.stop(); } catch { /* Already stopped. */ }
  playing=[];
}
function chime(song) {
  if (!sounds.checked || !synth) return;
  hush();
  let t=synth.currentTime;
  const notes=song?.length ? song.map(([name,beats])=>{
    const start=t;
    t+=beats*.42;
    return name==='rest' ? null : [pitch(name),start,Math.max(.5,beats*.42+.35)];
  }).filter(Boolean) : [523.25,659.25,783.99].map((tone,i)=>[tone,t+.14*i,.85]);
  for (const [tone,start,length] of notes) {
    const note=synth.createOscillator(), env=synth.createGain();
    note.frequency.value=tone;
    env.gain.setValueAtTime(0,start);
    env.gain.linearRampToValueAtTime(.034,start+.035);
    env.gain.exponentialRampToValueAtTime(.0001,start+length);
    note.connect(env).connect(synth.destination);
    note.start(start);
    note.stop(start+length+.02);
    playing.push(note);
  }
}
for (const scene of [story,dedication]) scene.addEventListener('close',hush);
