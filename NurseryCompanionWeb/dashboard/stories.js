// Headlines and captions are independent so familiar words meet in new combinations.
const extraTitles = {
  nursing:'Within earshot|A familiar rhythm|The softest seat|Near enough|Held awhile|Two heartbeats|A little hush|Milk and murmurs|In your arms|A quiet corner|The world can wait|Tucked in close|Room for two|The listening place|A tender minute|A familiar tune|Little anchor|Time together',
  milk:'A bottle of care|Milk for one|Every little drop|The house white|From you with love|A little pour|Special reserve|A seat by your heart|The good stuff|A tiny toast|A sip and a sigh|A bottle for [[child]]|A labor of love|The milk cart|A small treasure|By the ounce|A little table|Something precious',
  formula:'Made for [[child]]|The bottle club|A little recipe|A seat for one|The house special|A tiny regular|Bottle break|The mixing bowl|From scoop to sip|A little bottle date|[[child]]’s café|A very small order|The sweetest guest|Fresh from the kitchen|The bottle brigade|Chef’s choice|An armful of love|One little bottle',
  wet:'After the rain|Puddle patrol|The dry side|A little sunshine|A fresh landing|Raincoat ready|All clear|Cloud watch|The umbrella club|A dry spell|Two tabs later|The weather desk|A drier outlook|A passing cloud|Back to dry|Forecast revised|The splash report|Clouds parting',
  dirty:'Parcel collected|The great escape|Wipes at the ready|A small operation|Fresh start|Mission accomplished|An expert change|The cleanup crew|A tidy finish|In the bag|The nose knows|One for the books|The changing guard|A fresh pair of tabs|A very tiny client|All wrapped up|Wipe of honor|The pit crew',
  both:'A double bill|Two acts, one show|A busy diaper|Twice the adventure|A double take|One of everything|The grand finale|The whole package|A little duet|A mixed bag|The works|An eventful change|Rain and mud|The double shift|Two tricks at once|The combo platter|A double helping|Full house',
  first:'A page for later|Remember this|In @’s own words|A tiny landmark|A story for someday|[[child]] through @’s eyes|Between these pages|A piece of this story|One for the ages|A keepsake from @|Written with love|A new little chapter|A day to remember|For a future birthday|In the family album|A line from @|A moment in ink|Pressed like a flower'
};
const extraLines = {
  nursing:[
    '[[child]] knows that heartbeat. A familiar sound from the very beginning.',
    '# together in your own little corner of the world.',
    'Some things are measured in minutes. Others in the curve of a tiny cheek.',
    'Nursing takes time. You gave [[child]] yours.',
    'Clover kept watch in the garden while you held [[child]] close.',
    'A nursing pause, with room for a song if you felt like singing.',
    'The journal can remember the minutes. You get to remember that little face.',
    'A little milk, a familiar voice, a place to curl up.',
    'There’s a whole world to discover. For now, there’s you.',
    '# at the breast. Another flower for [[child]]’s garden.',
    'Even on the harder days, being here with them counts.',
    'You’ve held them through another feed. Let your shoulders drop a little.',
    'A little space in the day shaped exactly like [[child]].',
    'If this moment had a soundtrack, it would start with your heartbeat.'
  ],
  milk:[
    'Before the first sip, someone already put time and care into this milk.',
    'A bottle of breast milk for [[child]]. Clover will mind the flowers.',
    '# of breast milk, and a little more of this story in the journal.',
    'There’s a lot of work behind the little marks on this bottle.',
    'The bottle fits in one hand. The love behind it would fill the room.',
    'Breast milk for the smallest member of the family.',
    'Milk by the bottle, affection by the armful.',
    'Clover’s café has one customer and a very devoted staff.',
    'Another milk flower opens in [[child]]’s garden.',
    'From the time spent making milk to the arms holding the bottle.',
    'The tiniest guest has the very best view of you.',
    'A breast milk bottle, served at [[child]]’s own pace.',
    'That bottle had a whole journey before it got to them.',
    'You took care of the milk. The journal has the details.'
  ],
  formula:[
    'One carefully made bottle for a very important little person.',
    'A formula feed for [[child]]. Clover sends compliments to the kitchen.',
    'The café is small enough to fit in the crook of your arm.',
    'You made the formula. [[child]] made it a date.',
    '# of formula, with all the attention in the room.',
    'Some recipes come with a tiny audience.',
    'A little bottle, a familiar face, a moment just for them.',
    'Every scoop is one of those quiet things you do for [[child]].',
    'Clover has added a flower to the menu in honor of this bottle.',
    'A formula bottle for one, a little time together for two.',
    'There’s care in the measuring and care in the holding.',
    'The smallest table in the house has excellent service.',
    'The journal has this feed. No need to keep the numbers in your head.',
    'Another bottle prepared, another little part of the day cared for.'
  ],
  wet:[
    'Clover checked under the umbrella. All dry in there.',
    'A fresh diaper and a clear runway for those little feet.',
    'A # shower came through. The changing table is back in business.',
    'The old diaper took the rain with it.',
    'Clover can put the little yellow raincoat away for now.',
    'Wet diaper out, fresh diaper in. A small kindness, many times over.',
    'A tiny weather system passed through the nursery.',
    'Dry and ready for the next important appointment with a cuddle.',
    'Two tabs fastened, one little cloud sent on its way.',
    'The umbrella department would like to thank you for your service.',
    'A fresh start for [[child]], right down to the last little fold.',
    'The rain has moved on. Clover is looking for a rainbow.',
    'That wet diaper had a good run. Its shift is over.',
    'A little less soggy, thanks to you.'
  ],
  dirty:[
    'The smallest person in the house has a very efficient mail service.',
    'One # cleanup later, [[child]] is back in a fresh diaper.',
    'Clover held the fort. You handled the interesting part.',
    'One dirty diaper has officially left the building.',
    'An unglamorous little act of love. Especially the love part.',
    'Little feet, lots of moving parts. You got the job done.',
    'A round of applause from the stuffed animals, please.',
    'The evidence has been filed under “Things we do for love.”',
    'Fresh tabs, clean slate. The wipes can take a breather.',
    '[[child]] made it. You made it disappear.',
    'A tiny production with a very dedicated backstage crew.',
    'That parcel came with no return address.',
    'The bin gets the diaper. You get the glory.',
    'Clover has nominated you for outstanding work in a tricky situation.'
  ],
  both:[
    '[[child]] checked both boxes. You handled the rest.',
    'Raincoat on, wipes out. A very busy day at Clover’s weather desk.',
    'A wet diaper with a plot twist.',
    'A splash and a parcel, delivered to the very same address.',
    '# One fresh diaper later, the show is over.',
    'Two jobs for the price of one. That price was a few wipes.',
    'A little rain, a little mud, and a very good rescue.',
    '[[child]] went for variety. You went for a fresh diaper.',
    'Both departments reporting in. The changing crew has it covered.',
    'One set of tabs was keeping quite a secret.',
    'The weather report and the mail arrived together.',
    'Wet and dirty, handled in a single pit stop.',
    'Clover’s tiny umbrella could only do so much. Good thing you were here.',
    'Two reasons for a change, one very loved little one.'
  ]
};
const byHour = {
  feed:[
    'By moonlight|A feed under the stars|In the hush|A moonlit feed|After dark|A quiet watch|A night together|Moonlight with [[child]]|A feed by moonlight|A little night music|The late table|The night shift',
    'Morning with [[child]]|A morning together|Breakfast with [[child]]|A bloom before noon|A morning feed|The early edition|The morning table|A little morning light|Good morning, [[child]]|A new day together|Morning in the garden|A morning interlude',
    'An afternoon feed|A little afternoon pause|The afternoon café|The afternoon hour|An afternoon bloom|The daylight shift|Sunlit hours|A pause after noon|The afternoon table|Afternoon with [[child]]|An afternoon together|A little daylight',
    'An evening feed|The supper club|Evening together|At the end of the day|An evening pause|An evening bloom|The evening table|Dusk in the garden|A feed at day’s end|The supper hour|Evening with [[child]]|The evening edition'
  ],
  diaper:[
    'The moonlit crew|Clover’s night shift|A moonlit victory|After dark|The overnight crew|A change under the stars|A night in the nursery|A tiny night owl|The moon is on duty|A night shift win|Moonlight and wipes|Night watch',
    'The morning crew|A morning victory|Fresh before noon|The morning shift|The early report|A morning change|A fresh morning|The breakfast shift|Morning on duty|A change before noon|A new day with [[child]]|A morning adventure',
    'The afternoon shift|A daytime victory|An afternoon change|The afternoon crew|Fresh after noon|A daytime adventure|The afternoon report|A little daylight|Afternoon with [[child]]|A sunny little victory|The second shift|An afternoon pit stop',
    'The evening crew|An evening change|The evening report|An evening victory|The late edition|The evening shift|A little evening win|The supper shift|Evening in the nursery|A change at day’s end|Evening with [[child]]|The evening patrol'
  ]
};
const rotationKey = 'nursery-story-decks-v1';
const rotationCache=new Map();
const replayKey='nursery-replay-decks-v1';
// Persist only numeric positions. Each item waits at least half a deck
// before returning, even across shuffle boundaries and reloads.
function draw(key, items, preview) {
  if (preview!==undefined) return items[preview%items.length];
  const storageKey=['revisit','medalSignoff'].includes(key) ? replayKey : rotationKey;
  let decks;
  try { decks=JSON.parse(rotationCache.get(storageKey) || familyPreference(storageKey)); } catch {}
  if (!decks || typeof decks!=='object' || Array.isArray(decks)) decks={};
  const n=items.length;
  let [order,pos]=Array.isArray(decks[key])?decks[key]:[];
  if (!Array.isArray(order) || order.length!==n || new Set(order).size!==n ||
      !order.every(i=>Number.isInteger(i)&&i>=0&&i<n) || !Number.isInteger(pos) || pos<0 || pos>n) {
    order=[]; pos=n;
  }
  if (pos===n) {
    // Reintroduce the previous deck's recent items one at a time.
    const pool=order.length ? order.slice() : items.map((_,i)=>i);
    const hold=order.length ? Math.floor(n/2) : 0;
    order=[];
    for (let i=0;i<n;i++) {
      const available=pool.length-Math.max(0,hold-i);
      order.push(pool.splice(Math.floor(Math.random()*available),1)[0]);
    }
    pos=0;
  }
  decks[key]=[order,pos+1];
  const value=JSON.stringify(decks);
  rememberFamily(storageKey,value);
  rotationCache.set(storageKey,familyPreference(storageKey)===value?'':value);
  return items[order[pos]];
}
function storyLabel(kind,entry,preview) {
  if (preview) return 'Preview';
  if (kind==='first') return draw('firstLabel',[
    'Saved in [[child]]’s book','A First to keep','In [[child]]’s own story','A new page for [[child]]',
    'From the family archive','A keepsake for [[child]]','In the book of Firsts','A memory saved',
    'A page for someday','From the early years','In the keepsake book','Saved for later'
  ]);
  if (!entry.epoch) return careMoments[kind][1];
  const h=new Date(entry.epoch*1000).getHours();
  const period=h<5?0:h<12?1:h<17?2:h<21?3:0;
  return draw(kind+period,byHour[kind][period].split('|'));
}

