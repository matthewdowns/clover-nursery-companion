[Clover](../../README.md) / [v2 design](README.md) / Web app

# v2 web app

What the app on the phones does, looks like and says. It isn't built yet: a [stub page](../../firmware/app-stub/) stands in for it. [The plan](plan.md) says what comes first.

The app talks to Clover only through the [API](api.md). If this page and the API page disagree, the API page wins.

- **`[REVIEW]`** marks health text that a pediatrician must approve before release.
- **`[UNTESTED]`** marks something nobody has tried on a real phone.
- **Example family:** the child is Wren, the parents are Robin and Ash, and the helper is Jo. All are invented.

**Contents:** [Promise](#promise-and-principles) · [Layout](#places-and-sheets) · [Meadow](#the-meadow) · [Setup and joining](#setup-and-joining) · [Today](#today) · [Night](#night) · [Logging](#logging) · [Timers and handover](#timers-and-handover) · [Days](#days) · [Helper](#the-helpers-page) · [Room and lights](#room-and-lights) · [Insights](#insights) · [Growth](#growth) · [Book](#the-book) · [Settings](#settings) · [Moments](#signature-moments) · [Look](#look) · [Words](#words) · [Accessibility](#accessibility) · [Sync](#sync-and-offline) · [Copies](#copies-restore-and-start-over) · [Build](#building-the-app) · [Order](#order-of-work) · [Tests](#tests)

## Promise and principles

**Clover remembers the day, so you can look at your baby.**

When two principles disagree, the earlier one wins.

1. **True before pretty.** Never show a stale, assumed or uncertain fact as certain. "Saved" means Clover has stored it.
2. **Log first, correct after.** One tap makes a valid entry. Details are added to it, never demanded before it.
3. **The night is sacred.** At night the app is smaller, darker and quieter.
4. **Record, never judge.** No scores, targets, streaks, comparisons or verdicts about a baby or a parent.
5. **Two people, one memory.** Everything a parent needs to take over is there without asking. Nothing counts who did more.
6. **Light use looks complete.** Two taps in a day still make a lovely page.
7. **The room is part of the app.** The two flowers on the wall and the two on the screen are the same flowers.
8. **One finished thing beats three good ones.** Anything not on the [Must list](#order-of-work) waits.

## Places and sheets

There are three places. Everything else is a sheet over one of them.

| Place | Its question | Holds |
| --- | --- | --- |
| **Today** | What just happened, and what do I do now? | The meadow, one sentence, one card, the log dock |
| **Days** | What happened then? | Every past day, drawn and listed. Search, filters, the visit sheet |
| **Book** | What do we want to keep? | Month chapters with firsts, letters, growth and photos |

| Sheet | Opened from | Holds |
| --- | --- | --- |
| **More** | The More tile in the dock | The other things to log, and "This is hard right now" |
| **Room** | The room line, or a lamp in the meadow | The air, its history, the lights |
| **Us** | The two flower emblems, top right | Heart, note, "Your turn", letters, people, For you. Settings is its last row |
| **Entry** | Any entry, anywhere | Every field of one entry, its history, and Remove |
| **Settings** | Us | Family, tracking, look, lights, device, data, help |

- The tab bar has three labelled tabs: Today, Days, Book. It never grows and never shows a badge or a number.
- Each place has one name, used everywhere.
- Sheets have a visible Close button at the bottom, within thumb reach. Swiping down also works.
- The phone's Back gesture closes the top sheet. Places and open days have addresses (`#/days/2026-12-22`), so Back and reload work.
- After a save, people stay where they were. Adding to last Tuesday leaves them on last Tuesday.
- Positions never change by themselves. Dock slots change only when a parent changes them in Settings.

## The meadow

**The meadow is the day, drawn as a landscape.** Its left edge is the start of the family's day and its right edge is 24 hours later. Time always runs left to right, and everything logged grows where it happened.

| Size | Where | Drawn at |
| --- | --- | --- |
| Full | Today | Full width, at least 200 px tall |
| Strip | Each day in Days | Full width, 72 px tall |
| Thread | Weeks, month chapter | Full width, 16 px tall, marks only |
| Print | Month page | Vector, 180 mm wide |

| Logged | Grows as | Notes |
| --- | --- | --- |
| Feed, every kind | A flower | Shape from the entry's ID, colour from whoever logged it. All the same size, whatever the amount |
| Diaper | A clover leaf at ground level | One shape for every kind |
| Sleep | A soft hollow in the ground, as long as the sleep | One that's still running has a soft right edge at "now" |
| Pump | A milkweed pod | |
| Foods tried | A berry | |
| Bath, tummy time, custom | A puddle, a ladybird, a pebble with the family's symbol | |
| Note | A small paper tag | |
| A first | A star in the sky above its hour | |
| Medicine, temperature | A plain grey stone | Never decorated or celebrated |

- **Unlogged time is ordinary meadow.** Grass, hills and Clover the rabbit are always there, seeded by the date and not by how much was logged.
- Marks closer than 12 px spread to three stem heights. At strip size, the later one stands behind.
- Helpers share one soft white flower. A family can choose one colour for everyone.
- The sun or moon sits at the current hour. The sky follows the theme, not the weather.
- Two lamps stand at the right of the hill and show what the real flowers are doing. Tapping them opens Room at Lights.
- For assistive technology, the meadow is one sentence and a button, "See today as a list".
- The day starts at 06:00 unless the family picks another hour. Days with a clock change are 23 or 25 hours wide.

## Setup and joining

### Part A: Clover's hotspot

This part belongs to the setup page, a separate small file with no storage, animation or framework, because a phone shows it in its sign-in window. It's built, in [firmware/setup-page](../../firmware/setup-page/): see [how it works](firmware.md#setup-hotspot). The build tool prints a card with two QR codes: *1. Join Clover's Wi-Fi* and *2. Open Clover*.

1. Scan code 1. The page opens by itself: "Hello. Let's put Clover on your Wi-Fi." If it doesn't, the card gives `192.168.71.1`.
2. Pick a network, strongest first, or "My network isn't here".
3. Type the password, visible by default. The phone's time and time zone go along with it.
4. "Joining…", then "Clover is home." with the address, the IP address and a QR code. "Go back to your Wi-Fi, then scan this code."

When it fails, say which, and keep the chosen network:

- "That password didn't work. Try it again."
- "Clover can't see Oak House any more. Move it closer, or pick another."
- "Clover joined, but your router gave it no address. Restart the router and try again."

### Part B: on the home network

One question on each screen, a Back button, and progress as words ("2 of 6").

| Step | Asks | Rules |
| --- | --- | --- |
| B1 | On iPhone in Safari only: "Put Clover on your Home Screen first", with pictures | First, because a Home Screen app doesn't share Safari's storage. "Not now" is equal in size. `[UNTESTED]` over HTTP |
| B2 | "Who's this phone?" Your name, and your flower's colour and shape | The real left flower takes the colour as you choose |
| B3 | "Who is Clover for?" A name, then *They're here* (birthday) or *Still waiting* (due date, optional) | A born baby also gets "Born early? Add the due date." |
| B4 | "Who else looks after Wren?" The other parent's name, or "Just me" | Both answers are equal. Never say "missing" or "not joined" |
| B5 | "How is Wren fed?" Breast, bottle, both, tube, or "We'll see" | Sets what the Feed tile does |
| B6 | Country, units, the doctor's number, the out-of-hours number | Country and units are guessed from the phone and shown to confirm. Phone numbers are never guessed and can be skipped |

Then "Should the flowers glow while you feed?", with a demonstration (off at first), and one screen of plain truths:

> Everything you write stays on Clover, in your home, and on the phones you let in.
> Clover is a notebook and a lamp. It doesn't watch Wren, and it can't tell you if Wren is safe or well.
> Clover doesn't detect carbon monoxide, smoke or gas. Keep your alarms.

Then [the envelope](#signature-moments), and Today.

- Each answer is saved as it's given. Closing the page and coming back resumes at the same question.
- Everything after B3 can be skipped. Clover asks later, in place, only where a feature needs the answer.

### Letting phones in

There are no accounts and no passwords to remember. The [API](api.md#joining) has the details.

| Who | How |
| --- | --- |
| **First phone** | Opens the link or scans the QR code that the hotspot page ends with, `http://clover.local/#join=<code>`, or types its code. The app sends the code with [`POST join`](api.md#post-join). |
| **Another parent** | Opens the address and taps "Ask to join". A parent's phone shows "Ash wants to join. Let them in?", and both screens show the same two-word phrase. |
| **Helper** | A parent makes a code with a name, what they may log, and *today*, *a week* or *until we remove them*. The code works for one phone, within a week. |
| **Every phone lost** | Hold the Boot button for 10 seconds and join the hotspot. It lets in one new parent and deletes nothing. That phone starts as person 1, so on a Clover with a family, ask "Who's this phone?" from the people it knows, then fix it with [`access/change`](api.md#post-access). |

- A Home Screen app asks to join in the same way, and Safari on that phone can approve it.
- Ask for `hello` straight after joining.
- Removing a phone takes effect at once. Its entries keep its name.
- Help says: "Clover uses your home Wi-Fi without encryption. Someone able to read your network's traffic could read this too."

## Today

From top to bottom, at 390 px wide:

1. **Header, 52 px.** Left: "Wren" and "11 weeks". Right: the two flower emblems, which open Us.
2. **The meadow,** in the space that's left.
3. **The sentence,** over the meadow's sky: "Fed 1 h 20 min ago."
4. **The room line** under it: "71 °F · fresh enough", or "71 °F" without a CO₂ reading. Opens Room.
5. **One card or none,** below the meadow, with its top edge visible.
6. **The dock,** pinned: the receipt, the Feed tile, then Diaper, Sleep and More, then the tabs.

Scrolling shows the card and "So far today", a plain list, newest first.

**The sentence.** The first match wins:

1. Something can't be trusted: "Clover doesn't know the time." / "Can't reach Clover. This is from 2:14."
2. A timer is running: "Wren is asleep. Since 1:05." / "Feeding, left side, 12 min."
3. The last feed: "Fed 1 h 20 min ago." Counted from its start. Entry shows both ends.
4. Nothing yet: "Good morning, Robin."

It never mentions a gap, an average or what comes next.

**The dock** (16 px margins, 12 px gaps):

| Row | Height | Holds |
| --- | --- | --- |
| Receipt | 56 px | The last entry made on this phone, its fixes, and Undo. Takes no space until there is one |
| Feed | 76 px, full width | Icon, what one tap does, time since. The right 88 px is *Other* |
| Diaper, Sleep, More | 76 px. Two equal tiles, and More at 76 px square | Icon, name, time since |
| Tabs | 52 px plus the safe area | |

That is 296 px plus the safe area. At 200 % text, the meadow gives up its height before any tile leaves the screen. "Mirror for left hand" swaps the sides of Other and More.

### The one card

One at a time, at most three in a day. "Done" shows the next. In this order:

1. Your turn, or while you were away
2. While you slept (first open of the morning)
3. A letter that has just opened
4. A heart or a note
5. A month chapter
6. First days (until day 14)
7. On this day
8. A surprise

Cards never cover the dock and never appear within 10 seconds of a save. At night only the first appears, as a single line.

### States

| State | What it looks like |
| --- | --- |
| **Still waiting** | The meadow at dawn with two buds. "Waiting for Wren." The dock holds *Write a letter*, *The room* and *They're here*. No countdown |
| **They're here** | Asks birthday, time, weight and length, all skippable |
| **Empty** | Each tile shows only its name. "Whenever you're ready." The first Feed tap asks how, and remembers |
| **Days 0 to 14** | A First days card: "Day 4", with marks for wet, dirty and feeds, by day of life. No targets. "What to expect on day 4" opens sourced text `[REVIEW]` and *Call our doctor* |
| **Day 14** | Said once: "Feeding's settled? You can stop counting whenever you like. Clover will keep the memories." |
| **Day 200** | The same layout. Foods or tummy time may have replaced dock slots, by the family's choice |
| **Back after a long time** | "Lovely to see you." Nothing about the gap. Tiles older than 24 hours show a date ("Tue 3:10 pm") and no elapsed time |

### Missing and old readings

Never show a zero, a dash or a blank in place of a reading.

| `quality` or age | Shows |
| --- | --- |
| `good` | "71 °F" |
| `reduced` | "About 71 °F", with the reason in Room |
| `warming` | "Air sensor is waking up" |
| Older than 2 minutes | "71 °F at 2:14", with no comment on comfort |
| Older than 30 minutes, or `missing` | "No room reading". Room says "Clover can't hear from its air sensor. Everything else works." |
| Part never fitted | Mentioned only in Settings, Clover itself |
| No light sensor | Night follows quiet hours alone |
| No flowers | The lamps leave the meadow and light settings hide. Every light moment also happens on screen |
| Time unknown | The phone gives Clover the time at once, with `POST clock`. Entries until then are marked |

Temperature, humidity and CO₂ come from one part and fail together, so they share one message.

### Large screens

- **744 px and up:** Today on the left (at most 460 px, with its dock), Days or Book on the right, tabs down the left edge.
- **1100 px and up:** the open entry or Room is a third column instead of a sheet.
- **Phones in landscape:** the sentence and meadow on the left, the dock on the right.

## Night

Night home is a different screen, not a dark copy of the day.

**It starts** when it's quiet hours **and** the room is dark. Without a fresh light reading, quiet hours are enough. The app works this out from the quiet hours in `settings` and from `night` and `lux` in `now`; `night.on` alone is also true for a daytime nap in a dark room. A choice made by hand holds on this phone until quiet hours end. The screen never changes while a finger is down or a sheet is open.

**On pure black:**

- Two 44 px controls at the top: *Brighter* (switches Ember and Candle) and *Day view* (the usual app in dusk colours, until idle for 5 minutes).
- One sentence at 28 px: "Fed 2 h 10 min ago." Under it at 20 px: "Left, 14 min. 1:05 am." If the other parent logged something since this phone was last open, one more line: "Ash changed Wren at 12:40."
- The dock with 96 px tiles: Feed, then Diaper, Sleep, More. The receipt sits above it. No tabs.
- During a breast feed, once a night, at the foot: "Feeling sleepy? Bed is safer than the sofa or armchair." `[REVIEW]`

At most 4 log actions, 2 small controls and 25 words outside the dock. No meadow, motion or sound. After a save the receipt confirms and nothing else changes. The phone's own sleep turns the screen off.

## Logging

### Rules

1. **A tap on a dock tile saves at once.** Only medicine and temperature open a form first.
2. **The receipt fixes it.** It shows what was saved, up to three quick fixes, the time, and Undo.
3. **What was assumed is stored as assumed.** A carried-over amount, a suggested side and an unnoted diaper kind go in `assumed`. Tapping the value confirms it. The visit sheet counts them.
4. **Unknown is its own value,** never a zero. Leave the field out.
5. **Undo stays until the next entry.** "Removed. Put back" then takes its place. There is no countdown. Afterwards, Remove lives in Entry, and "Recently removed" lists entries for 30 days.
6. **Saved means stored.** The receipt reads "On this phone" until Clover answers, then "Saved". "Not saved" gives the reason and *Try again*.
7. **Two taps on one tile within 1.5 seconds** make one entry.
8. **No confirmation questions,** except for restore, start over, and removing a person.

Removing hides an entry. Clover [erases its text 30 days later](api.md#removed-text), and the phone then drops its own copy. Don't say it's deleted before that. Backups already downloaded keep the text, so say that too.

### The receipt

`[icon] Bottle, 4 oz · 3:12 am   [−] [+]  [Time]  [Undo]`

- 56 px tall, every target at least 44 px, no sideways scrolling. Large text wraps to two rows.
- After a diaper: *Wet*, *Dirty*, *Both*. After a breast feed starts: *Other side*, *Started earlier*. After a sleep ends: its length, and *Still asleep*.
- Tapping its text opens Entry.
- It never slides over content and never leaves by itself.

### The Feed tile

The tile says exactly what one tap will do.

| How this baby is fed now | Tile reads | One tap |
| --- | --- | --- |
| Breast | **Start left** · right was last, 2 h 10 min ago | Starts that side's timer |
| Bottle | **Bottle, 4 oz** · 2 h 10 min ago | Saves a bottle with the last amount, marked as assumed |
| Tube | **Tube, 60 ml** · 2 h 10 min ago | The same |
| Both | The kind used last | *Other* offers the rest |
| No amount known yet | **Bottle** · 2 h 10 min ago | Saves without an amount, and the receipt offers a number pad |
| A timer is running | **Stop** · Left, 12 min | Stops it |

*Other* offers Left, Right, Bottle, Solids, Tube, and "Already finished". The next side is the one that didn't end the last feed, if that feed was within 12 hours. Otherwise the tile reads "Start a feed" and opens the panel.

### Tap counts

Requirements, counted from an open Today, one-handed.

| Entry | From the dock | From More | With details |
| --- | --- | --- | --- |
| Breast feed | 1 to start, 1 to stop | | 2 for the other side |
| Bottle, last amount | 1 | | 2 for one step up or down |
| Bottle, any amount | 2, digits, Done | | |
| Diaper | 1 | | 2 with wet, dirty or both |
| Sleep | 1 to start, 1 to stop | | |
| Sleep that already happened | | 2, two times | |
| Pump | 1 to start, 1 to stop | 2 and 1 | Digits for each side |
| Solids | | 3 for a recent food | The name of a new one |
| Bath, tummy time, custom | 1 | 2 | |
| Note | 1, typing | 2, typing | |
| Medicine | | 4 for one given before: More, Medicine, the chip, Save | Never fewer |
| Temperature | | 2, digits, Save | |
| Any of these, 10 or 30 min or 1 h ago | +2 | +2 | |

### Kinds

The fields and limits are in the [API](api.md#kinds). What the app adds:

| Kind | In the app |
| --- | --- |
| **Breast** | Switching sides stays in the same feed (`switch`). An optional latch note |
| **Bottle, tube** | Units are for display only: always send ml. Contents carry over. A tube feed looks equal to every other feed |
| **Solids** | Foods as a list, and how it went. The app works out a first time. The reaction field always shows "Trouble breathing, a swollen face or tongue, or suddenly floppy: call 911" (999 in the UK) and the doctor's button, whatever is typed. Never "safe" `[REVIEW]` |
| **Pump** | Left and right amounts, and whether it was kept |
| **Diaper** | Wet, dirty, both or unknown, and optional colour, size and rash. The colour picker always shows a "worth a call" card for white, grey, red, and black after the first days `[REVIEW]` |
| **Sleep** | The place, in the family's own words |
| **Note** | Can be starred as a question for the doctor, or pinned for the other parent. Up to 240 characters, as on every kind |
| **Custom** | A name and symbol the family makes, instant or timed, with an optional number and unit. Up to 6 |

An entry can name both of two twins, but the app for v2.0 shows one child.

**Diaper card,** one line in Entry for every diaper and in First days, never set off by what was logged `[REVIEW]`:

- UK: no pee for 12 hours means 999 or A&E.
- US: more than 8 hours without urine, with dark urine, a dry mouth and no tears, means call.

### Medicine

It always opens on what has been given: every dose of anything in the past 24 hours (`GET doses`), large, with the name, amount, clock time, time since and who.

- *Given before* chips fill the form, then the parent taps Save. The amount is text the parent wrote and is never worked out.
- **The same name within 6 hours, or another phone's dose in the last 15 minutes:** "Ash logged this at 2:10. Is this the same dose?" with *Same dose* and *Another dose*. That is a question about the log, never advice on timing.
- **Clover out of reach,** above Save: "This may not show what others logged since 1:15." Save it with `unsent`.
- **Uncertain clock:** "Time not certain", no time since, and the parent is asked to type the time.
- **At the foot:** "Too much, or the wrong one?" with Poison Help 1-800-222-1222 (US) or 111 (UK) `[REVIEW]`.
- The words "next dose", "safe", "due" and "too soon" never appear.

### Temperature

An age card sits above Save, every time. It depends on the baby's age and **never on the number typed.** It's large, never collapsed and never behind a link, until both actual and corrected age pass 3 months. The number itself is never coloured or labelled.

US card, under 3 months `[REVIEW]`:

> 38 °C (100.4 °F) or higher, or under 36 °C (96.8 °F), needs medical help right away, day or night. If it's low, check twice more within 10 minutes. Under the arm, 37.2 °C (99 °F) counts.
> Don't give fever medicine before Wren has been seen.
> A normal reading doesn't rule out illness. If Wren seems unwell, call.
> **[Call our doctor]**

The UK card is written separately, with its own numbers and a line about the MenB vaccine. Any other country shows "We don't have a card for your country. Call your doctor for any temperature that worries you."

All health cards sit in one data file with their source, country and the date they were checked. A card older than 12 months shows "Checked on" and its date.

### Time

- Chips first: *Now*, *10 min*, *30 min*, *1 h*, *Type it*.
- Typing uses the number keyboard: "215" becomes 2:15, am or pm, whichever is nearest in the past, with a button to flip it. The result reads in full: "2:15 am, 50 minutes ago".
- Never a spinning dial. A future time is refused where it's typed: "That's still to come."
- Older entries get a date row, starting from the day on screen.
- For something with two ends, change either end or type the length.

### Entry

Every field on one sheet, saved as each one changes, with no Save button. Medicine and temperature keep one. At the foot: who logged it, when, its changes, *Make another like this*, and *Remove*.

### Two parents at once

- A change shows on the other open phone within 2 seconds. Nothing pops over what the person is doing.
- The receipt belongs to this phone. The other parent's entries appear in the tiles, meadow and list only.
- **The same kind within 5 minutes from two phones:** keep both, and ask the second person once, in the receipt: "Ash logged a diaper at 3:42. Same one?" *Same* keeps the first and merges the details. *Both*, or no answer, keeps both.
- **`conflict`:** "Ash changed this just now" shows both versions, with *Keep Ash's* and *Use mine*.
- Any parent can edit any entry. It then shows "Changed by Ash, 3:50".

## Timers and handover

**A timer is an entry with a start and no end,** stored on Clover. Phones only draw it, so closing the app, a flat battery or a restart loses nothing.

- Either parent can start, stop, switch or fix it, from any phone.
- One feed and one sleep can run at once for each child, and one pump. Starting a feed during a sleep asks nothing; the receipt offers "End the sleep too".
- **While running:** *Started earlier* (5, 10, 15 min, type it), *Other side*, *Stop*, *Stopped earlier*.
- **Stopped by accident:** the receipt offers *Keep going*, which reopens the same entry.
- **Forgotten:** after 2 hours for a feed or pump and 14 hours for a sleep, on the next open: "Still feeding? Started 2 h ago." with *Yes*, *Ended about…* and *Remove*. Clover never ends a timer by itself.
- Elapsed time shows minutes, not seconds, worked out from the start.

**"Your turn"** in Us passes the watch. There's no rota, no total, and nothing to accept.

1. Robin taps *Your turn* and can add one line: "Bottle's in the fridge door."
2. If Ash's app is open, a card appears. If not, it waits. The sheet says so: "Ash will see this when they open Clover."
3. The card reads, in order: last feed and side, last diaper, asleep or awake and since when, medicines in the past 24 hours, milk ready, pinned notes, Robin's line. It ends with *Got it*.
4. Ash's flower brightens on the wall for 4 seconds, and Robin's screen says "Ash has got it."

**While you were away** is the same card without a tap: on the first open after 3 hours, when someone else has logged. At most 6 entries, then "and 4 more".

## Days

- **The list,** newest first. Each day is a heading, its strip, one line of totals ("7 feeds · 6 diapers · longest sleep 3 h 20 min") and its entries, collapsed except for today and yesterday.
- **An open day** adds a room lane under the strip: temperature and CO₂ as two thin lines on the same hours. The caption is always "What was logged, and how the room was." Nothing links the two.
- **Weeks:** 14 threads, one for each day. Tap one to open it. No average line and no best day.
- **Filter chips** for the kinds in use. **Search** covers notes, names, foods, medicines and firsts.
- **Add** (bottom right) adds to the day on screen.
- Empty days in a run collapse to "Nothing written, 3 to 9 March".

**The visit sheet** opens from the top of Days. It's one screen and one printed page (A4 or US Letter).

1. **Questions,** with up to five starred on top. Anyone who can write notes can add one from More, Note, "Ask the doctor".
2. **Since a date** the parent chooses (the last visit, or 7 days). Daily averages over the last 3 and 7 days for feeds, bottle amount, wet and dirty, plus longest sleep. Always with the count: "over 6 logged days".
3. Medicines and temperatures as written. Weights and lengths.
4. Footnotes: "3 bottle amounts were carried over from the bottle before", "4 diapers have no kind noted".
5. **After the visit:** measurements, "What they said", and the next date. "What they said" is kept word for word.

There is no list of recommended visits, and never "overdue".

## The helper's page

One page, 20 px body text, day or dusk theme, no tabs. It works from `now`, `doses`, `shift` and `live`.

1. "Hello, Jo." Then last feed, last diaper, and asleep or awake, as three facts.
2. The same dock, with only what the family allows.
3. **How we do things:** the family's own text, starting with a "How we do sleep" card: "On the back, on their own firm flat surface, with nothing else in it." `[REVIEW]`
4. **Numbers:** the parents, the doctor and out of hours, as call buttons.

A helper can undo and edit their own entries for 24 hours. They can't see the Book, letters, notes between parents, past days, growth, people or settings. Medicine shows the last doses first, exactly as for parents.

## Room and lights

### Room

1. **One sentence.**

   | State | Sentence |
   | --- | --- |
   | Fine | "Fresh enough. 71 °F at the wall." |
   | `stuffy` | "Getting stuffy. A window or an open door would freshen it, if the air outside is good." |
   | No reading | "Clover can't hear from its air sensor. Everything else works." |

2. **Now:** temperature, humidity and CO₂ as three figures, with the time if they're older than 2 minutes.
3. **The last day:** one graph at a time, 160 px tall, chosen by those three figures. Drag to read any minute. The family's band is a quiet tint. Missing data is a gap, never a line drawn across. Week and year sit behind "Longer".
4. **Lights.**
5. Always at the foot: "Clover doesn't detect carbon monoxide, smoke or gas. Keep your alarms."

- Clover works out `stuffy`: CO₂ above 1,200 ppm for 10 minutes, until below 1,000. Those are comfort levels, not health limits. It changes nothing on night home.
- No red, score, exclamation mark or notification.
- Temperature is compared only with the band the family chose. Suggested starts: UK 16–20 °C, US 68–72 °F `[REVIEW]`. Outside it: "Warmer than you like it." and "To check Wren, feel their chest or the back of their neck." `[REVIEW]`
- Humidity has a suggested band of 30–50 %.
- VOC and NOx show change only: "Something in the air changed at 4:10. Paint, cleaning or cooking can do that." Never "fresh", and never a health word.

### Light controls

- Two flowers drawn large. Drag up and down on one for brightness, or tap to switch it. A slider beneath does the same for keyboards and screen readers. *Both together* is the default. A build with one plate shows one flower.
- Scenes: *Off*, *Night light* (`night`), *Steady* and *Breathing*. Colour is a warm range from candle to amber, plus each parent's flower colour. No colour wheel.
- *Off in* 15, 30 or 60 minutes.
- When `limitedBy` is `night`, say "Night keeps them low." and show the level the flower really comes to (`showing`).
- The screen changes at once, then settles on what Clover reports. If they differ, Clover is right.

**What the flowers do by themselves:**

| When | The flowers | Who does it |
| --- | --- | --- |
| Quiet hours, with `nightLight` on | Warm white at the family's level | Clover |
| A feed is running, with `feedingGlow` on | The flower for the side in use glows dimly. A bottle uses both | Clover |
| A heart, or Your turn | The receiver's flower brightens for 4 s. Never at night | The sender's phone, with `lights/cue` |
| Choosing a flower in setup | The left flower takes the colour | The phone |
| First light | Both rise to 10 % and settle over 3 s, once a day | The phone |

The first two settings start off. The flowers never flash, never react to the air, and never signal a problem with the baby. The colours for Clover's own [status](firmware.md#service-button-and-status) are separate.

## Insights

An insight is a fact from this family's own log, with how much it rests on.

| Insight | Where | Rule |
| --- | --- | --- |
| Usual gap between feeds | Entry list, Days | Median of the last 24 h, from start to start. Needs 3 gaps. Joins top-ups within 45 min and ignores gaps over 8 h. "Lately, about every 2 h 40 min" |
| Today beside usual | Open day | Compared at the same hour with the last 7 logged days, as a range: "5 feeds by now. Usually 4 to 6." Hidden under 5 logged days, or when the range is wider than its middle |
| Longest sleep | Days | "Longest logged sleep, 3 h 20 min" |
| 3- and 7-day averages | Visit sheet only | With the number of logged days |
| What's new | Month chapter | Counts and first foods, no rise or fall |

- Always say *logged*. A gap is "nothing written", never "missed".
- Insights live where someone went looking. They never pop up, never follow a save and never appear at night.
- No arrows, percentages of change, ranks, best days, or colours for good and bad.

**Never worked out, shown or implied:**

1. Medicine doses, the next dose, or whether a dose is safe
2. Whether a temperature is a fever, or whether to worry less
3. Whether the baby is getting enough milk
4. Alerts about too few or too many of anything
5. Predicted naps, wake windows, bedtimes or feeds
6. Late or missed milestones
7. Mood, depression or coping scores for a parent
8. Safer sleep, or anything about breathing or SIDS
9. The baby's own temperature or comfort from the room
10. Health claims from CO₂, VOC or NOx
11. A cause from diaper colour
12. Cause and effect between the room and sleep
13. Comparison with other babies, or between twins
14. Which parent did more

**For you,** in Us, lists helplines by country and is never prompted by what was logged. Every number must be checked before each release.

- US: 988, Postpartum Support International 1-800-944-4773, National Maternal Mental Health Hotline 1-833-852-6262
- UK: Samaritans 116 123

**"This is hard right now,"** in More, opens a plain page with no logging `[REVIEW]`: "Put Wren down on their back in the crib. Close the door. Take 10 or 15 minutes. Crying won't hurt them, and a break can help you both." Then call buttons: the other parent, the doctor, a helpline. Nothing is recorded.

## Growth

- Weight, length and head, entered with a number pad in the family's units. Pounds and ounces are two fields.
- One plain graph for each: the family's own points joined by a line. No curves, bands, averages, arrows or projections. **No WHO percentiles:** their licence is uncertain for a free project, and the data can't be released under MIT.
- Home and visit weights have different marks and separate lines, because scales differ.
- "Percentile your doctor gave you" is optional text beside the point.
- Under 14 days, the graph waits for 3 weights, and the list says "Babies often lose weight at first. Your midwife or doctor will tell you how it's going." `[REVIEW]`
- Clover never asks for a weight.

## The Book

It reads like a book: chapters newest first, wide margins, the display face, and no controls until you touch a page. **The cover** has Wren's name, a wreath grown from both parents' flowers, and the dedication the parents wrote.

**One chapter a month,** starting on the day of the month Wren was born:

1. The month's meadow: 28 to 31 threads woven into one drawing
2. One line the family writes, or a blank ruled line
3. Firsts, newest first
4. Letters opened that month
5. Up to 6 photos on this phone
6. "In March: 41 baths and puddles, two new foods, one good hat." Counts of joyful things only, never feeds, sleep or diapers

| Keepsake | What it is |
| --- | --- |
| **Firsts** | A title (chips or your own words), a date, a time if known, a note, one photo. Never a checklist |
| **Letters** | To Wren or to each other, up to 2,000 characters. Opens on a date, at an age, or at the next night feed. Says "It isn't locked. It's only waiting." |
| **Hearts** | One tap in Us, with an optional 80 characters. The other parent's flower warms. Old ones are never dropped |
| **Pressed flower** | Any day, kept in the Book with one line |
| **On this day** | One card, at most once a day, from firsts, pressed flowers and letters. Never from care entries |
| **Age medals** | One on each month birthday, then yearly, drawn as pressed-flower seals |
| **Surprises** | "That was the hundredth page. Clover brought a very small cake." At most one a week, with no progress shown. Never for night waking, nursing, volume or keeping a run |
| **Scenes** | Storybook pictures of Clover, on a card. Day only. Tap to end |
| **Firefly** | A spark crosses the meadow and lands off its left edge. 3 s later the real left flower answers. A 14 % chance, once a day, never in quiet hours |
| **Printed book** | Cover, birth page, chapters, growth, photos, blank lines, a page for signatures. A4 and US Letter, printed from the phone |

**Photos stay on the phone that added them,** resized to 1,600 px with the location removed. The page says so where a photo is added. The other parent's phone shows "A photo on Robin's phone". "Send photos to Ash" makes a file to share by hand.

## Settings

| Row | Holds |
| --- | --- |
| **Family** | Names, birthdays, due date, country, units, day start, phone numbers, how we do things. Last: Pause Clover |
| **People and phones** | Who is in, helper codes, remove |
| **What we track** | A switch for each kind, and the dock slots. Turning one off hides its totals and keeps its entries |
| **Look** | Day, dusk, night, flower colours, scenes, hand, text |
| **Lights and quiet hours** | Night light, feeding glow, brightness, hours |
| **Clover itself** | "Everything is working", or the one most useful fix: "Clover's charger is weak. Try another one." Numbers sit behind "Details" |
| **Your data** | Last copied to this phone, download everything, restore, start over |

Everything a family sets is shared, except hand, text size, night colour and scenes on or off. Those belong to the phone.

**Pause Clover:** "Stop the celebrations, ages and memories for now. Everything is kept." One tap, no question. It hides ages, On this day, chapters, scenes, letter arrivals and surprises on every phone. Logging still works.

Ages read "10 weeks (6 weeks corrected)" until 2 years, when there's a due date.

## Signature moments

Any tap ends one. None delays logging, and none is the only way to learn something. If some must be cut, keep 4, 6 and 1.

Springs, as CSS `linear()` curves: **press** 211 ms, **settle** 366 ms, **gentle** 654 ms, **bloom** 1,037 ms (day only, 12.6 % overshoot). Only `transform` and `opacity` move. "Reduced" is the version for `prefers-reduced-motion`: always a fade of 200 ms or less.

1. **The hello.** *Setup, choosing your flower.* Each colour tapped tints the flower on screen (settle), and 300 ms later the real left flower fades to it at 15 %. On *That's me*, both rise to 25 % and rest over 2 s. Reduced: the screen's flower changes without moving.
2. **The envelope.** *Once on each parent's phone, after setup. Never for a helper.* A cream envelope fills 80 % of the width, sealed with a pressed clover. A tap lifts the flap (gentle), and the dedication rises 120 px and settles. It stays until *Come in*, which grows the paper into Today's sky (654 ms). Reduced: envelope, letter and Today fade into each other.
3. **They're here.** *Once for each child.* The two buds open together (bloom, 120 ms apart), the sun rises 40 px over 2.4 s, and "Hello, Wren." appears with the date and time. The real flowers rise to 25 % over 3 s, unless it's quiet hours. Reduced: buds fade to flowers.
4. **A feed becomes a flower.** *Every feed.* On saving, a bud appears at its hour in the logger's colour, scaling from 0.6 to 1 (settle), within 100 ms of the tap. Nothing else happens at a save. Night buds open the next morning. A daytime bud opens the next time Today is seen, at least 10 minutes later (bloom). Undo folds it back in 211 ms. Reduced: bud and flower swap by fade.
5. **The room breathes.** *Room, behind the sentence.* Forty soft seeds drift in one 12 s loop. They sit apart when the air is fresh and gather as CO₂ rises from 600 to 1,600 ppm. They change over 4 s, only on a new reading, and stop when the page is hidden. Never at night. Reduced: still seeds, spaced by the same rule.
6. **While you slept.** *First open after quiet hours, if anyone logged in them.* A card draws the night as one line from moonrise to sunrise in 1.6 s. Each feed is a flower along it, each diaper a leaf, in the colour of whoever was there. One sentence: "Two feeds and a change. The room stayed comfortable." The second part needs readings for 90 % of the night. If only one parent was up: "Ash had this one.", said only to the other parent, at most once a week. Then *Send a heart* and *Done*. Reduced: the finished drawing, faded in.
7. **The Hush and First light.** *The day's two edges.* The Hush: when night begins with the app open and idle for 10 s, the sky sinks, flowers close, and the meadow fades to black over 4 s. Once an evening, and a touch finishes it. An app opened at night opens already dark. First light: on the first open after quiet hours, the night's buds bloom from left to right over 1.2 s, once a day on each phone. Reduced: one 200 ms fade each.
8. **The month's page.** *The day a chapter closes.* The threads slide in 40 ms apart and weave into one meadow (1.6 s in all). Then a blank line: "One line to remember March by?" *Not now* is equal in size, and it's never asked again. Reduced: the finished page.

## Look

**A pressed-flower book on a nursery shelf:** calm paper, real botanical shapes, one expressive serif, and a rabbit with a dry sense of humour.

### Type

**Literata** (400 to 700, subset with accents, 39.4 KB, with its OFL licence) for the sentence, headings, Book and letters. `system-ui` for everything else. Use `font-display: swap` with a metric-matched Georgia fallback.

| Role | Size / line | Weight |
| --- | --- | --- |
| Sentence | 28 / 34 | Literata 500 |
| Place title | 24 / 30 | Literata 600 |
| Tile name | 18 / 22 | System 600 |
| Body, controls | 17 / 24 | System 400 |
| Time since, labels | 15 / 20 | System 500 |
| Smallest allowed | 13 / 18 | System 500, never for facts |

Sizes are in rem, from the phone's own text setting. Times and amounts use `font-variant-numeric: tabular-nums`.

### Colour

Numbers in brackets are contrast ratios. Body text is at least 4.5:1, and control edges at least 3:1.

| Token | Day | Dusk | Ember night | Candle night |
| --- | --- | --- | --- | --- |
| `page` | `#EEF5F1` | `#1B2333` | `#000000` | `#000000` |
| `surface` | `#FFFFFF` | `#263145` | `#1C0E07` | `#2A170C` |
| `ink` | `#16301F` (12.8) | `#F4EBDD` (13.3) | `#D9772F` (6.6) | `#FFB066` (11.7) |
| `ink-2` | `#4A6152` (6.1) | `#B7BFCB` (8.5) | `#B85C1E` (4.6, on `page` only) | `#D98A4A` (7.7) |
| `action` | `#1F6B3F` | `#EDBE7B` | `#D9772F` | `#FFB066` |
| `on-action` | `#FFFFFF` (6.5) | `#1B2333` (9.2) | `#000000` (6.6) | `#000000` (11.7) |
| `edge` | `#6F8673` (3.6) | `#8490A6` (4.1) | `#9C4F1B` (3.6) | `#D98A4A` |
| `problem` | `#9A2B1E` (6.9) | `#FFB4A6` (7.7) | as `ink`, with an icon | as `ink`, with an icon |

On Ember tiles, all text uses `ink`. `problem` is only for Clover's own faults and entries not saved, never for the baby, the room or a parent.

**Tiles** (background / text). Each kind also has its own icon outline, so colour is never alone.

| Kind | Day | Dusk | Ember icon |
| --- | --- | --- | --- |
| Feed | `#FBE0AE` / `#4A2C00` (9.9) | `#4A3418` / `#FFD79A` (8.6) | `#D9772F` |
| Diaper | `#CBE7DA` / `#0E3B2E` (9.5) | `#1E4038` / `#B5E5D1` (8.2) | `#A98A2C` |
| Sleep | `#D3DCF5` / `#1E2C5E` (9.7) | `#2E3A66` / `#CBD6FF` (7.6) | `#C46A3A` |
| More | `#EADBED` / `#45204C` (10.1) | `#45304A` / `#EDD0F0` (8.4) | `#E0644A` |

**Flower colours** (day / dusk), each at least 4:1 on its meadow. Two parents can't pick the same shape and colour. Each needs a matching LED colour, tuned by eye on the real flowers.

| Marigold | Peony | Iris | Cornflower | Buttercup | Sage |
| --- | --- | --- | --- | --- | --- |
| `#C2410C` / `#FF9E6B` | `#B4236B` / `#FF8FBF` | `#6D4BC2` / `#B9A2FF` | `#1D6FA5` / `#7CC4F2` | `#A16207` / `#F2C84B` | `#0F766E` / `#5FD1BF` |

**Which theme when:** day in the daytime; dusk from 2 hours before quiet hours, or when the phone is set to dark; night as [above](#night).

- A deep red night option uses `color(display-p3 1 0 0)`, with `#FF0000` as the fallback (4.7:1 on tiles).
- A protan-safe Ember option uses `#C96A28` for `ink-2`.
- **The theme is set before the first paint,** so there's never a white flash.
- Night home's average luminance stays at or under 0.012.

### Shape and space

- Steps of 4, 8, 12, 16, 24, 32 and 48 px. Page margin 16 px.
- Corners: tiles 22 px, sheets 28 px, chips fully round.
- No drop shadows. Depth comes from surface colour, and night uses 1.5 px outlines.
- Targets are at least 56 px in logging, 96 px on night home and 44 px elsewhere, 12 px apart. The quick fixes in the receipt are 44 px.
- The whole dock is visible at 390×664 with 200 % text. The narrowest width supported is 320 px.
- One icon set, 24 px grid, 2 px line, round ends. Each icon has a word beside it.

### Illustration

- Flat shapes with one soft inner tone and a paper grain, at most 5 colours in a scene. SVG only.
- **Flowers follow a grammar:** 6 petal shapes, 4 to 9 petals, a bend of up to 12°, 4 centres and 3 leaf forms, reused through `<symbol>` and seeded by the entry's ID. Both phones draw the same flower.
- **Clover the rabbit** is cream, with closed or half-closed eyes, always busy with a small absurd job. Clover never cries, points, waits for you or looks disappointed.

### Motion

- Feedback starts within 100 ms, and logging motion ends within 250 ms, apart from the bud settling in.
- Sheets rise with settle and follow the finger. Places change with a 200 ms cross-fade.
- Nothing loops except the breathing room, and the lamps while they really breathe. Nothing moves by itself at night.
- View Transitions only for opening a day and the envelope, with `:root { view-transition-name: none }` and `::view-transition { pointer-events: none }`. Never name a log tile or anything around one.
- No sound. Android phones may give a 10 ms buzz on a save by day.

## Words

Clover is warm, wry and brief: a kind friend who has washed up without mentioning it.

1. State the fact first. One sentence is usually enough.
2. Praise the person, never the number.
3. Never *should*, *only*, *still hasn't*, *missed*, *overdue*, *too much*, *too little*, *at risk*, *great job* or *don't forget*. The one exception is the poison line under medicine.
4. Buttons say what they do: *Start left*, *Keep both*, *Put back*. Never "OK", "Submit" or "Are you sure?"
5. Say what happened, then what to do. No error codes and no blame.
6. No jokes on medicine, temperature, visits, help or errors, or at night.
7. The baby is named, or "they". No "mommy", "daddy" or "caregiver".
8. No exclamation marks, except in what the family writes.
9. Jokes come from a shuffled deck, with no repeat until half of it has been used.

| Moment | Say | Never |
| --- | --- | --- |
| Saved | "Saved" | "Awesome! 6 today!" |
| Offline | "On this phone. It'll go to Clover when it's back." | "Connection lost!" |
| Long gap | "Lovely to see you." | "You haven't logged in 12 days" |
| Nothing logged | "Whenever you're ready." | "No data" |
| Fewer feeds | (nothing) | "Fewer than usual" |
| Not saved | "Not saved. Clover's storage is full." | "Error 507" |
| Stuffy | "Getting stuffy. A window or an open door would freshen it, if the air outside is good." | "Poor air quality!" |
| Unlogged sleep | "Nothing written" | "Missed nap" |

**Lines to use:** "The bin gets the diaper. You get the glory." / "That parcel came with no return address." / "The journal can remember the minutes. You get to remember that little face." / "Some days belong entirely to the people who lived them." / "You've held them through another feed. Let your shoulders drop a little."

**After a medicine, a temperature or blood in a diaper,** nothing cheerful appears anywhere for 12 hours.

All text sits in one file, ready for translation. v2.0 is in English.

## Accessibility

WCAG 2.2 AA is the least the app must reach.

- The whole app works by keyboard and by screen reader, in source order: sentence, tiles, card, tabs.
- Tiles are buttons with full names: "Start feeding on the left. Last fed 2 hours 10 minutes ago."
- A save is announced once, politely: "Diaper saved, 3:42 am." Timers aren't read out as they tick.
- Every graph and meadow has a list or table behind one button.
- Every drag has a button or slider that does the same.
- It works at 200 % text and at 320 px wide with no sideways scrolling. Zoom is never blocked.
- It honours reduced motion, higher contrast, reduced transparency and forced colours.
- Focus is always visible (3 px, 3:1) and never hidden by the dock.
- There are no time limits.

## Sync and offline

Clover is the record, and each phone holds a copy.

**On the phone:** IndexedDB holds the entries, the queue and the photos (as an `ArrayBuffer` and a type). `localStorage` holds only this phone's small choices. Safari may delete both after 7 days without use. A phone that lost its token asks to join again.

**Opening:**

1. Draw from the copy, then from `now` and today's `entries`. Load 14 days from IndexedDB at start, not everything.
2. Send the queue.
3. Ask for `changes?since=<next>` until `more` is false, 200 at a time. The first time, this fills in the rest in the background.
4. Open `live?tab=<id>`. Each event is only a hint to fetch.

**Rules:**

- Keep `storeId` and `next`. Go on only from `next`, never from the `seq` in a reply to `POST changes`.
- The queue sends on load, on return, on a live event, and every 5 s while it isn't empty. Oldest first. It never waits for a tap.
- **Everything queues:** edits, removals, hearts, firsts, letters and growth too.
- IDs are 16 lowercase hex digits from `crypto.getRandomValues`.
- Always send `base`. Combine a waiting `create` and `stop`, and waiting edits to one entry. Send `sides` whenever `at` changes.
- Act on each [result](api.md#saving). Set aside a `refused` or `unknown` change with a plain reason; the rest carry on.
- After 409 `full`, 500 or 507, keep every change and send the same batch again.
- Close the stream when the page is hidden, and fetch on return. `EventSource` stops for good after an answer other than 200, so reopen it after 2 s. If all four streams are taken, ask for `now` every 5 s.
- If a script file is missing because Clover was updated, reload once.

**What people see:**

| Situation | What happens |
| --- | --- |
| App open, Clover out of reach | Logging works as usual. The receipt says "On this phone". The sentence is "Can't reach Clover. This is from 2:14." Elapsed times go on, marked "as far as this phone knows" |
| Several entries waiting | Said in one place, the receipt: "3 on this phone. They'll go to Clover when it's back." |
| Clover comes back | The receipt changes to "Saved" quietly |
| Clover restarting | "Clover is waking up." |
| **Catch up** | On the first open after 3 h or more away: "Been out? Add the day in one go." Pick a kind and a time, then "Add another". Three taps an entry, and the sheet stays open |
| App closed, away from home | It can't open, and the guide says so |

**Plain HTTP is the complete product.** It allows no service worker, so a closed app can't open away from Clover. Don't use `crypto.subtle`, `crypto.randomUUID`, wake lock, share, the async clipboard, Web Locks or push. Copy with `document.execCommand('copy')`, and let people select the text if that fails.

**One address.** `clover.local` and Clover's IP both work, but storage and the cookie belong to one address. The app shows `http://clover.local` everywhere, with the IP beside it as a fallback, and says that using the other address means joining again.

## Copies, restore and start over

- **A copy on each parent's phone,** refreshed on opening when it's more than a day old. "Your data" shows its age.
- **Download everything** pages through `changes?versions=all` and makes one readable JSON Lines file: a header (`clover-backup`, format 1, `storeId`, date), one version on each line, then a last line with the count and a CRC-32. Keep `raw` as it is. Photos are a second file. The Wi-Fi password, tokens and keys are never in it.
- **Restore** checks the file, lists what it will add, and only then does anything. It never overwrites. The firmware's side is being built, and the [API page](api.md) will describe it. Batches are split by bytes as well as by count.
- **A different `storeId`** means another or an erased Clover. The phone keeps its copy and queue until the person has been told and offered a download. [The API page](api.md#start-over) has the two cases.
- **Start over** takes two steps, and offers a download first.
- **At 80 % full,** the app says so. Nothing a family logged is ever dropped to make space.

## Building the app

| Part | Choice |
| --- | --- |
| Language | TypeScript, strict |
| Interface | Preact and `@preact/signals` |
| Bundler | esbuild: ES modules, splitting, minified, for Safari 16.4 and Chrome 111 |
| Styles | Plain CSS with layers and custom properties |

No router, chart, date or CSS library. Node 22 or newer is needed only to build the app. Source goes in `app/`: `src/core` (API, sync, queue, time, units), `src/ui`, `src/styles`, `src/screens`, `assets` and `setup`.

`tools/v2.py` compresses the built folder and puts it inside the firmware, so the app and the API always match. While developing:

```
python3 tools/v2.py sim --web 8080 --app-dir app/dist          this computer
python3 tools/v2.py sim --web 8080 --lan --app-dir app/dist    phones on your network too
```

**Security policy:** pages carry `default-src 'self'`, which today blocks inline scripts, inline styles, `data:` images and `blob:` images. The app needs two exceptions, [already decided](plan.md#decisions): `blob:` images, for photos, and its own inline first-paint style and theme script, each by its hash. Setting `element.style` from a script is allowed.

**Size,** compressed:

| HTML | CSS | JavaScript for Today, night and logging | Other JavaScript | Font | Icons and flowers | Scenes | First load | Everything |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 14 KB | 20 KB | 70 KB | 55 KB | 40 KB | 12 KB | 60 KB, 8 KB each | **160 KB** | **300 KB** |

- CI fails above 250 KB for the first load, or 400 KB in all.
- The whole firmware, app included, must stay under 2,831,155 bytes: 90 % of its slot. `tools/v2.py` checks it.
- At most 6 requests before Today can be used.
- On home Wi-Fi with a warm cache, the first tile works within 1 s of opening, on a four-year-old mid-range phone.

## Order of work

**Must.** v2.0 isn't released without these.

1. Phone-only setup, joining, and helper codes
2. Today with the meadow, the sentence, the dock and the receipt
3. Feeds, diapers, sleep, notes, medicine and temperature, with the cards reviewed
4. Shared timers, undo, editing, back-dating, duplicate questions, While you were away
5. The offline queue, live updates, honest save states, Catch up
6. Night home in Ember and Candle, and the Hush
7. The room sentence, last-day graph and lights
8. Days with strips, search, and the visit sheet
9. The Book with firsts, letters, hearts, the dedication and the envelope
10. Copies on phones, download, and a tested restore
11. "This is hard right now", For you, Pause Clover, Start over
12. Moments 1, 2, 4, 6 and 7, and WCAG 2.2 AA

**Should.** v2.0 if ready, otherwise 2.1.

1. Pump, solids, bath, tummy time, custom
2. Growth graphs
3. Month chapters, the printed book, photos, On this day
4. Moments 3, 5 and 8, scenes, firefly, surprises, age medals
5. First days card, Your turn, the helper's "How we do things"
6. Weeks, the milk shelf, week and year room history
7. Large-screen layouts

**Later:** an app for two children (a *Both* tile, a colour and letter for each, never charted together), translation, southern-hemisphere seasons, other apps' files, NFC stickers, webhooks and MQTT.

**Left out on purpose:** AI, sleep prediction, community, articles, streaks, goals, badges with progress, leaderboards, percentiles, vital signs, alarms, sounds, accounts, analytics, advertising, theme packs, a colour wheel, a widget board, a tally for each parent, and reminders (HTTP can't make them reliable).

## Tests

- **Unit tests** (`node --test`) for the queue, sync, time, units and sentences. They read the same example replies as the C++ tests, in `tests/v2/fixtures/`.
- **Browser tests** in Chromium and WebKit, against the real firmware in the simulator, never a mock. Use the simulator as an HTTP proxy and open `http://clover.local/`: `localhost` counts as secure and would hide every limit of plain HTTP. Sizes: 390×664, 390×844, 320 px wide, and 200 % text.
- **axe** on every screen in every theme.
- **Cases that must pass:**
  - a batch sent twice changes nothing;
  - two phones edit different fields and both are kept, or the same field and one is asked;
  - a power cut with entries waiting loses and doubles nothing;
  - four phones stay live and a fifth polls;
  - a helper never sees letters, notes between parents, past days, growth or people;
  - a backup restored onto an erased Clover returns every entry and version, even if it was stopped halfway and repeated;
  - no health card changes with the number typed;
  - tap counts, sizes and request counts hold.
- **By hand before release:** VoiceOver and TalkBack, and every state on this page on a real iPhone and a real Android phone.

**Ready means:** two parents use it for 14 days without a lost or doubled entry, five new parents each log a feed in under 5 seconds, one-handed in the dark and with no instruction, and a pediatrician has approved every `[REVIEW]` line.
