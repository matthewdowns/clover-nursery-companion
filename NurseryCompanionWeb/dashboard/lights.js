// Status tuple: revision, master %, mode, flags, start, end, quiet %, local minute.
const lightUI=Object.fromEntries('level mode events timer quiet visitor from until night preview test off soft state note help schedule value'.split(' ').map(k=>[k,gardenEl('light-'+k)]));
const lightForm=gardenEl('lights-form');
const lightFlags=['events','timer','quiet','visitor'];
const lightLabels=[
  'Each flower drifts in and out at its own pace.',
  'A slow, fourteen-second breath together.',
  'The light travels gently from side to side.',
  'Two steady points of warm light.',
  'Dark between events. Preview plays a single bloom.'
];
const wallSeconds=()=>{ const t=new Date(); return t.getHours()*3600+t.getMinutes()*60+t.getSeconds(); };
const hhmm=n=>[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');
let lightRevision,writingLight=false,lightPending,lightEditing=false,lightSync=0,lightMessageTimer,visitorTimeout;
function clearLightDraft(){
  clearTimeout(visitorTimeout);
  lightPending=lightRevision=undefined;
  lightEditing=false;
  lightSync=0;
  lightNote('');
}
function lightNote(message,ms=0){
  clearTimeout(lightMessageTimer);
  setText(lightUI.note,message);
  if(ms) lightMessageTimer=setTimeout(()=>setText(lightUI.note,''),ms);
}
function readLightControls(){
  const l=lightUI;
  return {level:+l.level.value,mode:l.mode.selectedIndex,
    flags:lightFlags.reduce((v,k,i)=>v+(l[k].checked?1<<i:0),0),
    start:l.from.valueAsNumber/60000,end:l.until.valueAsNumber/60000,night:+l.night.value};
}
function showLightControls(){
  const l=lightUI, c=readLightControls();
  const m=Math.floor(wallSeconds()/60);
  const quiet=l.quiet.checked && (c.start<c.end?m>=c.start&&m<c.end:m>=c.start||m<c.end);
  const cap=quiet?Math.min(c.level,c.night):c.level;
  const card=lightForm.querySelector('.firefly-card');
  card.style.setProperty('--shine',cap?Math.pow(cap/100,.34):0);
  card.dataset.mode=c.mode;
  setText(l.state,!connected?'Disconnected':!state?.lights?'Waiting for the board':!c.level?'Both flowers are off':
    quiet?'Quiet hours · '+(cap?cap+'% limit':'lights off'):l.mode.options[c.mode].text);
  setText(l.value,c.level+'%');
  setText(gardenEl('night-value'),c.night+'%');
  setText(l.help,lightLabels[c.mode]);
  l.schedule.hidden=!l.quiet.checked;
  l.test.disabled=l.preview.disabled=!cap || lightEditing || writingLight;
}
function renderLights(){
  const data=state?.lights;
  lightForm.querySelector('fieldset').disabled=!connected || !data || !state.storageReady;
  if(!connected || !data){showLightControls();return;}
  const [rev,level,mode,flags,start,end,night]=data;
  if(rev!==lightRevision && !lightEditing && !writingLight){
    lightRevision=rev;
    lightUI.level.value=level;
    lightUI.mode.selectedIndex=mode;
    lightUI.from.value=hhmm(start);
    lightUI.until.value=hhmm(end);
    lightUI.night.value=night;
    lightFlags.forEach((k,i)=>lightUI[k].checked=!!(flags&(1<<i)));
  }
  showLightControls();
  if(level && (flags&4) && !writingLight && !document.hidden && Date.now()>=lightSync){
    const generation=careGeneration;
    lightSync=Date.now()+600000;
    familyPost('/api/lights',{action:'clock',seconds:wallSeconds(),generation}).then(data=>{
      if(state?.lights?.[0]===rev && generation===careGeneration) {
        state.lights[7]=data.lights[7];
        if (garden) gardenLights(ageAt(new Date()),new Date());
      }
    }).catch(()=>{lightSync=Date.now()+15000;});
  }
}
async function writeLights(){
  if(writingLight || !lightPending) return;
  const config=lightPending,generation=careGeneration;
  lightPending=undefined;
  writingLight=true;
  showLightControls();
  lightNote('Saving on the nursery device…');
  try{
    const result=await familyPost('/api/lights',{action:'save',...config,revision:lightRevision,generation,seconds:wallSeconds()});
    if(generation!==careGeneration)return;
    writeVersion++;
    state.lights=result.lights;
    lightRevision=result.lights[0];
    lightSync=Date.now()+600000;
    if(!lightPending && !lightEditing) lightNote('Saved for both phones.',2400);
  }catch(error){
    if(generation!==careGeneration)return;
    lightPending=lightRevision=undefined;
    lightEditing=false;
    lightNote(error.fromDevice?error.message:'Could not confirm the change. Check the connection and try again.');
    refresh();
  }finally{
    writingLight=false;
    renderLights();
    if(lightPending)writeLights();
  }
}
function saveLightControls(){
  const c=readLightControls();
  if(!Number.isFinite(c.start)||!Number.isFinite(c.end)||((c.flags&4)&&c.start===c.end)){
    if(c.level && (c.flags&4)){
      lightNote('Choose two different times for quiet hours.');
      return;
    }
    c.start=state.lights[4];c.end=state.lights[5];
    lightUI.from.value=hhmm(c.start);lightUI.until.value=hhmm(c.end);
  }
  lightEditing=false;
  lightPending=c;
  showLightControls();
  writeLights();
}
lightForm.onsubmit=e=>e.preventDefault();
lightForm.oninput=()=>{ lightEditing=true;showLightControls(); };
settingsDialog.addEventListener('close',()=>{
  if(lightEditing){lightEditing=false;lightRevision=undefined;renderLights();}
});
lightForm.onchange=saveLightControls;
lightUI.off.onclick=()=>{lightUI.level.value=0;saveLightControls();};
lightUI.soft.onclick=()=>{lightUI.level.value=8;saveLightControls();};
async function sendLightCue(id){
  const data=state?.lights;
  if(!connected || !data?.[1] || (id<10 && !(data[3]&(id===9?8:1)))) return;
  try{
    const result=await familyPost('/api/lights',{action:'cue',id,generation:careGeneration});
    if(id>=10) lightNote(!result.played?'The flowers are off. Check your quiet hours.':
      id===10?'Left flower first, then right.':'Previewing the glow on the device.',6500);
    return result.played;
  }catch{
    if(id>=10) lightNote('The device didn’t confirm the preview. Try again.');
  }
}
lightUI.test.onclick=()=>sendLightCue(10);
lightUI.preview.onclick=()=>sendLightCue(11);
function gardenLights(age,date){
  const data=state?.lights;
  if(!connected || !data?.[1] || document.hidden || viewPanels.today.hidden || document.querySelector('dialog[open]'))return;
  const [,,,flags,start,end,,minute]=data;
  if((flags&4)&&(minute<0 || (start<end?minute>=start&&minute<end:minute>=start||minute<end)))return;
  const day=localDay(date);
  if((flags&1)&&age?.months && !age.days && progress.birthday!==day){
    progress.birthday=day;keepProgress();sendLightCue(8);return;
  }
  if(!(flags&8)||reducedMotion.matches || progress.visit===day || Math.random()>.14)return;
  clearTimeout(visitorTimeout);
  visitorTimeout=setTimeout(()=>{
    if(document.hidden || viewPanels.today.hidden || document.querySelector('dialog[open]') ||
      !state?.lights?.[1] || !(state.lights[3]&8) || reducedMotion.matches)return;
    progress.visit=day;keepProgress();
    const spark=document.createElement('i');
    spark.id='visitor-spark';spark.setAttribute('aria-hidden','true');
    welcome.append(spark);
    visitorTimeout=setTimeout(()=>{
      spark.remove();
      if(!document.hidden && !viewPanels.today.hidden)sendLightCue(9);
    },3000);
  },8500);
}