const gardenWords={
  memories:[
    'A little piece of today is tucked safely into [[child]]’s book.',
    'One day you might read this page together. For now, the moon keeps it company.',
    'A First found its way into the garden today. Clover saved it a spot among the flowers.',
    'The ink is still fresh on today’s page. What a lovely thing to leave for them.',
    'Today gave you something to remember. Now [[child]] gets to keep it too.',
    'Clover slipped a violet between the pages to mark this day.',
    'Years from now, a few words from today can bring you right back here.',
    'The moon is just bright enough to read the newest page in [[child]]’s book.'
  ],
  mixed:[
    'A flower for every feed. A firefly for every change. Look at the garden you grew together.',
    'Clover follows the little lights from flower to flower. Each one began with you.',
    'Milk became petals, changes became lights, and all of it became a day with [[child]].',
    'Every little light has a story. So does every bloom.',
    'The flowers have company tonight. See the fireflies keeping watch?',
    'Clover is counting petals and lights. You can let the numbers go.',
    'Feeds and fresh diapers, all scattered across the garden like little stars.',
    'A little light here, a flower there. What a beautiful way to spend a day caring for them.',
    'A flower and a firefly met in the grass. They both had a story about [[child]].',
    'If the day felt like a blur, here are a few bright pieces of it.',
    'Even the smallest acts of care leave something glowing behind.',
    'Clover has a front-row seat for the firefly ballet among the flowers.',
    'The moon paints the petals silver. The fireflies add a little gold.',
    'Some of today was measured in milk, some in wipes. This is how Clover remembers it.',
    'You did the little things again and again. Look what grew.',
    'Between the petals and the lights, Clover found a place to rest.'
  ],
  feeds:[
    'Each little flower remembers a time you held [[child]] close.',
    'The moon found a new bloom in the milk garden.',
    'Clover is saving a petal from today’s feed for tomorrow.',
    'A feed takes a little time. In this garden it leaves a flower behind.',
    'What grows in a garden tended with milk and cuddles? Take a look.',
    'There’s a bloom here that started in your arms.',
    'A flower opens where you paused to feed [[child]].',
    'Clover picked a place in the moonlight for a milk blossom.'
  ],
  diapers:[
    'Each light is a moment you made them comfortable again.',
    'The changes you made today left a little light in the garden.',
    'A firefly came to visit after a diaper change. Clover is delighted.',
    'There’s a tiny lantern here for the work of keeping [[child]] dry.',
    'A fresh diaper for [[child]], a glow in the garden for Clover.',
    'Clover has a little light to read by, thanks to you.',
    'One little change was enough to light up the garden.',
    'That glow between the leaves is a thank-you for the fresh start.'
  ],
  quiet:[
    'Clover has found a quiet place under the moon. Stay a little while.',
    'There’s a place beside Clover if you need a moment to yourself.',
    'The moon is out in [[child]]’s garden. Nothing needs your attention here.',
    'Clover is listening to the grass with those long ears.',
    'A little patch of sky, a sleepy rabbit, a moment to breathe.',
    'The garden is quiet. There’s room here for a day that went unwritten.',
    'Some days belong entirely to the people who lived them.',
    'A crescent moon makes a lovely cradle for a daydream.'
  ]
};
function gardenCopy({feeds,diapers,memories}) {
  const group=memories?'memories':feeds&&diapers?'mixed':feeds?'feeds':diapers?'diapers':'quiet';
  const title=draw('moonTitle',[
    'Under [[child]]’s moon','The garden at rest','Clover’s lullaby','A pocket of night',
    'Beneath the stars','The moon garden','A hush in the leaves','A little night music',
    'Where the moon waits','[[child]]’s little sky','A soft place to land','The quiet hour',
    'Clover at dusk','A silver crescent','By the light of the moon','Stars over [[child]]',
    'The listening garden','A moon for two','The sky above them','Between the stars'
  ]);
  return [title,draw('moon'+group,gardenWords[group])];
}
