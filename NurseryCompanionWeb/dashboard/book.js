// Standalone print edition. All paths are local, and family text only enters text nodes or
// passes through text(). Photos are JPEG data made on this phone and signatures are checked path data.
function illustratedBook(rows, duplex=false, extra={}) {
  const text=value=>{const node=document.createElement('p');node.textContent=value;return node.innerHTML;};
  const ids=['spark','fur','honey','petal-pair','blossom','little-rabbit',
    ...new Set([...medalCatalog.map(m=>m[1]),...birthdays.map(m=>m[2]),'diaper','drop'].map(icon=>'i-'+icon))];
  const art=ids.map(id=>document.getElementById(id).outerHTML).join('');
  const use=(id,x,y,scale=1,angle=0)=>`<use href="#${id}" transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})"/>`;
  const mirror=shape=>shape+'<g transform="scale(-1 1)">'+shape+'</g>';
  const definitions=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${art}
    <linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#213204"/><stop offset=".58" stop-color="#307545"/><stop offset="1" stop-color="#f4b29e"/></linearGradient>
    <radialGradient id="silken"><stop stop-color="#ddf4e4"/><stop offset="1" stop-color="#51965f"/></radialGradient>
    <g id="pet"><path d="M0 0C-10-3-22-16-12-23Q-6-28 0-24C9-31 22-19 11-9Q6-3 0 0" fill="url(#silken)" stroke="#347143" stroke-width=".8"/>
      <path d="M0 0V-17M0-3L-7-14M1-4L7-13" fill="none" stroke="#1b623a" stroke-width=".65"/></g>
    <g id="viola">${[34,-34,108,-108,180].map(a=>use('pet',0,0,1,a)).join('')}
      <circle r="5.5" fill="#ffe5a4" stroke="#ad7638"/><circle r="2.8" fill="#b67c31"/></g>
    <g id="leaf"><path d="M0 0Q-23-15-6-41Q12-22 0 0" fill="#91a690" stroke="#527261"/>
      <path d="M0 0L-6-36M-3-19L-10-24M-2-12L2-21" stroke="#f8f4dd" fill="none"/></g>
    <g id="vine">
      <path d="M0 0Q-83 4-116-38T-153-139M-74-14Q-112-49-100-89M-105-29Q-155-52-184-29M-145-93Q-149-135-118-158M-72-14Q-42-10-44-57" stroke="#678272" stroke-width="2" fill="none"/>
      ${[[-18,0,-53],[-38,-2,-24],[-68,-10,-94],[-98,-24,17],[-105,-48,-22],[-143,-44,-76],[-147,-80,-40],[-150,-108,42],[-141,-124,13],[-44,-28,48]].map(([x,y,r])=>use('leaf',x,y,.83,r)).join('')}
      <g fill="#ce9c52"><circle cx="-181" cy="-30" r="5"/><circle cx="-192" cy="-22" r="3"/><circle cx="-119" cy="-158" r="4"/></g>
      ${use('viola',-152,-141,.71,-22)+use('viola',-110,-61,1.05,25)+use('viola',-143,-27,.68)+use('viola',-60,-18,.62,-15)+use('viola',-44,-53,.42)}
    </g>
    <g id="corner">
      <path d="M0 101V31Q31 31 31 0H128M8 81V38Q38 38 38 8H90" fill="none" stroke="#b68c49"/>
      ${use('leaf',24,22,.86,83)+use('leaf',24,24,.73,123)+use('leaf',18,22,.77,181)+use('viola',21,20,.7,15)+use('viola',65,14,.36)+use('viola',11,67,.29)}
    </g>
    <clipPath id="skyline"><circle r="134"/></clipPath>
    <g id="plate">
      <circle r="143" fill="none" stroke="#ac7d39"/><circle r="139" fill="none" stroke="#b68c49" stroke-width="2" stroke-dasharray="1 5"/>
      <g clip-path="url(#skyline)">
        <circle r="134" fill="url(#dusk)"/>
        <path d="M65-102a33 33 0 1 0 28 42A31 31 0 0 1 65-102" fill="#ffdfa1"/>
        <g fill="#ffe8b2">${[[-70,-64,1.1],[-100,-17,.58],[10,-107,.8],[101,-16,1.1],[-33,-85,.44],[44,-40,.5]].map(a=>use('spark',...a)).join('')}
        ${Array.from({length:40},(_,i)=>`<circle cx="${i*71%242-121}" cy="${-i*47%137}" r="${i%3*.46+.56}"/>`).join('')}</g>
        <path d="M-140 6Q-90-10 20 45T140 0V140H-140" fill="#74ad9a"/>
        <path d="M140 10Q76 4-26 53T-140 31V140H140" fill="#37734a"/>
        <path d="M-140 60Q-70 87 0 68T140 48V140H-140" fill="#28481f"/>
        ${use('little-rabbit',0,20,.88)}
      </g>
      ${mirror(use('vine',0,137))}${use('viola',0,129,1.1)}
    </g>
  </defs></svg>`;
  const svg=(cls,view,shape)=>`<svg class="${cls}" viewBox="${view}" aria-hidden="true">${shape}</svg>`;
  const vignette=svg('plate','-205 -151 410 315',use('plate',0,0));
  const ornament=svg('rule','-105 -14 210 28',mirror('<path d="M-100 0H-21" stroke="#ba9654"/>'+use('spark',-20,0,.53))+use('viola',0,0,.48));
  const flourish=svg('flourish','-160 -22 320 44',mirror(
    '<path d="M0 18Q-12-11-49 1T-106 4Q-129-7-99-12C-83-12-77 2-91 4Q-100 4-96-4M-17 7Q-46-13-72-1T-143-3M0 18Q-32-12-44 8Q-46 17-34 14" fill="none" stroke="#b38b4d" stroke-width="1.4"/>'+
    use('spark',-148,-4,.9))+use('viola',0,2,.56));
  const corners=[0,1,2,3].map(i=>svg('edge e'+i,'-4 -4 138 112',use('corner',0,0))).join('');
  const edition=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>[[child]]’s Story</title><style>
*{box-sizing:border-box}
body{margin:0;background:#e6eee9;color:#1c3825;font:14pt/1.4 Georgia,"Times New Roman",serif}
.sheet{margin:1em auto;width:8.5in;height:10.98in;padding:.55in .55in .55in 1.05in;background:white;box-shadow:0 5px 22px #24452524;break-after:page}
.sheet:last-child{break-after:auto}
.duplex .sheet:nth-child(even){padding-inline:.55in 1.05in}
.frame{position:relative;height:100%;border:1px solid #c5a368;outline:1px solid #e3d1af;outline-offset:-6px;text-align:center;padding:.44in .5in .35in;display:flex;flex-direction:column;align-items:center}
.edge{width:1.37in;position:absolute;fill:#b18848}
.e0,.e1{top:-4px}.e2,.e3{bottom:-4px}.e0,.e2{left:-4px}.e1,.e3{right:-4px}
.e1{transform:scaleX(-1)}.e2{transform:scaleY(-1)}.e3{transform:scale(-1)}
svg{display:block;flex:none}
.flourish{width:3.5in;fill:#b38b4d}.flourish:last-child{transform:rotate(180deg)}.plate{width:5.3in}.rule{width:2in;fill:#b18848;margin:.09in auto}
.cover .frame{justify-content:center;gap:.18in}
h1,h2,h3,p{margin:0;font-weight:400}
h1,h2{overflow-wrap:anywhere;max-width:100%;font-family:"Palatino Linotype",Palatino,Georgia,serif;font-style:italic;font-size:56pt;line-height:1.08;color:#1c4d2d;letter-spacing:-.045em}
h1{font-size:[[title_size]]pt}h2{font-size:32pt;margin:.1in auto 0}
h3{font-size:17pt;line-height:1.2;color:#166440;margin-bottom:.04in}
small,footer{font:600 8.5pt/1.45 "Segoe UI",Arial,sans-serif;color:#705237;letter-spacing:.2em;text-transform:uppercase}
.cover small{letter-spacing:.32em}.cover p{font-size:18pt;font-style:italic;color:#3c684e}
.entries{width:100%;display:flex;flex-direction:column;flex:1;justify-content:space-evenly;min-height:0}
article{display:grid;grid-template-columns:.95in 1fr;gap:.23in;text-align:left;align-items:center;position:relative;min-width:0;break-inside:avoid;padding-block:.11in}
article+article:before{content:"";position:absolute;top:0;width:75%;left:12.5%;border-top:1px solid #e3d5be}
article small{display:block;letter-spacing:.095em;font-size:9pt;margin-bottom:.055in;color:#755d6c}
article p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14pt;line-height:1.36}
article div{min-width:0}
article:not(.award) p{font-style:italic;font-size:16pt;color:#15492a}
.award p{font-size:13pt;color:#375041}
aside{position:relative;padding-bottom:.14in}.tails{position:absolute;width:.68in;bottom:0;left:50%;transform:translateX(-50%)}
.badge{position:relative;background:white;width:.68in;padding:.135in;color:#976323;border:3px double #c79e5a;border-radius:50%;margin:auto}
.memory{width:.95in}
footer{margin-top:auto;width:100%;display:flex;justify-content:center;align-items:center;gap:.15in;font-size:7.5pt}
footer svg{width:.2in}
.notes{width:88%;color:#327350;font-style:italic;margin:.22in auto .35in}
.notes div{height:.38in;border-bottom:1px solid #ded1d9}
.line{grid-template-columns:1fr;padding-block:.05in}.line p{font-style:normal!important;font-size:12.5pt!important;color:#1c3825!important}
.summary{font-style:italic;font-size:13pt;color:#3c684e;margin-top:.02in}
.facts{display:grid;grid-template-columns:1fr 1fr;gap:.12in .35in;width:86%;margin:.18in auto .1in;text-align:left}
.facts dt{font:600 8pt "Segoe UI",Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#755d6c}.facts dd{margin:0;font-size:14pt;color:#15492a}
.story{white-space:pre-wrap;overflow-wrap:anywhere;text-align:left;font-size:12.5pt;line-height:1.5;width:86%;margin-top:.12in}
table{width:86%;border-collapse:collapse;font-size:11pt;margin-top:.12in;text-align:left}td,th{padding:.05in .06in;border-bottom:1px solid #e3d5be}
th{font:600 7.5pt "Segoe UI",Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#705237}
.growth{width:86%;margin-top:.15in}.growth path{fill:none;stroke:#166440;stroke-width:2}.growth line{stroke:#e3d5be}
.photos{flex:1;min-height:0;width:100%;display:flex;flex-direction:column;justify-content:space-evenly;gap:.2in}
.photos img{display:block;max-width:92%;max-height:4.05in;margin:auto;border:5px solid white;outline:1px solid #c5a368}
.signatures{display:flex;flex-direction:column;gap:.4in;margin:.45in auto 0;width:62%}.signatures figure{margin:0}
.signatures svg{width:100%;fill:none;stroke:#1c3825;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.signatures figcaption{border-top:1px solid #c5a368;padding-top:.06in;font:600 8.5pt "Segoe UI",Arial,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#705237}
@page{size:letter portrait;margin:0}
@media print{body{background:white}.sheet{margin:0;box-shadow:none}}
@media screen and (max-width:819px){.sheet{zoom:.45;zoom:calc(100vw / 816px)}}
</style><body>${definitions}<main class="${duplex?'duplex':''}">`;
  const groups=new Map();
  const monthFormat=new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric'});
  const host=document.createElement('div');
  host.style.cssText='position:fixed;top:0;left:0;visibility:hidden;pointer-events:none';
  const root=host.attachShadow({mode:'closed'});
  root.innerHTML=edition.slice(edition.indexOf('<style>'),edition.indexOf('</style>')+8)+
    '<section class="sheet" style="zoom:1"><div class="frame"><div class="entries" style="display:block"></div></div></section>';
  const measure=root.querySelector('.entries');
  document.body.append(host);
  try {
    for (const [,epoch,author,text,medal,type] of rows) {
      const day=epoch && new Date(epoch*1000);
      const month=day?monthFormat.format(day):'Undated medals';
      if (!groups.has(month)) groups.set(month,[]);
      const item=document.createElement('article');
      const copy=document.createElement('div');
      const caption=document.createElement('small');
      caption.textContent=[medalDate(epoch),medal?'Medal':familyNames[author],day && ageLabel(day)].filter(Boolean).join(' · ');
      copy.append(caption);
      if (medal) {
        item.className='award';
        const title=document.createElement('h3');
        title.textContent=medal[0];
        const seal=document.createElement('aside');
        seal.innerHTML=svg('tails','-40 0 80 24',mirror('<path d="M-8 0L-26 0L-34 22L-21 17L-13 24Z" fill="#3f8269"/><path d="M-22 2L-28 18M-13 2L-18 18" stroke="#f4cc83" fill="none"/>'));
        seal.append(journalIcon(medal[1],'badge'));
        item.append(seal);
        copy.append(title);
      } else if (type==='line') {
        item.className='line';
      } else {
        item.innerHTML=svg('memory','-70 -60 140 120',mirror(use('vine',0,45,.32))+use('viola',0,0,1.4));
      }
      const note=document.createElement('p');
      note.textContent=text;
      copy.append(note);
      item.append(copy);
      measure.append(item);
      item.dataset.weight=type==='line'?'.34':'1';
      groups.get(month).push(item);
    }
    // Measure in the print typeface. Keep each event together with room for font substitutions.
    const sheets=[];
    for (const [month,items] of groups) {
      const sizes=items.map(item=>item.offsetHeight);
      // A month summary takes a line under the heading.
      const room=extra.summaries?.has(month)?535:565;
      const parts=[];
      let part=[],height=0,weight=0;
      for (const [index,item] of items.entries()) {
        let size=sizes[index];
        const share=Number(item.dataset.weight);
        if (size>530) {
          item.querySelector('p').style.whiteSpace='normal';
          size=item.offsetHeight;
        }
        if (part.length && (weight+share>4.01 || height+size>room)) {
          parts.push(part);
          part=[];height=weight=0;
        }
        item.removeAttribute('data-weight');
        part.push({html:item.outerHTML,size});
        height+=size;
        weight+=share;
      }
      parts.push(part);
      const last=parts.at(-1),previous=parts.at(-2);
      if (previous?.length>2 && last.length===1 && last[0].size+previous.at(-1).size<room)
        last.unshift(previous.pop());
      parts.forEach((items,i)=>sheets.push({month,items,number:i+1,total:parts.length}));
    }
    const sheet=(cls,body)=>`<section class="sheet ${cls}"><div class="frame">${corners}${body}</div></section>`;
    const cover=sheet('cover',`${flourish}<small>A family keepsake</small>${vignette}<h1>[[child]]’s Story</h1>${ornament}<p>Firsts &amp; little victories</p>${flourish}`);
    let folio=0;
    const footer=()=>`<footer>[[child]]’s Story ${svg('folio','-30 -30 60 60',use('viola',0,0))} ${String(++folio).padStart(2,'0')}</footer>`;
    const pages=[];
    const birth=extra.birth;
    if (birth) pages.push(sheet('birth',`<small>The day you arrived</small><h2>${text(birth.title)}</h2>${ornament}
      ${birth.facts.length?'<dl class="facts">'+birth.facts.map(([label,value])=>`<div><dt>${text(label)}</dt><dd>${text(value)}</dd></div>`).join('')+'</dl>':''}
      ${birth.story?'<p class="story">'+text(birth.story)+'</p>':''}${footer()}`));
    for (const {month,items,number,total} of sheets) {
      const notes=items.reduce((sum,item)=>sum+item.size,0)<305?
        '<div class="notes">A little more to remember'+ '<div></div>'.repeat(4)+'</div>':'';
      const summary=number===1 && extra.summaries?.get(month);
      pages.push(sheet('chapter',`<small>${total>1?'Part '+number+' of '+total:'From our journal'}</small>
        <h2>${month}</h2>${ornament}${summary?'<p class="summary">'+text(summary)+'</p>':''}<div class="entries">${items.map(item=>item.html).join('')}</div>
        ${notes}${footer()}`));
    }
    const growth=extra.growth || [];
    if (growth.length) {
      const weights=growth.filter(row=>row[2]);
      let chart='';
      if (weights.length>1) {
        const times=weights.map(row=>dayFromNumber(row[1]).getTime()),grams=weights.map(row=>row[2]);
        const [t0,t1,g0,g1]=[Math.min(...times),Math.max(...times),Math.min(...grams),Math.max(...grams)];
        chart=svg('growth','0 0 300 110','<line x1="6" y1="100" x2="294" y2="100"/><path d="'+weights.map((row,i)=>
          (i?'L':'M')+(6+288*(times[i]-t0)/Math.max(1,t1-t0)).toFixed(1)+' '+(100-90*(grams[i]-g0)/Math.max(1,g1-g0)).toFixed(1)).join('')+'"/>');
      }
      const recent=growth.slice(-16);
      pages.push(sheet('growing',`<small>Measured with love</small><h2>Growing</h2>${ornament}${chart}
        <table><tr><th>Date</th><th>Weight</th><th>Length</th><th>Head</th></tr>${recent.map(([,day,grams,length,head])=>
          `<tr><td>${text(memoryDate.format(dayFromNumber(day)))}</td><td>${grams?text(weightLabel(grams)):''}</td><td>${length?text(inches(length)):''}</td><td>${head?text(inches(head)):''}</td></tr>`).join('')}</table>${footer()}`));
    }
    const photos=(extra.photos || []).filter(url=>/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(url));
    for (let i=0;i<photos.length;i+=2) {
      pages.push(sheet('pictures',`<small>${i?'More pictures':'Pictures'}</small>${ornament}<div class="photos">${photos.slice(i,i+2)
        .map(url=>'<img alt="" src="'+url+'">').join('')}</div>${footer()}`));
    }
    const signed=[1,2].filter(author=>/^[MLQCZmlqcz0-9 .,-]+$/.test(extra.signatures?.[author-1] || ''));
    if (signed.length) {
      pages.push(sheet('signed',`<small>With all our love</small><h2>Yours, always</h2>${ornament}<div class="signatures">${signed.map(author=>
        `<figure>${svg('signature','0 0 300 100','<path d="'+extra.signatures[author-1]+'"/>')}<figcaption>${text(familyNames[author])}</figcaption></figure>`).join('')}</div>${footer()}`));
    }
    return edition+cover+pages.join('')+'</main></body></html>';
  } finally { host.remove(); }
}
