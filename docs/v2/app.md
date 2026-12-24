[Clover](../../README.md) / [v2](README.md) / Web app

# v2 web app

What the app on the phones does, looks like and says. It's built, in [app/](../../app/README.md), where `npm run demo` makes one page to tap through, with an invented family. [The plan](plan.md) says what still has to be tried on real phones.

The app talks to Clover only through the [API](api.md). If this page and the API page disagree, the API page wins.

- **`[REVIEW]`** marks health text that a pediatrician must approve before release.
- **`[UNTESTED]`** marks something nobody has tried on a real phone.
- **Example family:** the child is Wren, the parents are Robin and Ash, and the helper is Jo. Where there are two children, the other is Lark. All are invented.

**Contents:** [Promise](#promise-and-principles) · [Layout](#places-and-sheets) · [Three looks](#three-looks) · [Setup and joining](#setup-and-joining) · [Today](#today) · [Night](#night) · [Logging](#logging) · [Timers and handoff](#timers-and-handoff) · [More than one child](#more-than-one-child) · [Days](#days) · [Helper](#the-helpers-page) · [Room and lights](#room-and-lights) · [Insights](#insights) · [Growth](#growth) · [Book](#the-book) · [Settings](#settings) · [Moments](#signature-moments) · [Design](#design) · [Words](#words) · [Accessibility](#accessibility) · [Sync](#sync-and-offline) · [Backup](#backup-restore-and-reset) · [Build](#building-the-app) · [Order](#order-of-work) · [Tests](#tests)

## Promise and principles

**Clover remembers the day, so you can look at your baby.**

When two principles disagree, the earlier one wins.

1. **True before pretty.** Never show a stale, assumed or uncertain fact as certain. "Saved" means Clover has stored it.
2. **Log first, correct after.** One tap makes a valid entry. Details are added to it, never demanded before it.
3. **The night is sacred.** At night the app is smaller, darker and quieter.
4. **Record, never judge.** No scores, targets, streaks, comparisons or verdicts about a baby or a parent.
5. **Two people, one memory.** Everything a parent needs to take over is there without asking. Nothing counts who did more.
6. **Light use looks complete.** Two taps in a day still make a lovely page.
7. **The flowers on the wall are part of the app.** What you do on the phone shows on them, and the app always says what they're doing.
8. **Nothing is decoration.** Every light, petal, band and mark in a picture stands for something that happened.
9. **One finished thing beats three good ones.** What's [for later](#order-of-work) waits.

## Places and sheets

There are three places. Everything else is a sheet over one of them.

| Place | Its question | Holds |
| --- | --- | --- |
| **Today** | What just happened, and what do I do now? | The picture of the day, one sentence, the dock |
| **Days** | What happened then? | Every past day, drawn and listed, with search |
| **Baby book** | What do we want to keep? | A page for each month, with milestones, letters, pictures of single days and photos |

| Sheet | Opened from | Holds |
| --- | --- | --- |
| **More** | The last tab | The other things to log. What saves at once says so, such as *Log bath* and *Start tummy time*, and what opens a page says *Add medicine*, *Add weight and length*. With more than one child, what saves at once has a second line, "for Lark". Then *Add past entry*, *Ask Ash to take over*, *Send Ash a heart* and *When to call the doctor*, and Room, Family, *For the doctor*, *Parent support*, *What to expect* in a baby's first two weeks, and Settings, each with a line that says what's there. *Turn on night mode* is beside its Close button |
| **Room** | The temperature in Today, or More | The air, its history, the lights |
| **Family** | The child's name in Today, or More | Heart, handoff, letters, milestones, photos, a note, who has access, Helplines |
| **For the doctor** | More | [The facts for a visit](#for-the-doctor) |
| **Entry** | Any entry, anywhere | Every field of one entry, its edit history, and *Delete* |
| **Settings** | More | Family, people and phones, tracking, lights and quiet hours, room sensor, units, look, Clover box, data |

- There are four tabs, each with a name: Today, Days, Baby book, More. The one that's open is underlined. Only very large text shortens the third to "Book", which alone was read as reserving something. More opens its sheet and leaves the place under it. There's never a fifth tab, a badge or a number. [A large screen](#large-screens) always shows Today, so it has no tab there.
- Each place has one name, used everywhere.
- A sheet rises no higher than it needs. It closes with the Close button in its header, a swipe down, or a tap outside it.
- The phone's Back gesture closes the top sheet. Places and open days have addresses (`#/days/2026-12-22`), so Back and reload work.
- After a save, people stay where they were. Adding to last Tuesday leaves them on last Tuesday.
- Positions never change by themselves. Buttons change places only when a parent changes them in Settings.

## Three looks

Each phone picks one of three looks, and can change it at any time. They do the same things with the same words, some of them shorter in Blocks. Only the picture, the letters, the colours and the corners differ.

![Hills, Bloom and Blocks at 2:10 in the afternoon](images/app-day.webp)

| | Hills | Bloom | Blocks |
| --- | --- | --- | --- |
| **The day is** | A landscape that runs from left to right | A clock that remembers the last 12 hours | A colour for each thing, and numbers as large as they'll go |
| **Time awake** | A hill, as wide and as high as it was long | The open part of the ring | The light part of the strip |
| **Sleep** | The valley between two hills | A blue band on the ring | The dark part of the strip |
| **Feeds** | Lights on the land, the last one largest | Petals where the hour hand was, the last one deepest | Marks across the strip |
| **Diapers** | Not drawn yet. Small trees on the front ridge are worth a try | Green dots on the ring | A block of their own |
| **Now** | A white dot, where the front hill ends | The white knob | The tall mark at the end |
| **Also** | The sky is the time of day, and the four days before stand behind, at the same hours | The shape of a petal says who fed | |

- The same entries always make the same picture. Nothing in it is random. Where nobody wrote anything for hours, the land in Hills rolls a little.
- **A day with no sleep logged** still looks whole: each feed raises a low hill of its own, the ring stays open, and the strip stays light.
- **A day with nothing logged** is low land under the right sky, an empty dial, or blocks with only their names.
- Everything a picture shows is also in a list. For assistive technology the picture is a slider called "Timeline", and its value is the sentence.
- Sheets have one layout. They take their letters, colours and corners from the look.

### Looking back

Dragging across the picture goes back in time, and the whole screen goes with it: the light, the picture and the sentence. "Fed last night at 1:05 am. Right side, 12 min."

- It reaches 24 hours back. Anything earlier is in Days.
- Letting go comes back to now in half a second.
- Tapping a light, a petal or a mark goes to it for 3 seconds.
- With a keyboard: the arrow keys move 15 minutes, Page Up and Page Down an hour, Home goes all the way back, and End or Escape comes back to now.
- A button in the dock always logs at the real time, never at the time in view.

### Where else the day is drawn

- **Days** draws a ridge for each day in Hills, five weeks of small flowers in Bloom, and a row for each day in Blocks.
- **The strip** of a picked day is the same in every look: 24 hours in a line.
- **The month's poster** in [the Book](#the-book) puts every day of a month on one page.

## Setup and joining

### Part A: Clover's hotspot

This part belongs to the setup page, a separate small page with no storage or framework, because a phone shows it in its sign-in window. It looks like Hills just before sunrise: the sun shows between the ridges while Clover joins, and rises once it's connected. It's built, in [firmware/setup-page](../../firmware/setup-page/): see [how it works](firmware.md#setup-hotspot). The build tool prints a card with two QR codes: *1. Join Clover's Wi-Fi* and *2. Open Clover*.

1. Scan code 1. The page opens by itself: "Connect Clover to Wi-Fi". If it doesn't, the card gives `192.168.71.1`.
2. Choose a network, strongest first, or "Other network".
3. Type the password, visible by default. The phone's time and time zone go along with it.
4. "Connecting…", then "Clover is connected" with the address, the IP address, a code and a QR code. "To use another phone, connect it to your home Wi-Fi, then scan this code."

When it fails, say which, and keep the chosen network:

- "Wrong password. Passwords are case-sensitive."
- "Clover can't find Oak House. It may be out of range."
- "No IP address from Oak House. Restart the router, then try again."

### Part B: on the home network

One question on each screen, a Back button, and progress as words ("2 of 10"), in Blocks also as a bar with as many pieces. Whoever goes back finds the answer they gave marked. A button that needs something typed first says what: "Type your name first". Under each question one line says what the answer is for, or who sees it, and where it can be changed later. The question stands where Today has its sentence, in the look's large letters, and the answers where it has its buttons. Behind them the look draws the first day. It begins before sunrise, and each answer leaves a light on the hills, opens a petal or adds a mark, as a feed does later. In Bloom the flower is closed until the first answer.

| Step | Asks | Rules |
| --- | --- | --- |
| B1 | On iPhone in Safari only: "Add Clover to your Home Screen", because "It then opens like any other app and stays signed in", with pictures of what to tap in this version of Safari. Then "Open Clover from your Home Screen" | First, because a Home Screen app doesn't share Safari's storage. "Not now" is equal in size. Since iOS 17.2 the new app gets a copy of Safari's cookies, so it should be in already. If it isn't, whoever holds it asks for access there, and this page approves it. Both `[UNTESTED]` over HTTP |
| B2 | "What's your name?" ("Others see it next to what you log"). Then "Choose your flower" ("It's shown next to what you log"): six colours in two shapes | The real left flower takes the colour for 10 seconds as you choose, and the page says so. What somebody else has can't be picked. Clover can't tell whether it has lights, so *My box has no lights* is offered here. It gets a check mark, another tap takes it back, and nothing speaks of the lights again. On a new Clover, *Restore from a backup* opens [the page for that](#backup-restore-and-reset) |
| B3 | "Choose a look": Hills, Bloom or Blocks, as three live pictures of an example day | "Only for this phone. You can change it later in Settings. The pictures show an example day." Each phone picks its own, and the rest of setup is in the look you pick |
| B4 | "About your baby" ("No name yet? You can add it later in Settings."): a name, then *Already born* (today, yesterday or another day) or *Not born yet* (due date, or "Not sure"; "The app counts down to it. After the birth, you can add the birth date on the app's first page.") | A born baby also gets "Born early? Add due date". A baby without a name yet is "the baby". *Add twin* asks for [both at once](#more-than-one-child) |
| B5 | "Who else looks after Wren?": a name, or *Skip* | "For example the other parent. Anyone you add here gets full access. For limited access, invite a helper later in Settings." After each name it says that they were added and where to add their phone, *Change Ash's name* puts it right, and there's room for one more. Both answers are equal in size. Never say "missing" or "not joined". They get the other shape of petals |
| B6 | "How is Wren fed?" "Breast", "Bottle", "Breast and bottle", "Tube" or "Not sure yet" | "Sets the feed buttons on the Today screen. You can change it later in Settings." |
| B7 | "Country and units": the country, and the units for volume, weight, length and temperature. Then "Doctor's phone numbers": "Doctor or midwife" and "For nights and weekends" | Country and units are guessed from the phone and shown to confirm, and a tap on a unit changes it. Phone numbers are never guessed, and "Not now" skips them |
| B8 | "Light during feeds" ("While you breastfeed, the light on that side is on, dim and orange. It goes off when the feed ends."): *Use the light* or *Not now*. *Show it on the box* lights the real flowers, in a dark room too, and says so | Off at first. Left out on a Clover without lights, and in a family that feeds by bottle or tube: such a feed is one tap, so it has no light |

Last comes one screen, "Before you start", with three facts:

> **Your data stays at home**<br>It's stored on the Clover box and on the phones you add. Your entries aren't sent to the internet.
>
> **Not a baby monitor**<br>Clover doesn't monitor breathing, sleep or health
>
> **Not a smoke or CO alarm**<br>Clover doesn't detect smoke, carbon monoxide or gas

Then Today. In Hills the land rises once, and the other two begin with an empty day.

- Each answer is saved as it's given. Closing the page and coming back resumes at the same question.
- Everything after B4 can be skipped, and the button for that is as large as the others. Clover asks later, in place, only where a feature needs the answer.
- A phone that joins later answers only B1 to B3, and its name is known by then. After a backup was restored, only what it doesn't answer is left, such as the look, and that goes for every phone in the middle of setup. Whoever restored it picks who they were, or types a name.
- A new Clover runs on UTC, so a parent's phone sends its time zone as soon as it's in.
- If Clover is offline, the answers are saved on the phone and the questions go on. Only *Use the light* in B8 and the way into Today need it: one is Clover's own setting, and Clover gives everyone their number.

### Letting phones in

There are no accounts and no passwords to remember. The [API](api.md#joining) has the details.

| Who | How |
| --- | --- |
| **First phone** | Opens the link or scans the QR code that the hotspot page ends with, `http://clover.local/#join=<code>`, or types its code. The app sends the code with [`POST join`](api.md#post-join). Whoever sets up the phone may not be who connected the box, so the page says who has the code: "The person who connected the Clover box to your home Wi-Fi saw this code at the end. It works once, for 10 minutes." *I don't have the code* is there after a wrong one too, and shows how the box makes a new one: with the Boot button, as in the last row. |
| **Another parent** | Opens the address, types a name and taps *Ask for access*. On a parent's phone Today says so, and *Review* opens "Ash asks for access". Setup opens it by itself, once it knows who holds that phone. On both screens the same two words are the largest thing, and the phone that asks says when it did, and what the words are for. If Ash is in the family and has no phone in yet, one tap on *Approve* lets them in. For any other name it says "Approve as": someone in the family, "New parent" ("Can see and change everything") or "New helper" ("Can log what you choose next"). Nobody gets in whose two words weren't on the screen: the page is about one request until it's answered or over, and no request takes over while a parent invites a helper. Another one that waits is a button, "Show Sam's request for access". |
| **Helper** | A parent creates a code with a name, what they can log, and when their access ends: "Tomorrow, 6:00 am", "In 1 week" or "Never". Tomorrow is when the next day begins, so a late evening isn't cut short. Access has an end but no days of the week, and the page says so: "Until then, access is for every day". The page with the code has a QR code and says two things apart: until when the code works, for one phone and at most a week, and when Jo's access ends. Jo's page in Settings says what they can log and when it ends from then on, also before the code is used. Until then, *Show code* there shows it again: Clover says a code once, so the phone that made it keeps it. On another parent's phone the same place has *Create a new code*, which takes the old one's place. Someone who was a helper before comes back as one: `helps` in their `person` entry says so, because Clover forgets a phone's role when it's removed. With more than one phone, as after more time was approved, Jo's page is about the one that has access, and a change is for each that isn't over. A code that has run out says "Code expired". |
| **Every phone lost** | Hold the Boot button for 10 seconds and join the hotspot. It lets in one new parent and deletes nothing. That phone starts as person 1, so on a Clover with a family it asks "What's your name?" with the people it knows to pick from, then fixes it with [`access/change`](api.md#post-access). |

- A Home Screen app asks for access in the same way, and Safari on that phone can approve it.
- Ask for `hello` straight after joining.
- Every page leads back to the one before, after a declined request or a wrong code too, and a name that was typed stays. A page that stops someone says what to do next, such as "Wrong code, or it was already used or has expired. Check the digits, or ask a parent for a new code."
- A phone that was removed reads that what was synced is still on the Clover box, how many entries only this phone has, and how to get access again.
- A helper whose time is over reads when it ended, who can add time and where, and gets the buttons to call the parents, the doctor and the after-hours line, then *Ask for more time*. The parents may be late, and the helper still has the baby. So *When to call the doctor* and *Notes from Robin and Ash* stay too, also while a request waits for an answer, and when the app is opened again away from home. When a parent adds time, the phone opens Clover again by itself within 15 seconds.
- *Cancel request* takes a request back, so the parents' phones stop showing it too.
- When a parent changes what a helper can log, or until when, an open page follows at once.
- Removing a phone takes effect at once. Its entries keep its name. A helper's phone clears its copy as soon as it hears of it. When their time is over, it keeps only what those buttons need: the numbers with their names, the care notes, and the children's names and birth dates, the country and the way to feed that *When to call the doctor* goes by. The helper could read all of it before, and Clover sends nothing new. It goes a day after the end that Clover knows, and at once if a parent removes the phone. A parent's phone keeps its copy, and nobody else can clear that.
- When all 16 places are taken, the parent who approves a phone gets a button to *People and phones*, and finds the request again after making room. A 17th place is kept for the button's code. If that's taken too, the new phone says that a parent can remove one, and where.
- The page about Clover's Wi-Fi says: "Clover sends your entries over this Wi-Fi without encryption, so anyone who has the password could read them. Give it only to people you trust."

## Today

In Hills and Bloom, from top to bottom:

1. **The header.** Left: "Wren", "11 weeks". It opens Family. Right: "Room 71°", with "too warm", "too cold" or "stuffy" after it when that's so. It opens Room. While the real flowers are on, a small lit flower and words such as "Right light on" stand beside it, where there's room.
2. **The picture,** in all the space that's left.
3. **The sentence,** over the sky in Hills and in the middle of the dial in Bloom.
4. **The dock,** pinned to the bottom: the slot, the feed button, Diaper and Sleep, the tabs.

Blocks has the same things in its own places: the sentence, the strip and the feed buttons share the orange block, sleep and diapers have a block each, and the slot shares its row with the room. On a narrow phone, or with large text, the room gives way to what the slot says.

Today doesn't scroll, unless the text is very large. The day's list is one tap away in Days, which opens on today.

**The sentence** is a few words, a time as large as it'll go, and one detail. The first match wins:

| When | Words | Time | Detail |
| --- | --- | --- | --- |
| A feed is running | Feeding | **12 min** | Left side |
| There has been a feed | Last feed started | **49 min ago** | 2:10 to 2:24 pm, right side |
| The last one is a day old | Fed | **Mon 12:10 pm** | Left side, 15 min |
| Nothing yet | | **No feeds yet** | |

- A feed counts from its start, so after a breastfeed the words are "Last feed started". After a bottle, a tube feed or a breastfeed without an end it's "Fed". The detail has both ends in Hills, and in Blocks how long it took. Bloom's dial has no room for it.
- With feeds switched off, the sentence is about sleep: "Asleep", **38 min**, "Since 1:05 am", or "No sleep yet".
- It never mentions a gap, an average or what comes next.

**Heights of the dock** in Hills and Bloom:

| Row | By day | By day, on phones up to 700 px high | At night, from 640 px high | At night, from 750 px high |
| --- | --- | --- | --- | --- |
| The slot | 56 px | 56 px | 56 px | 64 px |
| Feed | 80 px | 66 px | 84 px | 98 px |
| *Wet*, *Dirty*, *Start sleep* | 56 px | 56 px | 70 px | 70 px |
| The tabs, plus the safe area | 60 px | 50 px | As by day | As by day |

- The diaper and sleep tiles also say how long it has been: "Diaper 28 min ago", "Awake 1 h 2 min". On phones from 740 px high, a second line says what it was and when: "Wet, 12:51 pm", "Since 12:43 pm". Larger text leaves it out. The line keeps its place while there's nothing to say.
- In Blocks, the sleep block is light while the child is awake and dark while they're asleep. At night it is dark brown while they sleep, and black with an outline while they are awake. The helper's page does the same.
- The area that reacts fills the whole row, so no log button is under 56 px even where it looks smaller. In Blocks each is at least 56 px high too, and 70 px at night on phones from 640 px.
- With larger text, the picture gives up its height before any button leaves the screen. At 200 % the page scrolls to the last ones, and those for a feed are still in sight on 390×664.
- "Hand", in Settings under Look, swaps the sides of each row.

### The slot

One place between the picture and the buttons, for one thing at a time. The first match wins:

1. **What the last tap led to:** why nothing was logged ("Not saved. A feed is already in progress. End it first."), "Choose a side to start", "Logged twice? Ash also logged a wet diaper at 3:42 pm." with *Merge into one* and *Keep both*, and then [the receipt](#the-receipt) for its first 10 seconds.
2. **Something is wrong:** an entry that isn't saved ("Wet diaper from 2:20 pm wasn't saved. It's only on this phone." with *Try again* and *Discard entry*), "Clover box storage is full. New entries stay on this phone.", or a phone that was removed from Clover. Each says what's wrong and what it means for the entries, and has a button if somebody can do something about it.
3. **A phone asks for access:** "Jo asks for access to Clover" with *Review*.
4. **Something still runs,** a feed or a pump after an hour, a sleep after 14: "Still feeding? Started 1 h 5 min ago." with *Yes* and *Set end time*, which opens the entry.
5. **What else is running:** "Pumping, 12 min" with *End*. The same goes for whatever else the family times, such as a walk. It waits for 20 seconds after anything is saved. While Clover is offline and doesn't have that entry yet, the line adds "not synced".
6. **The receipt,** until the next entry, or until the app has been out of sight for 10 minutes.
7. **Clover is offline:** "The Clover box is offline. Last updated 2:14 pm."
8. **A note,** opened with a tap.
9. **Nothing.** Hills writes the times of the feeds there, and Blocks gives the room the whole row.

There are at most three notes in a day. Those about a handoff or a new phone and pinned notes come on top of them. The first match wins:

| Note | When |
| --- | --- |
| "Ash asked you to take over at 2:40 am" | Until someone takes over, for up to a day |
| "Ash took over at 2:45 am" | For 2 hours |
| "New phone added for Ash" | When a parent's phone has joined and this phone didn't approve it, until it's opened. It opens *People and phones* |
| "The flower shows the last 12 hours: petals are feeds, arcs are sleep, dots are diapers" | What the picture shows, once on each phone for each look, as soon as there's a feed or a sleep in it |
| The words of a note that was just pinned | From the other parent, since this phone was last open. Whoever pinned it sees it for 10 minutes |
| "Note from Jo: “Drank less than usual”" | For every parent, for 2 days or until this parent has opened it. The newest first, also beside a pinned note |
| "Last night: 2 feeds and 1 diaper" | [After quiet hours](#signature-moments) |
| "Ash logged 2 feeds and 1 diaper since 9:10 am" | After 3 hours or more away |
| "New letter from Ash", "Letter to Wren is ready to open" | When it opens |
| "Ash sent you a heart" | For two days, with its message |
| "Add past entries since 9:10 am" | Back after 3 hours or more of the day in which nobody logged anything |
| "Clover box storage is 81% full" | From 80 %, and again with every 5 % |
| "Wren is 3 months old today" | [On that day](#signature-moments). It opens the Book |
| "Day 4: what to expect" | Days 0 to 13 |
| "6 months ago: first laugh" | On this day: a milestone, the drawing of a day or a letter to a child from 1, 2, 3 or 6 months ago, or from any number of years |
| "Note from Ash, Dec 13: “…”" with the words of a pinned note, or "2 pinned notes:" and the words of both | Always, until it's unpinned on its own page. Several open a list |

With a pinned note, the others have their turn once: until the phone is put away, or for 10 minutes on one that never is. A note never comes within 10 seconds of a save. At night there are fewer: a handoff or who took over, a helper's note, "Avoid feeding on a couch or armchair when tired" while you breastfeed, a letter for the night feed, one line about what the other parent logged since this phone was last open ("Ash logged a wet diaper at 12:40 am"), pinned notes, and what the picture shows.

### States

| State | What it looks like |
| --- | --- |
| **Not born yet** | The land before sunrise, a closed bud on the dial, or one block. "Due Jan 4", or "Not born yet" without a date. The buttons are *Write a letter*, *Room* and *Enter birth date*. No countdown |
| **Birth date** | "Has Wren been born?" and a birth card to fill in: "Wren, born today at 4:12 am, 7 lb 9 oz, 20 in". The day has to be chosen, also for the second of twins, so that nobody is born by a tap on *Save*, and time, weight and length are optional. Today then has "Wren, born December 22" with *Undo*. For the first four weeks, *Not born yet* in Settings, under Family details, deletes the date again |
| **Empty** | The picture with nothing on it yet, and "No feeds yet". The first tap on *Log feed* asks how, and remembers |
| **Days 0 to 13** | A note, "Day 4: what to expect", opens what was logged, "8 feeds", "4 wet diapers" and "3 dirty diapers", with a mark for each and without targets, the sourced text for that day `[REVIEW]` and *Call Wren’s doctor*. Today's numbers look back 24 hours, so there's something to see at 2 am. A kind nobody logged says "No wet diapers logged", and a day nobody wrote down has no numbers |
| **Day 200** | The same layout. Foods or tummy time may have replaced a tile, by the family's choice |
| **Back after a long time** | Nothing about the gap. Anything older than 24 hours shows a date ("Tue 3:10 pm") and no elapsed time |

### Missing and old readings

Never show a zero, a dash or a blank in place of a reading.

| `quality` or age | Shows |
| --- | --- |
| `good` | "Room 71°", with "too warm", "too cold" or "stuffy" when that's so |
| `reduced` | "Room about 71°", and Room says that readings may be less accurate |
| `warming` | "Sensor warming up" |
| Older than 2 minutes | "71° at 2:14 pm" |
| Older than 30 minutes, or `missing` | "No room data". Room says "Air sensor not responding" |
| Part never fitted | Mentioned only in Settings, under Clover box |
| No light sensor | Night follows quiet hours alone |
| No flowers | The light settings hide. Every light moment also happens on screen |
| Time unknown | The phone gives Clover the time at once, with `POST clock`. Entries until then are marked |

Temperature, humidity and CO₂ come from one part and fail together, so they share one message.

### Large screens

- **744 px and up:** Today on the left (at most 460 px, with its dock), Days or Book on the right, tabs down the left edge.
- **1100 px and up:** Room is a third column. An entry opens as a sheet in the middle.
- **Phones in landscape:** the picture and the sentence on the left, the dock on the right. A sheet has its buttons on the right too. A number pad fills that half, under the switch for whose it is. The number, what belongs to it and Save are on the left, in sight without scrolling. Only pictures and backgrounds reach into the margins that the phone keeps.

## Night

Night is the same screen with the lights off: black, amber and dim. Every button stays where it is by day, so hands find it in the dark, and each one grows, on all but the smallest phones.

![Hills, Bloom and Blocks at 3:10 in the morning](images/app-night.webp)

**It starts** when it's quiet hours **and** the room is dark. Without a fresh light reading, or when the sensor's last one is 5 minutes old, quiet hours are enough. The app works this out from the quiet hours in `settings` and from `night` and `lux` in `now`; `night.on` alone is also true for a daytime nap in a dark room. A choice made by hand, with *Turn on night mode* or *Turn off night mode* in More, holds on this phone until quiet hours next start or end. The colours never change while a finger is down or a sheet is open, and night waits until nobody has touched the phone for 10 seconds.

- **The page is pure black** and everything on it is amber, or deep red if this phone prefers that.
- **The picture is a faint outline of itself:** one thin warm line in Hills, petals like embers in Bloom, almost black blocks in Blocks.
- **The name and the room** dim or leave. The sentence and the buttons stay.
- **Nothing moves by itself,** and there's no sound. A running feed doesn't breathe.
- **About 25 words at most** outside the buttons, unless something is wrong.
- During one's own breastfeed, in one feed a night, in the slot: "Avoid feeding on a couch or armchair when tired" `[REVIEW]` It opens *Safe sleep*, a sheet that says where not to fall asleep and what to do in bed, with a button to call the other parent. While they have Clover open, *Ask Ash to take over* is below it. That doesn't ring, and a call wakes somebody, so it isn't there otherwise.

The phone's own sleep turns the screen off.

### In the evening

From two hours before quiet hours, or whenever the phone itself is set to dark, Bloom and Blocks use deep, warm colours. Hills already has an evening sky, so there only the sheets and the buttons change.

## Logging

### Rules

1. **A tap on a button in Today saves at once.** Only what needs words or a number opens a form first: medicine, temperature, solids, a note, a photo and a heart. In More and on the helper's page, a button that saves at once starts with a verb, such as *Log bath*, *Start pumping* and *Start walk timer*, and what opens a page first is *Add medicine* or *Add note*. What's running is ended with the same button.
2. **The receipt fixes it.** It shows what was saved, up to three quick fixes, the time, and Undo.
3. **What was assumed is stored as assumed.** A carried-over amount and a suggested side go in `assumed`. *Yes, 4 oz* in Entry confirms an amount, and so does setting another. The page for the doctor says how many amounts were carried over, and how many diapers have no type.
4. **Unknown is its own value,** never a zero. Leave the field out.
5. **Undo stays until the next entry.** "Deleted" with *Restore* then takes its place. There is no countdown. Afterwards, *Delete* is in Entry, and "Recently deleted" lists entries for 30 days.
6. **Saved means stored.** The receipt reads "Not synced" until Clover answers, then "Saved". If Clover turns it down, it reads "Not saved", and after 10 seconds [the slot](#the-slot) says so with *Try again* and *Discard entry*.
7. **Two taps on one button within 1.5 seconds** make one entry. *Wet* and then *Dirty* within 10 seconds are one diaper.
8. **No confirmation questions,** except for restore, reset, and removing a phone or a key.
9. **A main button that can't act yet says why, in the button itself:** "Save note" and below it "Write something first". It's `Main` in `ui/kit.tsx`, and a test looks for others on every page. The button stays as tall when it can act, so the number keys above it don't move. On phones narrower than 375 px, the letter's button shows only the reason.
10. **Save with nothing changed** closes the page as usual, and Today says "No changes".

Deleting hides an entry. Clover [erases its text 30 days later](api.md#removed-text), and each phone then drops its own copy. Backups already downloaded keep the text. "Recently deleted" says so: "You can restore an entry for 30 days. Then it's erased from Clover, but downloaded backups may still include it." A feed that was deleted while it ran is "Breastfeed, started 2:13 pm" there. It asks Clover, because a phone may not have heard of everything, and says "Deleted entries can't be shown while the Clover box is offline" when it can't.

### The receipt

> **4 oz breast milk**   [−½ oz] [+½ oz]   [Undo]
> 3:12 am · Saved

- It sits in [the slot](#the-slot): two short lines, up to two fixes, three for twins, and Undo. Every target is at least 44 px, and nothing scrolls sideways. With large text it wraps to two rows. Away from Today, it stands above the tabs for about 10 seconds.
- The fixes, after:

  | Entry | Fixes |
  | --- | --- |
  | A diaper | *Also dirty*, or *Also wet* |
  | A feed or a sleep that starts | *Start 5 min earlier*. If the baby was asleep as the feed began, *End sleep* |
  | A feed that ends | *End 5 min earlier* and *Resume feed*, which is the Undo |
  | A bottle | *−½ oz* and *+½ oz*, or *Add amount* if no amount is known |
  | A sleep that ends | *End 5 min earlier* and *Resume sleep*, which is the Undo |
  | A pump that ends | *Add amount* and *Resume timer* |
  | One of twins | *Left*, *Bottle*, *Same for Lark* |

  After a feed of an hour or a sleep of 12, nobody knows how long ago it really ended, so *Set end time* opens its page in place of *End 5 min earlier*. *Start 5 min earlier* goes no further than where the one before it ended, and *End 5 min earlier* leaves at least a minute. A helper can't change what a parent started, so for them *Start new sleep* begins a new entry where that one stopped.

- The second line says where the entry is: "3:12 am · Not synced", if Clover takes more than a second, then "3:12 am · Saved". A dose has its amount there too: "Vitamin D / 400 IU, 2:10 pm · Saved".
- What was changed on its own page and saved there says so, "Weight and length edited / Dec 18 · Saved", and Undo takes back only the change. A Save that changed nothing leaves no receipt.
- **Undo is only for what this phone did,** one step at a time. What the other parent corrected in between stays as they left it, and what somebody changed again can't be taken back. Where *Undo* could then be taken for undoing that correction, or the end of the sleep, it says what it does: *Delete entry*.
- After *End sleep* it says "sleep ended" and "Saved" only once Clover has the end of the sleep too. If Clover refuses it, the slot says why.
- While several timers run, a stopped one keeps its row and the others theirs, so the next *End* is where it was. The row then has only its last button, such as *Resume timer*, and its page has the others.
- What was logged later has both its times: "Breastfed for 20 min / 1:50 to 2:10 pm · Saved".
- Tapping its text opens Entry, or after a bottle the number pad.
- **No button moves when it comes or goes,** and it never covers one that logs: the next tap may be on its way already. What's higher than the slot reaches up over the picture, and a line of the sentence that it would cut through isn't there meanwhile. With the largest text on a phone on its side, it stands at the foot of the picture. In Blocks there's no picture, so the slot is always as high as a receipt.
- It stays while someone looks at it, has the keyboard's focus in it or a mouse on it, and follows what the other parent corrects. It leaves if they delete, stop or resume that entry.

### The feed button

It says exactly what one tap will do. The other ways this baby is fed stand beside it, so none of them hides behind a menu.

| How this baby is fed now | The large button | Beside it |
| --- | --- | --- |
| Breast, or breast and bottle | **Breastfeed** · Start left side, last started right | *Right*, *Log 4 oz bottle* |
| The same, no feed in the last 12 hours | **Breastfeed** · Choose left or right. It asks which side | *Log 4 oz bottle* |
| Bottle | **Log bottle** · 4 oz, same as last | *Other amount* |
| Tube | **Log tube feed** · 60 ml, same as last | *Other amount*, *Log bottle* |
| Bottle, no amount known yet | **Log bottle.** It saves without one, and the receipt offers a number pad | |
| "Not sure yet" | **Log feed** · Breast, bottle or tube. The first tap asks how, and remembers | |
| A feed is running | **End feed** · Left side, 12 min | *Switch side* |

At night, on narrow phones and in Blocks, the part about the last feed is left out. A screen reader says it all in one line: "Breastfeed, start left side, last started right".

A bottle or a tube feed saves the last amount, marked as assumed. The next side is the one that didn't begin the last feed, so each side has its turn at being first. If it has to ask which side, the feed counts from the tap that asked. The first feed after "Not sure yet" sets `feeds` for the whole family, and its *Undo* resets that too. What already happened, and solids, are in More.

### Tap counts

Requirements, counted from an open Today, one-handed.

| Entry | In Today | In More | With details |
| --- | --- | --- | --- |
| Breastfeed | 1 to start, 1 to stop | | 1 for the other side |
| Bottle, last amount | 1 | | 2 for one step up or down |
| Bottle, any amount | 2, digits, Done | | |
| Diaper, wet or dirty | 1 | | 2 for both |
| Sleep | 1 to start, 1 to stop | | |
| A feed, sleep or diaper that already happened | | 3, its time, Save | |
| Pump | 1 to start, 1 to stop, if it has a tile | 2 and 1 | Digits for each side |
| Solids | | 3 for a recent food | The name of a new one |
| Bath, tummy time, custom | 1, if it has a tile | 2 | |
| Note | | 2, typing, Save | |
| Medicine | | 4 for one given before: More, Medicine, the chip, Save | Never fewer |
| Temperature | | 2, digits, Save | |
| Any of these, 10 or 30 min or 1 h ago | +2 | +2 | 5, 10 or 15 min for what still runs |

### Kinds

The fields and limits are in the [API](api.md#kinds). What the app adds:

| Kind | In the app |
| --- | --- |
| **Breast** | Switching sides stays in the same feed (`switch`). An optional latch note |
| **Bottle, tube** | Units are for display only: always send ml. Contents carry over. A tube feed looks equal to every other feed |
| **Solids** | Foods as a list, and how it went. The app works out a first time. The reaction field always shows `reaction(country)` and the doctor's button, whatever is typed. US: "Call 911 if your baby has trouble breathing or swallowing, has swollen lips or a swollen tongue, or is unusually sleepy." The UK has its own words, with 999. Never "safe" `[REVIEW]` |
| **Pump** | Left and right amounts, or all of it under Left if both sides are in one bottle, and whether the milk was stored for later |
| **Diaper** | Wet, dirty, both or unknown, and optional colour, size and rash. The colour picker always shows which colours are worth a call to the doctor, a line for each: white or light gray, and red or black like tar (`coloursWorthACall`). Picking one of them opens the phone numbers below `[REVIEW]` |
| **Sleep** | The place, in the family's own words |
| **Note** | Can be a question for the doctor, or pinned on Today for the other parent. Each says what it does before the tap: "Listed under More, For the doctor" and "Stays there until you unpin it". On the page of a pinned one the button is *Unpin from the Today screen*. A new one says where the others find it: "Ash can read this in the Days tab", or for a pinned one "Ash sees this on the Today screen when they open Clover". Up to 240 characters, as on every kind. What's written waits there if the sheet is closed halfway |
| **Custom** | A name the family gives, logged with a tap, a timer or a number and its unit. Up to 6, and crying, the one with a `symbol` |

An entry can name [more than one child](#more-than-one-child).

**Diaper card** (`diaperCard`), in Entry for every wet diaper and in *What to expect*, never set off by what was logged `[REVIEW]`:

- UK: "Call 999 or go to A&E if Wren hasn't peed in the past 12 hours." Up to day 2 it also says that only 2 or 3 wet nappies are likely in the first 48 hours, and to call the midwife or 111 if someone is worried.
- US: "Signs of too little water in the body (dehydration)", then "Call the doctor right away if you see even one of these:" and a line for each: no pee for more than 8 hours, dark pee, a very dry mouth, fewer tears than usual.
- US, up to day 4: more than 8 hours without pee means a call within 24 hours. The other three stay "right away".

### Medicine

It always opens on what has been given: every dose of anything in the past 24 hours (`GET doses`), large, with the name, amount, clock time, time since and who.

- Until Clover has answered, it says "Loading the last 24 hours…". While Clover is offline, it says "No medicine logged on this phone in the last 24 hours", and never that nothing was given.
- Under "Log a dose", chips with what was given before fill the form, then the parent taps *Save Tylenol, 2.5 mL*. The amount is text the parent wrote and is never worked out. Its field is called "Dose and unit", and "mL or mg" stands in it until something is typed. There's never an example, because somebody could take it for the dose.
- **The same name within 6 hours, or anything somebody else logged in the last 15 minutes:** "Ash logged Tylenol at 2:10 pm. Did you give it a second time?" with *No, it's already logged* and *Yes, log it* in place of Save. With another name the question is "Did you give Vitamin D as well?" "Tylenol" and "Infant Tylenol" count as one name. That is a question about the log, never advice on timing.
- **Clover offline,** by the list, or above Save once the form is open: "The Clover box is offline. Some entries after 1:15 pm may be missing." It's saved with `unsent`.
- **Uncertain clock:** "Time unknown", no time since, and the parent is asked to enter the time.
- **Up to 3 months,** whatever was typed, the page has what the temperature card says at that age: "Fever medicine under 3 months / Don't give Wren any fever medicine before a doctor has seen Wren.", with its source.
- **At the foot:** "Gave too much, or the wrong medicine?" with Poison Control 1-800-222-1222, and 911 if the baby collapses, has a seizure, has trouble breathing or can't be woken up (US). In the UK, 999 or A&E if they may have swallowed something harmful, and 111 if nobody is sure or it was more paracetamol or ibuprofen than the packet says. 111 doesn't answer in Northern Ireland, so its button names the GP out of hours `[REVIEW]`.
- Below what was given it says "Clover doesn't know when the next dose is allowed. Read the label or ask the doctor." Nothing else speaks of a next dose, and the words "safe", "due" and "too soon" never appear.

### Temperature

An age card goes with every reading. It depends on the baby's age and **never on the number typed.** It's large, never collapsed and never behind a link. There's one for under 3 months, by whichever of actual and corrected age is younger, one up to 6 months, and one after that. The number itself is never coloured or labelled. The card's first sentence stands right under the number, where whoever types it has it before them, and the rest follows below. The phone numbers to call come right under the digits. Typing moves nothing on the page: a number that no thermometer shows is said in place of Save, "Enter a temperature from 86 to 110 °F".

US card, under 3 months `[REVIEW]`:

> **100.4 °F (38 °C) or higher: call the doctor right away, day or night.**
> Also call the doctor right away if a temperature taken under the arm is 99 °F (37.2 °C) or higher.
> Also call the doctor right away if the temperature is under 96.8 °F (36 °C) and doesn't go up after you warm Wren. A temperature taken in the bottom (rectal) is the most accurate.
> Don't give Wren any fever medicine before a doctor has seen Wren.
> If Wren starts to look or act in a way that isn't normal, call the doctor right away, even if the temperature is normal.
> **[Call Wren’s doctor]**

The family's own scale comes first. The UK card is written separately, with its own numbers (38 °C under 3 months means 999 or A&E), what to do about a low reading, and a line about the MenB vaccine `[REVIEW]`. Any other country shows "Call the doctor for any temperature that worries you." and "Health information isn't available for your country." A family that hasn't said where it lives gets the first of the two, then "Choose your country to see phone numbers" with *United States* and *United Kingdom*.

All health texts sit in one file, `src/words/health.ts`, with their source, country, link and the date they were checked, and a tap on "Source: NHS" shows the pages. Each was compared with its page on December 24, 2026, and what no source says was left out. Where two pages differ, the more careful one counts. That isn't an approval: no pediatrician has read them yet, so each one keeps its `[REVIEW]`. A card older than 12 months shows "Checked on" and its date.

A sign has the same words and the same thing to do on *When to call the doctor* and *What to expect*. Waking is the one that's easy to mix up `[REVIEW]`:

- In the first month, a sleepy newborn may have to be woken for feeds. The page says after how many hours.
- One who used to wake up to eat, and now has to be woken: call the doctor right away.
- One who's hard to wake up: go to the emergency room.
- One who can't be woken up: call 911.
- In the UK, one who used to wake up for feeds, or starts to refuse them, needs an urgent GP or midwife appointment or 111. Hard to wake up is 999 or A&E.

### Time

- For 15 minutes after a tap, its entry has a row for an earlier time: "Change time to", then *10 min ago*, *30 min ago*, *1 h ago*. One that can last also has "How long it lasted" with *5 min* to *30 min*. One that still runs has *End sleep*, or whatever it is, right below its times, with *Switch to right side* for a breastfeed. After that tap, *Resume sleep* beside who logged it takes it back. Below its line are "Ended earlier" with *5 min ago* to *15 min ago*, and "Move start earlier by" with *5 min*, *10 min*, *15 min*. Until it ends, the page for its times says "Still asleep" under "End", and there's nothing to save until a time is typed: *Save end time 2:45 pm*.
- Every time is a button. It opens large digits to type over it: "215" becomes 2:15, am or pm, whichever is nearest to the time that was there and isn't still to come. The first two digits stay as they are, until there's a whole time. A button flips it, and the day has a step to either side.
- **With two ends,** the same sheet shows the start, the end and how long that makes it, and any of the three can be typed. The end is the first such time after the start. A length works as on a kitchen timer: "130" is an hour and a half. The button says the whole result: **Save 12:30 to 1:15 pm**.
- Never a spinning dial. A future time is refused where it's typed: "This time is in the future".

**A feed, a sleep or a diaper that already happened** first asks for its type, with large buttons: *Feed, left side*, *Wet diaper*. Then it lies among the last hours, beside what's already there, and "Drag to set the time" says what a finger does there. Feeds, diapers and sleep each have a mark of their own shape, with a key below. How long it lasted is one tap, and its times can be typed. The title is "New feed: 20 min, both sides", because nothing is logged yet. If a sleep or a breastfeed is there already for some of that time, the page says so: "A sleep from 2:40 to 3:06 pm is already logged". It can be saved all the same. Both sides share the minutes evenly, the next side first. The button says what it saves, and when: **Save feed, 1:50 to 2:10 pm**.

### Entry

It leads with what happened, as a sentence in the look's large letters: "Fed 18 min, both sides", "4 oz bottle". Everything below can be touched to change. Each touch saves by itself, and *Undo change* reverses the last one. If a change is refused, the reason stands above *Done*, so it's in view whatever part of the page is. Only medicine and temperature keep a Save button, in their own forms.

- **What lasted is a line to take hold of.** Its ends have knobs, and a finger between them moves all of it. The sentence and the times follow the finger, so nobody adds up minutes. Over 90 minutes, a knob moves by 5 at a time. What came before and after shows on the line too.
- **A breastfeed** is a row of spells on that line, each with its minutes, and a knob where they changed sides. A spell pulled to nothing is gone. "Drag to change the times" stands above the line. Below it is what puts a wrong side right, with a second line that says when that's the case: *Correct side to right* ("It was the right side from the start"), or with two sides *Swap left and right* ("They were mixed up"). Once the feed has ended, *Add left side again* says which minutes it takes: "The last 5 min were on the left side". A tap on a spell offers the same with buttons: a minute less, a minute more, and *Correct side to right*. Where one has no room for its minutes, nor for a finger, all of them stand below the line as buttons too. For keys and screen readers, every knob is a slider.
- **A bottle** is a vessel lying on its side, filled to where the finger is. If there was another one within an hour, the page says so: "Ash logged another 3 oz bottle at 2:00 pm". Its page with digits shows the amount that's there until another is typed, with up to three *Recent amounts* to save by one tap. One bottle holds up to 12 oz or 360 ml: above that there's no Save, but "Up to 12 oz. Type 2.5 for 2½ oz."
- **What was assumed** is said, and that it's saved: "Saved with 4 oz of breast milk, as in the previous bottle. Is that right?" with *Yes, 4 oz of breast milk*. Changing it confirms it as well.
- **Each choice has its name above it:** "Change time to" for *10 min ago*, "Type" for *Wet*, *Dirty* and *Wet and dirty*, then "Poop color", "How much poop" or "How much pee", "Contents" and "Place". A wet diaper has no color. "Place" has the crib first, then where else the baby has slept, and never fewer than three, so that a single one doesn't look like the answer.
- What nobody noted takes no room. It's in one row of buttons, each with a plus: *How much pee*, *How Wren latched on*, *Other place*, *Note*. They open what there is to choose. *Rash or red skin* has its place right below "Type", for every diaper. It's noted by that tap, as is *Stored for later*.
- **At the foot:** who logged it and when, its edit history, one more of the same, and *Delete*. The button for one more says what it logs: *Log another 2½ oz bottle*, *Log another wet diaper*. It opens the new one's page, which says "Added: wet diaper, 2:10 pm" with *Undo*. What has a length doesn't offer it, because nobody has said when the second one was.
- **Done** is the main button on every entry's page, also while it still runs. It closes the page, and says "Changes saved" once Clover has them. A deleted entry has "Deleted" and *Restore* there, next to *Done*, whatever part of the page is in view. It can be restored for 30 days.
- In Blocks, the sheet has the colour of the block it belongs to.

### Two parents at once

- A change shows on the other open phone within 2 seconds. Nothing pops over what the person is doing.
- The receipt belongs to this phone. The other parent's entries appear in the picture, the tiles and the list only.
- **The same kind within 15 minutes from two phones:** keep both, and ask the second person once, in place of the receipt: "Logged twice? Ash also logged a wet diaper at 3:42 pm." *Merge into one* keeps the first and adds the details of the second. *Keep both*, or no answer, keeps both.
- **`conflict`:** in the slot "Ash also edited the wet diaper. Which version do you want to keep?" with *Keep Ash's* and *Keep mine*, and in Entry "Ash also edited this" shows both versions of what differs, with *Keep Ash's version* and *Keep my version*.
- Any parent can edit any entry. It then shows "Edited by Ash, 3:50 pm". Ending a sleep or a feed isn't an edit. If it wasn't whoever started it, the page says "Ended by Ash, 3:50 pm". The edit history says what changed: "Start 3:13 pm (was 3:10 pm)".

## Timers and handoff

**A timer is an entry with a start and no end,** stored on Clover. Phones only draw it, so closing the app, a flat battery or a restart loses nothing.

- Either parent can start, stop, switch or fix it, from any phone.
- One feed and one sleep can run at once for each child, and one pump. A bath, tummy time and the family's own things run beside them. Starting a feed during a sleep asks nothing; the receipt offers *End sleep*.
- **While running:** *End feed* and *Switch side* are in Today. Entry adds that it started, or ended, 5, 10 or 15 minutes earlier, and a tap on a time types it.
- **Ended by accident:** the receipt offers *Resume feed*, which reopens the same entry.
- **Forgotten:** after 1 hour for a feed or pump and 14 hours for a sleep, Today asks "Still feeding? Started 1 h ago." *Yes* keeps it quiet for 2 hours. *Set end time* opens the entry, where its end can be set and *Delete* is. Clover never ends a timer by itself.
- Elapsed time shows minutes, not seconds, counted by the clock from the start: at 12:43, a nap that began at 11:23 is 1 h 20 min, whatever the seconds say. The first minute lasts its 60 seconds.

**Handoff,** in More and in Family, tells the other parent what they need to take over. There's no rota and no total.

1. Robin opens it, can add a note, "3 oz of breast milk in the fridge.", and taps *Ask Ash to take over*.
2. If Ash's app is open, a note appears. If not, it waits. The sheet says which, and what Ash gets: "Ash will see your request on opening the app, with the last feed, diaper and sleep. No notification is sent", or "right away". After the tap it says "You asked Ash to take over" and "Ash hasn't answered yet". It stays a question until someone answers, because nobody should go to bed on a handoff that nobody has seen. Until then, *Ask Ash to take over* opens the same one again, and *Cancel handoff* says "Handoff canceled" with *Restore*. Words can still follow: only *Send note* sends them, and until then it says "Your note isn't sent yet". On Ash's phone Today says "Robin asked you to take over at 2:40 am: “There's a bottle in the fridge.”" until someone takes over, for a day at most.
3. Opened, it says "Robin asked you to take over". Under "Now" it reads, in order: last feed and side, last diaper, asleep or awake and since when, medicines in the past 24 hours, milk ready, pinned notes. Then Robin's note, under "Robin wrote at 2:40 am". The feed is the largest thing, and twins stand side by side. At night it leaves out the times of day, except of a medicine. It ends with *Take over*.
4. *Take over* leaves the page open and says "You took over from Robin at 2:40 am" on *Done*.
5. The flowers on the wall take Ash's colour for 4 seconds, and Robin's screen says "Ash took over". If Robin closed the sheet, Today says "Ash took over at 2:45 am" for two hours, at night too.

**While you were away** is a note without a tap from anyone: on the first open after 3 hours, when someone else has logged. A single thing is told as it is, "Ash logged a wet diaper at 12:51 pm", and opens its entry. Otherwise the page says in large letters how much was done, by whom and since when. Under that are the hours as a strip, with both ends and what its colours mean, then the newest 6 entries, then *Show all 10 entries*, then *Add several entries*. The note about the night opens the same page, called "Last night".

## Family

It begins with the last thing one parent said to the other, in the look's large letters, with what it is and whom it's from: "“Thanks for the 3 am feed” Heart from Ash, 12:36 pm", or "Ash asked you to take over". Until somebody accepts, a handoff is a question and never sounds like it's done. Yours says "You asked Ash to take over" and "Ash hasn't answered yet", with your note. For six hours after it was accepted it says who took over: "Ash took over at 2:20 pm", "You took over from Ash at 2:40 am". What Ash wrote with it stays for two days, because somebody still has to know where the bottle is: "“There's a bottle in the fridge” You took over from Ash at 2:40 am". A letter that nobody has opened stands before all of it, "Letter from Ash, not opened yet", and a heart is a "New heart" until this phone has shown it. Each of these ends with the arrow of a row, because a tap opens it. When there's nothing from the past two days, it says "Wren, 11 weeks".

- **The parents' flowers** stand under the words, the same ones as on the wall, with a light for Wren between them. "online" is under Ash's while Ash has Clover open.
- **Each button says what comes of it,** in a line under its name, so nobody has to try it to find out: "Send Ash a heart. Ash will see it in the app. The nursery lights glow for a moment.", "Ask Ash to take over. Ash also sees when the last feed, diaper and sleep were", "Write a letter. For Wren or Ash, to open on a later date", "Add milestone. Such as a first smile, for the baby book", "Add photo. It stays on this phone", "Add note. Saved in the Days tab, under today". At night a heart doesn't light the room, and it says that nobody is woken: "Ash will see it in the app. Ash's phone makes no sound."
- **The largest button,** *Send Ash a heart*, sends one in one tap. A small heart flies to Ash's flower, and it glows for 4 seconds. So do both flowers on the wall, in Ash's colour, and "Sent to Ash. The nursery lights glow in Ash's color for a moment." is only said if they do. *Add a message to this heart* can come after, and so can *Take back the heart*, which says "Heart taken back. Ash can't see it anymore". Only *Send message* sends a message: until then the page says "The heart is sent. Your message isn't sent yet.", and a page that's closed keeps the words on this phone for the next time. Whoever empties the field of a message that was sent finds *Remove message*. With two other parents, each of the two real flowers takes the colour of one.
- **What needs a second person isn't there without one.** A parent alone finds *Write a letter* in its place, and so does every family that is expecting.
- Under *Ask Ash to take over* are the letter, the milestone, the photo and the note, with *All letters* beside the child's name once there is one. Last come *Helplines* and, as long as a helper can use the app, *People and phones* with "Jo can use Clover until 6:00 pm". On a phone, also on its side, all of it is on one screen. Only on the smallest one does the page scroll.
- A tap on a flower or a name opens that person's page, and a tap on the child the family details. In Blocks the headings of the blocks do, "Wren" and "Robin", each with a small arrow.
- While Clover is paused, the ages and *Add milestone* stay away here too.
- **The page of a milestone or a photo** says who added it, beside *Edit* and *Delete*, and "Not synced" until Clover has it.

**A letter** is written on paper with nothing else on the screen. It begins with its greeting, "Dear Wren,", as text of its own, which follows whoever the letter is for. *Choose when it opens*, once there's more than the greeting, folds the paper into the writer's flower, petal by petal, and there it asks when it opens: "At an age", "On a date" or "Now", and "Tonight" for one to the other parent. *Save letter* says "Letter saved" once Clover has it, when it opens, and where it is: "In the baby book, month 3, and under Family, All letters". Whoever opens it later sees the petals turn back, and the paper comes out of the middle. While it waits, it says who can read it already: "You and Ash can read it before then".

- A saved letter has *Edit letter*, whose page ends with *Save letter*, and *Change when it opens* beside it. Whoever corrects a word doesn't have to choose the date again.
- A draft stays on the phone until the letter is saved, so a closed app loses nothing. The paper says so, "Draft saved on this phone", and Family then says *Continue letter*, "Draft saved on this phone", and the draft is the first of all letters.
- A letter for a birthday opens at 8 am. Until the birth, ages count from the due date.
- One for the next night feed is told in Today at night. All others wait for the morning.
- A letter to Ash stays a surprise. Ash's phone doesn't list it before it opens.

## More than one child

For twins, and for a newborn with an older one. Nothing may be logged for the wrong child, and if it was, one tap corrects it. A family with one child sees none of this: no switch, no name in a button, no new row.

**Today has a shelf for each child,** with all their buttons under their name. There is no child to choose first, so there's nothing to forget at 3 am.

| Look | How it holds two |
| --- | --- |
| **Hills, Bloom** | The picture and the sentence are about one of them. A tap on the head of a shelf, its name and facts, turns the picture to them in a third of a second, and so does anything logged there. *Show* stands on the shelf of whoever isn't in the picture |
| **Blocks** | Everything about each of them stands under their name, with their day beside it as a strip that also looks back. Nothing turns |

- **The shelves never trade places.** Child 1 is always on top, whoever is in the picture, because hands learn places.
- The feed button says what a tap does, "Breastfeed" and "Start left side", and the line above it when the last feed was, "Wren fed 1 h 15 min ago". Its accessible name says whose it is: "Wren: Breastfeed, start left side".
- The other side and a bottle stand beside it where there's room. On smaller phones they're one tap further: the receipt has *Right* and *Bottle* first.
- Under the feed button are the two kinds that the family chose in Settings, for everyone the same. Pumping and hearts are nobody's in particular, so they stand on a line above the shelves.
- While one of them feeds on the left, the other's button offers the right, and it does so for an hour afterwards.
- A shelf is open while its child is under one year old, or had a feed, a diaper or a sleep logged in the last three days. Anyone else stands on one line, "Wren 2 years", which opens More for them. With one open shelf, Today is the Today of one child with all of its buttons, plus that line.
- At night the picture gives up its height until every button is at least 66 px high. With three children on a phone under 640 px high, the page scrolls. On its side, the shelves scroll beside the picture.

**Receipts:** one for each child, and each names whose it is: "Wren: Breastfeed started". *Undo* removes only that one. *Same for Lark* logs the same for Lark, as an entry of Lark's own, and at the breast on the other side. It's there for feeds, diapers, sleep and waking, and for a bath, tummy time, a note and the family's own kinds without an amount, as long as Lark could have had it and hasn't. Never for medicine or temperature. With large text the page scrolls. In Blocks the receipt stays in sight then, at the bottom. In Hills and Bloom it stays above the shelves, because anywhere else it would cover a button.

**In an entry,** the first row is *Wren · Lark · Wren and Lark*, with three children *All 3*. One tap gives the entry to the other one, and says so under the names: "Moved to Wren · Saved", or "Now for Wren and Lark · Saved". If each has a feed or a sleep running, the two trade. The last one isn't there while something runs, nor at the breast, where each has a side. An entry for both that ends for one of them, such as a nap that one wakes up from, becomes two.

**A new entry** can be for both from the start, wherever a page asks whose it is: a note, solids, something in the past, and on *More* a bath, a walk or tummy time. The button then says it: *Save note for Wren and Lark*. Once that page is closed, the choice is over, so that nothing else is logged for both by mistake.

**Medicine and temperature** are only ever for one: "Medicine for Wren", with Wren's doses of the past 24 hours. What the other one had within the hour stands right above the button: "Lark had Infant Tylenol, 1.25 mL, 20 min ago".

**Numbers typed for one child stay theirs.** On the pages for medicine, temperature, and weight and length, turning to Lark begins without a number, and turning back finds Wren's again. The button names everything it saves and for whom: *Save 9 lb 4 oz for Wren and 8 lb 14 oz for Lark*. If something typed for the other one can't be saved as it is, that stands in its place: "Check what you entered for Wren".

**Everything else about a child** is about the one this phone looks at: More, Days, the Book, growth and the page for the doctor. Each has the same switch on top, and the name wherever somebody might print or show it. *What to expect* is about whoever is new, and *Parent support* about every baby at once. An entry for both stands in both days. Where entries mix, as in search, While you were away and a helper's own entries, the name stands with each. A phone remembers whom it looks at, and begins with the youngest.

**The family's own** stays the same whoever is chosen: the lights, the room, pumping, hearts, handoffs, people and settings. A note, a question for the doctor or a crying spell is about a child, as a feed is. What was saved before the second child came belongs to the first, whom Clover never names. The drawing of Clover has both names on its planter, if they fit.

**Family** is about all of them: "Wren and Lark, 11 weeks", counted since everyone was here. *Handoff* has the three facts of each side by side under their names, and says whose medicine that was. A letter is to one of them. A milestone or a photo can belong to both.

**The helper's page** holds everyone at once, each with their three facts and their buttons right under them. A button says whose it is to anyone who hears it. There's no switch, except for the few things that a helper logs less often.

**Two who look alike,** born within a month of each other, can have a line under their names. "How to tell them apart" asks for it, with "Green hat" as an example. At most 24 letters. It shows on the helper's page and wherever a child is chosen.

**Adding one:** in setup, with *Add twin* under the first name. The first one named is child 1, and both have the same birthday unless someone says otherwise. Later, *Add child* in Settings, Family asks for a name, and whether they're born. *Remove Max* is there for a day, as long as nothing was logged for them. It asks first ("Remove Max from Clover? Nothing has been logged for Max yet, so no entries are deleted."), and then says "Removed Max" with *Undo*. "Recently deleted" calls such a one "Max (child)". While a family expects two, Today names both.

They're never charted together, and nothing compares them.

## Days

The picture on top shows many days, and the sheet under it shows the one that's picked. It opens on today.

| Look | The picture | At once |
| --- | --- | --- |
| Hills | A ridge for each day, the newest in front, with lights where the feeds were. Turning the page walks back through them | 5 or 6 days on most phones |
| Bloom | A small flower for each day, with its date in the middle and its sleep around it, in a calendar that ends with this week | 5 weeks |
| Blocks | A strip for each day, the newest at the bottom, and the picked one is a block of its own | 5 or 6 days on most phones |

- **A key** under the month says what the marks are: "Awake · Feed" in Hills, "Feed · Sleep · Noon at the top" in Bloom, "Sleep · Feed" in Blocks. Beside it, under the arrows, stand the days in view: "Dec 16 to Dec 22". A calendar of weeks has its numbers instead, and very large text the days' own names.
- A day here is a family day. It runs from when the family's day starts to the same time on the next, so a night stays in one piece. The date says so: "Yesterday, Dec 21, 6 am to Dec 22, 6 am", and "Today, Dec 22, since 6 am". Between midnight and 6 am no day is called today or yesterday, because a single entry's "Yesterday, 2:47 am" goes by the calendar: the day that's still on is "Since Monday 6 am", and the one before it "Sunday". The hours stand where they were, also when the clocks change.
- The picture takes as many days as the screen has room for, 44 px each, and grows with the log: on the first day there's one. The log starts at the birth, or with the first entry, however long nothing was after it.
- Tap a day to pick it. The arrows, or a swipe, turn the page and pick the day at the same place on it. A swipe across the sheet goes to the day before or after. Once there are more than three pages, the month on top opens the phone's own calendar, to go straight to a day. With a keyboard: the arrow keys go to the day beside, Page Up and Page Down turn the page, and Home and End go to the first day and to today.
- **The sheet:** the day's name, its totals, each with its mark ("9 feeds: 17¾ oz in 5 bottles and 58 min in 4 breastfeeds · 8 diapers · Slept 14 h 31 min in total, longest sleep 3 h 32 min"), right below them the strip with the same marks, then today's averages more quietly, and its entries, newest first. *Add entry* is at the end of the list. Below today's, *Show daily averages* opens the page for the doctor, which has them all. Ounces are added up only when every bottle has its amount, and minutes only when every breastfeed was timed. The average leaves the ounces out for the same reason. Where two marks count as one feed, a line under the totals says why: "Feeds less than 30 min apart count as one".
- **Where the date changes, the list says so:** "Tuesday, Dec 22, midnight to 6 am" stands above the end of the night, and "Monday, Dec 21, 6 am to midnight" above the rest. Today's list ends with *Show last night, until 6 am*, which goes to the day before. At 3 at night it's *Show the night before, until Monday 6 am*.
- **With twins,** the child's name stays in sight beside the date, and under the picture stands the other one's name with the same totals, sleep too. What was noted for both says so in each one's list and in the search: "Wren and Lark".
- **In the list,** each line has a small arrow, because a tap opens it, to edit or delete. A sleep is a band as high as it was long, a feed has a dot, a diaper is quiet, and a note or a milestone stands in large letters. Once more than one person logs, every line says who it was, in the same place: "by you", "by Ash". A breastfeed says that it is one: "Breastfed 20 min, left then right". A bottle says what was in it, if somebody said so: "2½ oz bottle, formula". A feed that began within 30 minutes of the one before is "counted as one feed with the 1:47 pm bottle, 5 oz together", and two bottles in the same minute are "2 bottles at 1:47 pm, 6 oz together", so nobody believes that one was taken out. What nobody marked says so: "Diaper, not marked wet or dirty". What's still going says it too: "Asleep, 1 h 20 min so far", "Crying, 1 min so far".
- **Hearts and handoffs** stand in the list of the day they were sent, with their words, and a tap opens them: "Heart to Ash", "You asked Ash to take over, no answer yet", "Handoff from Ash, accepted at 9:20 am". They have no part in any total.
- **Under the strip** is a room lane: temperature and CO₂ as two thin lines on the same hours, and a gap where a reading is missing. CO₂ says from where on the air is stuffy, as the Room page does: "CO₂ 460 to 1,090 ppm, stuffy above 1,200". Without readings it says "No room data". Nothing links the two.
- **Search,** top right, is the diary: it opens with every note, milestone, visit and letter, and the hearts and photos with words, month by month, before anyone types. It also finds names, foods, medicines and handoffs, with a chip for each kind in use, and "pediatrician" finds what's about the doctor. A letter that waits says whom it's for and when it opens, and what's inside somebody else's can't be found before. Where a kind is still chosen, it says "No results in 'Weight and length'", with *Search everything*. A dose and a temperature have their time. A daily vitamin stands once in each month, with *Show 21 earlier entries like this*. Whoever typed something reads under the results what it finds and where the rest is: "The search finds notes, milestones, letters, photos, hearts, handoffs, visits, foods, medicine, temperatures and weights. To see feeds, diapers and sleep, close the search and tap a day." Each line ends with an arrow, as in a day's list: a tap goes to its day and shows it there, or opens the letter or the photo, and Back returns to the search.
- ***Show deleted entries from all days,*** at the end of each day and of the search, opens *Recently deleted*. The page of a deleted entry says how to get there: "You can restore it for 30 days: open Days, scroll down and tap 'Show deleted entries from all days'." What was still running when it was deleted says when it started, not how long it would have been by now.
- **An empty day** is flat land, a bare date in the calendar or an empty strip, and the sheet says "Nothing logged on this day". It has no button that adds a drawing of the day to the baby book. There's no best day.
- **On its side,** a phone has the picture on the left and the picked day on the right.

### For the doctor

It opens from More. It's one screen and one printed page (A4 or US Letter).

1. **"Questions to ask",** large, the oldest first, under a line that says when to tap one and what that does: "After you've asked the doctor a question, tap it to cross it out. It stays in the Days tab as 'Asked the doctor'." A tap crosses it out, with "Asked. Tap again to put it back." under it. It leaves the list when the page is closed, and Days and the search have it as "Asked the doctor: Is the red skin a diaper rash?" With two children, one that's about both of them says so: "About Wren and Lark". The field *New question* is below them, with *Add question* under it as soon as something is typed, and any note can be marked as a *Question for the doctor*.
2. **The numbers:** a day on average over the last 3 and 7 days for feeds, the milk by bottle and by tube, each for itself, wet and dirty diapers, plus longest sleep, and beside them the last 24 hours. Where some of those days weren't logged, the column says how many were: "6 logged".
   - Only whole days count, so not today and not the day the log began. A day without a feed on the log isn't counted, nor one without a diaper, and a footnote says so: nobody wrote it down, which isn't the same as none. A family that never logs one of the two keeps its days.
   - A feed that began within 30 minutes of the end of the one before, such as a top-up, is part of it, with a footnote: "2 feeds started less than 30 minutes after another feed ended. Feeds that close count as one."
   - Footnotes: "3 bottles were logged without an amount. For 2 of them, the amount of the bottle before is used. The other isn't in the total.", "4 diapers weren't marked wet or dirty". A tap on one shows those entries, each with its day and time, and leads on to where the amount or the kind is added. Days that don't count are named: "Dec 19 and Dec 20 have no diapers logged, so they aren't counted".
3. **Show entries since** a date the parent chooses ("Visit on Dec 22", or "7 days ago"): crying, medicines and temperatures as written, weights and lengths. How long somebody cried is the same number as in Days. A medicine given more than six times shows how often and from when to when, and nothing is added up. A row that stands for several entries, such as "14 times", opens a list of them, each with its day and time. The day of the visit counts from its midnight, because a visit is logged after it was, and what happened that day would be missing. Where nothing was logged since, a line says since when: "No medicine or temperature logged since the visit on Dec 22. '7 days ago' shows earlier entries." *Weight and length* is always there, because it has the button that adds them without a visit, and *Growth*, "Every weight, length and head size, with a graph". A percentile stands beside what it's of: "10 lb 13 oz (38th percentile), length 22.5 in". Before a first visit with nothing logged there's nothing to choose.
4. **The last visit:** its notes, and a tap opens it.
5. ***Add visit results,*** after the visit: weight and length, "Notes", "Next visit", "Doctor's name" and "Date of this visit". The number pad is there from the start, so nothing moves when somebody taps a number. "Next visit" begins with the appointment that's still to come, so saving today's visit doesn't lose it, and emptying the field removes it. With twins each keeps what was typed for them when somebody turns to the other, and the button says whom it saves for: *Save visits for Wren and Lark*. The notes are kept word for word. *Undo* right after saving takes back all of it, the visit and what was measured there. An older one is "Visit on Dec 4". Where something was measured, there are two buttons: *Delete visit only*, which says where the rest stays ("The measurements stay in 'For the doctor', under 'Growth'"), and *Delete visit and measurements*, which names them. The receipt says which it was: "Doctor's visit deleted / Measurements still saved: 10 lb 13 oz", or "Measurements deleted too".

On paper, in the look's own letters but black on white, an ordinary visit takes one page with lines to write on. More than that goes on to further pages, because nothing is left out.

There is no list of recommended visits, and never "overdue".

## The helper's page

One page in the phone's look, 20 px body text, no tabs, in the order someone wonders who is alone with the baby and has never seen this app. It works from `now`, `doses`, `shift` and `live`: `shift` also tells this phone whose it is, the country and the quiet hours, because a helper can't read the settings. It never says when something is likely next: how long ago it was, large, answers that without a guess.

1. **"Today",** then last feed, last diaper, and asleep or awake, as three facts to read across a room, each with its time and how long ago that was. A fact stays out if nobody logged it and this helper can't. After two hours, a feed that nobody stopped counts as one that was.

   | Look | The three facts |
   | --- | --- |
   | **Hills** | Three ridges. On each, a light stands where it last happened, and the crest is lit from there to now, so a longer line is a longer time. The third lies flat while the baby sleeps |
   | **Bloom** | A clover with three leaves. A leaf is deep when its thing has just happened, and pales with the hours. Very large text gets three cards in the leaves' colors |
   | **Blocks** | Three stripes, with the number on one side and its buttons on the other |

2. **The same buttons,** with only what the family allows. Each says all of what it logs, such as "Log wet diaper". A helper can also stop a feed or a sleep that a parent started, if they may log that kind. The slot above says the baby's name and age, and the room.
3. **"Notes from Robin and Ash":** the sheet below begins with this title, and it shows on the first screen of every phone. "You can use this app until 6:00 pm today" stands right under it.
4. **The family's own text,** starting with the one about sleep. Until they write one, a part of its own called "Sleep" says it, with its source: "On their back, in their own crib or bassinet, on a firm, flat mattress. Nothing else in it besides a fitted sheet: no blankets, pillows, toys or bumper pads." `[REVIEW]` If they may log notes, *Write a note to the parents* stands under it. That page says before anything is sent who reads it: "The parents see it on the Today screen of their app, as a note from Jo. Other helpers can't read it." Then *Send note*, and "Note sent to the parents".
5. **Phone numbers:** *Call Robin*, *Call Wren's doctor* and the after-hours line under the family's name for it, below "If the doctor asks: Wren is 11 weeks old, born on October 5, 2026". *When to call the doctor* stands above them: a page with every sign, from the same sources as the cards `[REVIEW]`. Two buttons for the parents also stay at the bottom, wherever someone is on the page.
6. **Medicine,** if they may log it: the last doses first, exactly as for parents.
7. **What you logged,** to edit or delete for 24 hours, each with its note below it: "Asleep since 2:12 pm", "Slept 1 h 20 min, until 12:43 pm", "Lark: wet and dirty diaper, a lot".
8. **At the end:** the look, larger text and *Night mode*, with a line that says it also turns on by itself at night.

In the last half hour the slot says "You can use this app until 6:00 pm. The notes and phone numbers stay on this phone.", as far as there's room, and the line under the notes' title is complete: "You can use this app until 6:00 pm today. After that, these notes, the phone numbers and “When to call the doctor” stay on this phone for 24 hours." *Notes* is ticked at first, like feeds, diapers and sleep. *Your own types* is a choice of its own, if the family has some. The parent's page says what they always see (the temperature and air in the room, the phone numbers for helpers, the care notes, and the last feed, diaper, sleep and medicine) and what they never do (letters, photos and your notes, or with *Notes* ticked, notes that somebody else wrote). They can't see the Book, letters, notes between parents, past days, growth, people or settings, and nothing hints at them: a link to one of those shows only their page.

## Room and lights

### Room

1. **What the room is like,** as the title of the sheet. It begins with "Room", so nobody takes it for the weather.

   | State | Title | Below it |
   | --- | --- | --- |
   | Fine | "Room 71 °F / Fresh air" | |
   | Outside the band | "Room 75 °F / Above your limit", or "Room 64 °F / Below your limit". A helper reads "the family's limit" | Above it, how to check whether the baby is too warm |
   | `stuffy` | "Room 71 °F / Stuffy", or outside the band as well "Stuffy and warm" | "CO₂ is high. Open a window or a door." |
   | Sure of the temperature, but not of the CO₂ | "Room 71 °F". It never says "fresh" without knowing | |
   | `reduced` | "Room about 71 °F / Fresh air" | "Readings may be less accurate right now" |
   | `warming` | "Air sensor warming up" | "This takes less than a minute" |
   | Older than 2 minutes | "Room 71 °F at 2:51 pm" | "No newer reading yet" |
   | No reading for 30 minutes | "Air sensor not responding" | "Last reading 1:09 pm. Restart the box in Settings, under Clover box." |
   | Clover is offline | "The Clover box is offline" | "Last reading: 71 °F at 1:25 pm" |
   | Built without the sensor | The sheet is the lights. Without those either, it's "No air sensor or lights connected" | "If your Clover box has them, check their plugs inside it". For a family that doesn't use its box's lights it's only about the sensor |

2. **Now:** temperature, humidity and CO₂ as three figures. The CO₂ says what it means: "fresh" or "stuffy".
3. **The last day:** one graph at a time, 180 px tall, chosen by those three figures, with its name, its lowest and highest and what it's compared with above it: "Temperature, last 24 hours", "Lowest 68 °F, highest 72 °F" and "Your limits: 68 to 72 °F", with *Change* for parents, which opens [Room sensor](#settings). It opens with the temperature, or with the CO₂ when the room is stuffy. The family's band is a quiet tint. Missing data is a gap, never a line drawn across. A new box's graph says where it begins, "First reading 2:02 pm" or in the week "First reading Sat", and before that "No readings yet". On a short screen the graph gives way before the words do.
   - **Each look draws it as its own thing,** from the same numbers at the same places. Hills has a land under the sky of every hour, with the three days before as the ridges behind it ("Behind it: the 3 days before"). Bloom has an edge cut into the sheet's own paper, with the wall in that hour's light behind it. Blocks has a block for each hour, from its lowest to its highest. At night, all of them are embers.
   - **A finger reads along it,** and so do a mouse and the arrow keys. The time stands above the finger, the three figures show what was read then, and the title says it too: "Room 70 °F / at 2:55 am". When the finger lifts, the marker goes home to now.
   - **Week and year** sit behind *Show week*. The year starts with Clover's first day, but at least four weeks ago, so it's never an empty picture, and is called "Temperature since Dec 9" then. Its lowest and highest are "Daily averages". *Show as numbers* has the same as a table, for each of the three.
4. **The lights,** always in sight at the foot: both flowers as they are now. A tap or a drag works there too, and the rest of the strip opens their own sheet.
5. Always there: "Clover doesn't detect smoke, carbon monoxide or gas". It's in sight on a 390×664 screen in every state above, and a short scroll away at 320×568. Without the sensor there's nothing about the air here, so this isn't here either. [Setup](#setup-and-joining) has said it.

- Clover works out `stuffy`: CO₂ above 1,200 ppm for 10 minutes, until below 1,000. Those are comfort levels, not health limits. By day, the corner of Today says "Stuffy" too. At night it doesn't.
- No red, score, exclamation mark or notification.
- Temperature is compared with the band the family chose. Until they choose, it's the one suggested where they live, and the sheet calls it that, "The suggested limits: 68 to 72 °F" in place of "Your range: 68 to 72 °F": UK 16–20 °C, US 68–72 °F, elsewhere 18–22 °C `[REVIEW]`: the UK's comes from the NHS, and the US one is only common advice, because the AAP gives no number. How to check is always on the sheet: "To check Wren, feel their chest or the back of their neck." `[REVIEW]` Outside the band it moves up, right under the title. What people read decides whether it's outside: 22.3 °C and a band up to 22.2 are both 72 °F.
- Humidity has a suggested band of 30–50 %.
- VOC shows change only: "Air quality changed at 4:10 pm. Paint, cleaning or cooking can cause this." Never "fresh", and never a health word. NOx says nothing here. Both numbers are in *Technical details*.

### Light controls

The lights have a sheet of their own, "Clover box lights", because a drag on a flower and a sheet that scrolls would fight. Below its title is what they do now, and for how long if nothing else ends it: "Both on at 40% brightness until you turn them off", "Left at 40% brightness, right off", "Night light at 16% brightness until you turn it off". The night light adds "To have it on every night, go to Settings" as long as it isn't set to. It's dusk around them at any hour, so their light can be seen, and dark at night.

- Two flowers drawn large, in the colour and at the brightness of the real ones: the round one on the left and the pointed one on the right, as on the box. While one is off, it's pale. They aren't in the parents' colours, because a light isn't about a person. Drag up and down on one for brightness, or tap to switch it. *Brightness* beneath does the same as a slider. *Change* says which of them the rest is for: *Both* is the default, unless they're set differently already. A build with one plate shows one flower.
- **Each look lights them as its own thing.** In Hills they're lanterns above a dark ridge, and the brighter they are, the fewer stars there are. In Bloom they're lit paper in front of the wall. In Blocks they fill with light from the bottom, up to their level.
- Below that is the scene: *Off*, *On* (`steady`), *Night light* (`night`) or *Fade in and out* (`breathing`), which isn't called breathing because that means something else beside a baby. While they fade on the wall they fade on screen too, except at night. Colour is candle, honey or amber, or a parent's own: "Warm white", "Robin's color". A helper reads what color it is, "Orange". The one that's marked is the one the lights have or will come on with. At night that's the night light's. No colour wheel.
- "Turn off in" has *15 min*, *30 min* and *1 h*. The chosen one counts down, and a second tap cancels it.
- When a limit holds them down, it says the level they really come to (`showing`), and then when or why: "Both on at 22% brightness, 40% after quiet hours end at 6:30 am, if the room isn't dark then", "40% when the room isn't dark", "not 100%, because of the Clover box's power limit" (`cap`), "not 100%, because the charger is weak" (`supply`). If the two are set differently, it's "brighter" in place of the number.
- **When a feed turned a flower on,** it says "The right light is on for this feed. It turns on by itself during feeds.", with *Turn off for this feed* and, for parents, *Turn off for all feeds*, which is the switch in Settings. Clover lights a flower for a feed whenever it's off. So during a feed, off is a light that's too weak to be seen (`night` with the colour `[1, 0, 0, 0]`), for as long as Clover would light it. The app shows and calls it off, and turns it off for good a few seconds after the feed. This goes for every way to turn one off.
- The screen changes at once, then settles on what Clover reports. If they differ, Clover is right.
  - While a finger is on a flower, only the finger moves it. What the other phone does shows when it lifts.
  - One request at a time, with 150 ms of rest after each answer, and only the newest wish is sent. What Clover pushed in the meantime may be from before, so it's asked again once everything is quiet.
  - After 1.5 s it says "Connecting to the Clover box…". If it fails, the flower goes back and "The lights didn't change. Try again." shows for 6 s. A light isn't an entry, so nothing waits to be sent later.
  - While Clover is offline, the controls are off and it says "The Clover box is offline. You can change the lights when it's back online."

**What the flowers do by themselves:**

| When | The flowers | Who does it |
| --- | --- | --- |
| Quiet hours, with `nightLight` on | Warm white at the family's level | Clover |
| A feed is running, with `feedingGlow` on | The flower for the side in use glows dimly in amber, if it's off. A bottle or a tube would use both, but in the app those are one tap and never run | Clover |
| A heart, or a handoff that's sent or accepted | Both take the colour of whoever gets it for 4 s, or each that of one of two. Never at night | The phone it happens on, with `lights/cue` |
| Choosing a flower, in setup or Settings | The left flower takes the colour | The phone |
| Adding the birth date | Both rise to 25 % in amber for 8 s. Never at night | The phone |

The first two settings start off. The flowers never flash, never react to the air, and never signal a problem with the baby. The colours for Clover's own [status](firmware.md#service-button-and-status) are separate.

## Insights

An insight is a fact from this family's own log, with how much it rests on.

| Insight | Where | Rule |
| --- | --- | --- |
| Time between feeds | Days | Median of the last 24 h, from start to start. Needs 3 gaps. Joins top-ups within 30 min and ignores gaps over 8 h. "Fed about every 2 h 40 min in the last 24 hours" |
| Sleep | Days, in the totals, and the longest on the page for the doctor | "Slept 14 h 31 min in total, longest sleep 3 h 32 min", and only of what was logged. A sleep belongs to the day it started on, so the list adds up to the same |
| 7-day average | Days, on today's page, by day | "Average per day, last 7 days: 9.1 feeds, 3.5 oz by bottle", or "5 of the last 7 days". Whole days only, so without today, from three logged days on. The same numbers as on the page for the doctor |
| 3- and 7-day averages of everything | The page for the doctor | With the number of logged days |
| What's new | The month's page | Counts and first foods, no rise or fall |

- Always say *logged*. A gap is "No entries", never "missed".
- How many feeds other days had by this hour isn't said. Next to today's number it would read like being behind.
- Insights live where someone went looking. They never pop up and never follow a save, and at night Days leaves out the time between feeds and the average.
- No arrows, percentages of change, ranks, best days, or colours for good and bad.

**Never worked out, shown or implied:**

1. Medicine doses, the next dose, or whether a dose is safe
2. Whether a temperature is a fever, or whether to worry less
3. Whether the baby is getting enough milk
4. Alerts about too few or too many of anything
5. Predicted naps, wake windows, bedtimes or feeds
6. Late or missed milestones
7. Mood, depression or coping scores for a parent
8. Whether a sleep is safe, how the baby breathes, or the risk of SIDS
9. The baby's own temperature or comfort from the room
10. Health claims from CO₂, VOC or NOx
11. A cause from diaper colour
12. Cause and effect between the room and sleep
13. Comparison with other babies, or between twins
14. Which parent did more

**Helplines,** in Family, lists helplines by country and is never prompted by what was logged. Every number must be checked before each release.

- US: National Maternal Mental Health Hotline 1-833-852-6262, 988, Postpartum Support International 1-800-944-4773
- UK: Samaritans 116 123, Cry-sis 0800 448 0737, NHS 111
- Each says who answers, when, and what it costs, where its page says so.
- Anywhere else: [findahelpline.com](https://findahelpline.com), which lists them by country

**Parent support,** in More, opens a plain page with no logging `[REVIEW]`. US: "If you need a break:" and then three numbered steps, "Lay Wren face up in an empty crib. Leave the room. Take a break for 10 to 15 minutes, even if Wren cries." The call buttons are there from the start: the other parent, the doctor, a helpline. Below them, whom to call if somebody might get hurt, and "Never shake a baby, even when you're very upset or angry." Nothing is recorded. Without a number for the other parent or the doctor, *Add phone numbers* is at the end.

## Growth

*For the doctor* leads to it. *Add weight and length* in More opens the page to add one.

- Weight, length and head, entered with a number pad in the family's units. Pounds and ounces are two fields. A length or head beyond what Clover keeps, as when the point was left out, says how far it goes: "Up to 78.7 in".
- "Measured *At the doctor*, *At home*" is one row, and *Today*, *Yesterday* and *Another day* the next. On a phone of 390 × 664 the numbers, the digits and both of them are in sight above *Save*.
- One plain graph for each: the family's own points joined by a line, drawn in the look's own way. In Hills and Bloom it bends, but never past a point. A small change never fills it. No reference curves, bands, averages, arrows or projections. **No WHO percentiles:** their licence is uncertain for a free project, and the data can't be released under MIT.
- Home and visit weights have different marks and separate lines, because scales differ. The key under the graph says what it shows: "Weight by age", "At the doctor", "At home". It's on paper too, in the printed Book.
- A tap on a point, or the arrow keys, puts its number above the graph, with "At 10 weeks, Dec 18, at home". *Show all measurements* opens any of them, to edit or delete it.
- "Weight percentile from your doctor" is optional text beside the point. With several measures it's of the first one, and it stands only with that one.
- Under 14 days, the graph waits for 3 weights, and the list says "Babies often lose some weight in the first days after birth. At the first checkup, the doctor weighs Wren to see if Wren is getting enough milk." In the UK it's a midwife or health visitor who helps. `[REVIEW]`
- Clover never asks for a weight.

## The Book

A page for each month, newest first, in the large letters of the phone's look. It's made like a printed book: one strong picture on each page, and quiet paper under it. A page has one button, at its end. Its name with the arrow leads to the same place, and so does a tap anywhere on it. Only a photo opens by itself. Only parents see it.

**The cover** is cloth in the look's colour, with Wren's name, "Born October 5, 2026", and the words the parents wrote for it (up to 400 characters), or a quiet "Add words to the cover". Their first whole day is stamped into the cloth as a line, a flower or a strip, and under the cover stands what it is and how to read it: "The line on the cover is the first whole day you logged, 6 am to 6 am. High is awake, and dots are feeds." Then there are two buttons, *Add note, photo or letter* and *Edit cover or print book*. With twins every page names the child: "Wren, month 3".

**A month's page,** starting on the day of the month Wren was born. It's called "Month 3", because a month of the calendar would be only a part of it. Where a month is too short, its last day stands for the rest. After a birth in the small hours, before the family's day begins, the first page also has what was saved on the day before.

1. The picture: every day of the month in this phone's look, with the month's name, its dates and a key: "Each row of hills is a day", with the marks for "Awake" and "Feed"
2. The family's note for the month, up to 2,000 characters, and "Written by Robin" if there are two parents. Once the month is over, a ruled line stands there until they write one: "Add a note for month 3". If both parents write one at the same time, both stay
3. Milestones, newest first
4. Letters written that month, so that whoever saves one finds it there at once. One that waits says when it opens, "Letter to Wren: From Robin, opens October 5, 2044", and isn't printed before. A letter is in the Book of the child it names, also by a name they had before. What the parents write to each other never is, nor a letter to a name that nobody can place
5. Drawings of single days, each with its date and hours: "Drawing of December 18, 6 am to 6 am". Bloom writes "noon" and "midnight" on the flower, because it goes around once a day, and the one on Today twice
6. Up to 6 photos on this phone, first of all those with words under them, and "1 more photo on Robin's phone". A photo that was added to a milestone stands for it, with its title
7. "9 baths, 23 walks and 2 new foods in month 3: pear and oats". Counts of joyful things only, never feeds, sleep or diapers. A family can track anything, also something hard, so only what's surely a joy is counted: a walk, a story, a swim, the beach

**The pictures** are drawn from what was really logged, as in Today and Days. Each has to be good enough to hang on a wall:

| Look | A month | The first year |
| --- | --- | --- |
| Hills | A range with a ridge for each day, the newest in front, and a light for each feed. Each month has a sky of its own, so that a year of them goes from before dawn to night | One range of 365 ridges under an evening sky |
| Bloom | A bouquet with a flower for each day. Each month has its own colour | A flower for each day, opening in rings from the first month out |
| Blocks | A strip for each day, with the number of the month printed over them | 365 strips under a 1 |

A day without a feed or a sleep is left out. The key is on each month and at the foot of each poster, for whoever wasn't there. A month without anything says "Nothing here yet" and has the button *Add note, photo or milestone*. A letter is dated today, so only this month has it. On the sheet of a month, of the first year or of a saved day, *Show this month in Days* leads to the same days in words. For the day on the cover, *Edit cover or print book* has *Show the first full day in Days*.

| Keepsake | What it is |
| --- | --- |
| **Milestones** | A title (up to 6 chips that suit the age, or your own words), a date, a time if known, a note, one photo. Never a checklist: a chip that was used is gone, and nothing is ticked off |
| **Letters** | [To Wren or to each other](#family), up to 2,000 characters. Opens on a date, at an age, tonight, or right away. Anyone in the family can open one for a child early. One for the other parent is hidden from them until it opens |
| **Hearts** | One tap in Family, with an optional message of 80 characters. The other parent's flower warms. Old ones are never dropped: the sheet of a new one shows them |
| **Drawing of a day** | Any day's sleep and feeds, drawn as in Days, with up to 100 characters of words under it, or without |
| **On this day** | At most one note a day, one, two, three or six months later and every year: a milestone, the drawing of a day or a letter to a child. Never a care entry |
| **First year** | Every day of it on one sheet, to print and hang up. Where days without entries are left out, the key says so: "Each row of hills is a day with feeds or sleep". It has a page of its own once the year is over |
| **Printed Book** | Cover, birth page, the months, growth, photos, blank lines, a page for signatures. On the family's own printer, for the paper their country uses: "For US Letter paper". Before that it says what's in it, "every month with up to 6 photos from this phone" |

**When a month closes,** the Book opens at its page, once on each phone and for up to 14 days: the ninth [signature moment](#signature-moments). Under its picture it says why, "Month 3 is over. Add a note?", with *Add note* and *Not now*. It doesn't happen at night or while Clover is paused. Each twin's month closes by itself. It isn't asked again, and the next time the page has its ruled line like any other.

| When | What the Book shows |
| --- | --- |
| Still expecting, or no birth date | The cover, and "The baby book starts on the birth date" |
| The first days, or a month that isn't over | One page with the days there are, and "Since December 5, 2026" |
| A month from before Clover | Its name, and whatever was kept in it |
| Something kept from before the birth | A last page, "Before birth" |
| Ages and milestones are hidden | No cover and no page: "The baby book is hidden. Robin hid it together with ages and milestones, on all phones. Nothing is deleted." A parent can tap *Show again on all phones* |
| Nothing was put in it yet | Under the cover: "Photos, letters and milestones you save appear here, with a drawing of each month" |
| Clover is offline | What the phone has, and "The Clover box is offline. Some entries may be missing." |
| Twins | The Book of the child this phone shows, with nothing of the other's in it |

**Its sheets,** each of which can be linked to:

| Address | What it is |
| --- | --- |
| `cover` | The words on the cover, and the way to the first year and the printed Book |
| `month/3`, `month/3/line` | A page to work on, or straight to its note: the picture, the note, *Milestone*, *Photo*, *Letter* and *Drawing of a day* under "Add to the baby book", and what's in it. A month without a drawing says why: "Clover draws each month from its feeds and sleep. None were logged in month 2.". `month/0` is the time before the birth |
| `poster/3`, `poster/year`, `poster/2026-12-18` | A month, the first year or a single day as a drawing to save or print |
| `keep/2026-12-18` | *Add to the baby book* or *Remove from the baby book*, and the words under the drawing. The line after a tap says the same: "Added to the baby book" or "Removed from the baby book", with "Drawing of December 18", because the day itself stays in Days. "Drawn from the day's sleep and feeds" says what it is, because a "picture" was taken for a photo. From the end of the day's page in Days, *Add a drawing of this day to the baby book*, or from a month's page |
| `printed` | The printed Book |

Its fields have no button, because what's typed saves itself. The line under each says so while somebody types, "Saved when you close this page", and then "Saved" once Clover has it. The line has its room from the start, so nothing under it moves.

**Saving and printing.** A poster is made at 300 dots to the inch for the paper of the family's country, always in the colours of the day. It says whose it is, from when to when, and how to read it: "Wren, December 5 to December 22, 2026. Each row is a day. Long blocks are sleep, and short ones are feeds." A month that isn't over ends there with the last day in its picture.

- A plain HTTP page has no share sheet. *Save drawing* downloads the file. An app on an iPhone's Home Screen can't do that, so the button isn't there. On an iPhone the sheet also says "To save it to your photos, press and hold the drawing".
- *Print* opens the phone's own print dialog. For the printed Book, the iPhone's Home Screen app adds "If no printer is listed, open Clover in Safari and print from there".
- A printed page is 182 mm wide, and at most 264 mm high on A4 and 240 mm on Letter. Safari enlarges every page to the width of the paper, so less fits on Letter than its size suggests.
- No picture, letter or graph is cut in half. This is checked in Chrome and in the Mac's own WebKit.
- Saving and printing from a real phone are `[UNTESTED]`.

**Speed.** Two years are about 23,000 entries. A month is read from the phone when its page comes near, counted, and let go. Its picture is drawn out of sight a few days at a time, and only the pictures near the screen are kept.

**Photos stay on the phone that added them,** resized to 1,600 px with the location removed. The page says so where a photo is added: "Ash can't see them until you share them". A photo is dated by the time inside its file, so it lands on the month it was taken in. A deleted one leaves the phone after 30 days. The other parent's phone shows "Photo on Robin's phone". *Share photos with Ash* saves them as a file to send by hand, all of them or only those "not shared yet", and says what comes next: "Send it to Ash now". On Ash's phone the same page has *Add photos from a file*. At night a photo is seen as if by the look's own small light, and on a red night in red alone.

## Settings

The last page of a notebook: small printed words, and what the family chose in large letters on dotted lines. The first page already answers: "Robin, Ash and Jo", "Everything except solids", "Quiet hours 10 pm to 6:30 am". Most people never open a line. A dotted line is a blank, and it's filled in where it stands. What's neither plain from its name nor from its value has a line below it that says what it changes: "Entries before this time are listed under the day before".

| Row | Holds |
| --- | --- |
| **Family details** | Names, birthdays, due date, *Wren isn't born yet* for the first four weeks, country, day start, contacts, care notes. Last: *Hide age, milestones and baby book* |
| **People and phones** | Who is in, *Invite a helper*, what a helper can log and when their access ends, *Remove phone*, *Add a phone for Ash* once Ash has none, and *Connect other apps and devices*: [keys](connect.md#a-key-for-each-thing) for Siri, stickers and Home Assistant |
| **What to track** | How the baby is fed, the two buttons below the feed button on Today, and what More shows. What's off has a dotted line and says "Off": that hides its totals and keeps its entries. A family can add up to six things of its own: only the time, how long, or how many of something |
| **Lights and quiet hours** | Quiet hours, *Night light* and its brightness, *Light during feeds*, *I don't use the lights* |
| **Room sensor** | The temperatures the family wants, the temperature on another thermometer, height above sea level |
| **Units** | Tapped where they stand: "ounces, pounds, inches and °F" |
| **Appearance** | Hills, Bloom or Blocks, night colour, the hand you tap with, text size, time format, and your flower |
| **Clover box** | "The Clover box is working", or the most important problem with what it means for the entries and what to do, such as "The Clover box has low power" and "Entries are still saved. Try another charger or cable." Numbers sit behind *Technical details* |
| **Your data** | What's stored where, *Download backup*, *Download spreadsheet*, *Recently deleted*, *Restore from a backup*, *Reset the Clover box* |

Everything a family sets is "Same on all phones", except the look, night colour, hand, text size and clock. Those belong to the phone, so they're on a panel of their own, in the look's colours: "Only on this phone".

**A change is kept at once,** without a button. Each page says so in the same words, "Changes are saved automatically", and "Saved" lies over the bottom of the page for a moment once Clover has it, so nothing moves under the finger. If Clover turns it down, the old value comes back with "Not saved." and *Try again*. While Clover is offline, what the family shares waits on the phone as "Not synced yet". What only Clover can change (who's in, keys, quiet hours, lights) has no dots then, and one line says "The Clover box is offline. You can change this when it's back online."

**Two phones at once** keep both changes. Only if they changed the same thing does the later one count. What's taken out of a list leaves "Removed Bottles" and *Undo* in its place. A phone number isn't access, so there it's "Removed Jo's number. Jo still has access to Clover." Only two pages have *Save*: something new to track, which says "Type a name first" if there's none, and a new key.

**Removing a phone** is a step of its own that says what stays and what goes: "If you remove it, Ash can't open Clover on that phone. The entries already on it stay there. Entries by Ash are kept." The last parent's phone says "The last parent's phone can't be removed" instead of having a button. A flower is lit while that person has Clover open. Whoever wasn't here since the box last started is "Not online since 2:36 pm".

**Connect other apps and devices** has a page for each of them, and a line that says what it's for, what it does and what it takes: "Log by voice", *Siri*, "Say “Hey Siri, wet diaper”. You build the shortcut for it yourself, in 7 steps." The page says before it starts that the steps have terms such as URL and JSON, that they're for someone who is at ease with such apps, and that nothing in Clover needs it. *Home Assistant* ("Smart home") and *Another app or script* ("Your own program") stand below. Each page has the ticks that most families need. Ticking a feed or sleep ticks *Latest entries* as well, because stopping one means knowing what's going on. Below them it says what a key hears: with more than one child their names, and medicines by name, but no notes and not who logged something. What a key logs is from whoever made it. Home Assistant's is from nobody, because it can't know who pressed the button. *Set up Siri* makes the key and goes on with the steps in Shortcuts, with a button to copy each thing that's pasted, and a list of what else can be said and what that logs. They try the first thing that the key may log, and for one that only reads they ask when the last feed was. Siri and stickers are only offered what Clover has a word for, so no medicine or temperature. `feed` isn't there where a family feeds by bottle, because each time it would log one. The key stays in these steps until the app is closed on this phone. After that they say "This key can't be shown again", with *Create a new key*. Until its first use it says "Not set up yet", and it doesn't count as connected. For a program there's *Create key*: "Copy the key now. It can't be shown again after you close this page." *Remove access* ends it. They're the steps of [Clover and your other things](connect.md), and a test keeps the two alike.

**Lights and quiet hours** says that quiet hours dim the lights but don't turn them off. *Lights now* is where they're turned off, and only a smart home app such as Home Assistant can do that at the same time every day. *Light during feeds* isn't there for a family that feeds by bottle or tube, unless it's on. *I don't use the lights* hides everything about them in the app, on all phones.

**Room sensor** has "Temperature limits", which is the family's own band for the room: Settings says "Tells you below 68 or above 72 °F". It also has "Height above sea level", because the CO₂ reading depends on it: near the sea, leave 0. If the temperature seems off, put another thermometer beside Clover and enter what it shows under "Temperature on another thermometer". Clover adds or takes off the difference from then on. Whatever a Clover was built without stays out, here and among the lights.

**The two buttons on Today** are `tiles` in the shared `display` settings: two kinds, the left one first, such as `["medicine", "sleep"]`. Without it, Hills and Bloom have diapers on the left, and Blocks has sleep. For the left hand the two change places. Feeds always have the large button. Crying is one of the family's own kinds, made by its first tap, so what switches it off is `crying: false` there.

**Hide age, milestones and baby book:** "On all phones. This also hides memories on the Today screen. You can still log, and nothing is deleted." It asks first, with *Hide on all phones*. One tap on *Show age, milestones and baby book* ends it. The rest of this document calls it paused. It hides ages, On this day, the pages of the Book, letter arrivals and the note about what to expect. Growth, the page for the doctor and the helper's page still say how old, in case a doctor asks. Logging still works.

For a baby born three weeks early or more, an age reads "10 weeks (6 weeks corrected)" until 2 years: on the page for the doctor, in Growth, and with the contacts a helper may need.

## Signature moments

Any tap ends one. None delays logging, and none is the only way to learn something. If some must be cut, keep 4, 5 and 6.

With `prefers-reduced-motion`, each is its finished picture, or a fade of 200 ms or less.

1. **The hello.** *Setup, choosing your flower.* Each colour tapped tints the flower on screen, and 300 ms later the real left flower fades to it. On *Continue*, both do for 3 s. They're as bright as for a heart: much dimmer, and peony and marigold are the same red there.
2. **Choosing a look.** *Setup, and whenever someone changes it.* The new look grows in a circle from the finger until it fills the screen, in 750 ms.
3. **The birth.** *Once for each child.* After *Save* on the birth card the sky goes to the hour before sunrise and the sun comes up over the land, in 3.2 s. Until then the sky follows the time, as for everyone, or the bud on the dial opens in 2.6 s and makes room for the day. Blocks shows the day's blocks at once. The real flowers rise to 25 % for 8 s, unless it's quiet hours.
4. **A feed joins the day.** *Every feed.* Its light, petal or mark appears where the hour is, within 100 ms of the tap. Nothing else happens at a save. *Undo* removes it the way it came.
5. **Looking back.** *A drag across the picture.* The day follows the finger, light and all. On letting go it lands on now in half a second.
6. **Catching up.** *Every opening.* The picture moves from what this phone last saw to now, in 1.2 s, or in 1.6 s after more than five hours. It plays at most the last 12 hours. The buttons work from the first moment.
7. **Last night.** *First open after quiet hours, if anyone logged in them.* The same movement plays the whole night in 1.6 s. Then a note: "Last night: 2 feeds and 1 diaper". If only the other parent was up, it's "Last night, logged by Ash: 2 feeds and 1 diaper", at most once a week. The page behind it then ends with *Send a heart*.
8. **Dusk and first light.** *The day's two edges.* When night begins with the app open and idle for 10 s, the colours sink to black over 4 s and the buttons grow. A touch finishes it, and an app opened at night opens already dark. On the first open after quiet hours, the colours come back over 1.2 s.
9. **The month's poster.** *The day a month closes.* Its days slide in 40 ms apart, 1.6 s in all. Then a question: "Month 3 is over. Add a note?" *Not now* is equal in size, and it's never asked again.

## Design

The look of everything is a set of CSS variables: for each look one set by day, one in the evening and one at night. The style sheet is the source of the exact values. This page says why they are what they are.

### Type

| | Hills | Bloom | Blocks |
| --- | --- | --- | --- |
| **The time** | Instrument Serif, 62 to 84 px | Rounded, semibold, 46 to 62 px, and less in a smaller dial | Bricolage Grotesque, bold, as large as fits |
| **Titles** | Instrument Serif, 36 px | Rounded, bold, 27 px | Bricolage Grotesque, bold, 42 px |
| **Everything else** | The phone's own font | Rounded | Bricolage Grotesque |

| Role | Size / line |
| --- | --- |
| Names of the main buttons | 19 / 24 |
| Names of the others, and lists | 16 / 20 and 17 / 22 |
| Body | 17 / 24 |
| Labels, time since | 15 / 20 |
| Smallest allowed | 13 / 15: the tabs, hours, units, and more on small phones |

- "Rounded" is `ui-rounded` on Apple phones and Nunito on others.
- The fonts come from Clover, never from a font service. Each is cut down to Latin letters and ships with its OFL licence. A phone loads only the font its look needs. Letters with accents are in a second file, which a phone loads if a name has one. The app's own words have none, and a test checks that.
- Sizes are in rem, from the phone's own text setting. On iPhones that takes `font: -apple-system-body` on `html`.
- The size of a time is worked out from the same words with every digit as a zero, so nothing shifts from one minute to the next.

### Colour

**A colour stands for a kind of thing, never for a person:** fed is orange, asleep is blue, changed is green. A word, an icon or a shape always says the same.

| | Hills | Bloom | Blocks | Night |
| --- | --- | --- | --- | --- |
| **Page** | The sky, which changes by the hour | `#dccab5`, lit by the hour | `#f5f0e7` | `#000000` |
| **Fed** | `#ec7a4b` | `#ee8655` | `#ff7f50` | `#f09a4e` |
| **Asleep** | `#7a6aa8` | `#7f8ac9` | `#3d3a9e` | `#7c4a26` |
| **Changed** | `#55968d` | `#7f9f76` | `#58a96a` | `#b56c31` |

- **Contrast:** at least 4.5:1 for text and 3:1 for marks, edges and the large time. The sky behind the words changes all day, so a test reads the pixels under every word at each half hour.
- **The chosen one of several** differs from the rest in 3:1, so for that Hills has a deeper orange and Bloom a deeper green.
- **Night:** at most 6 % of the light a white page would give, averaged over the screen. Today is at 2 % in Hills and Bloom, and at 5 % in Blocks.
- There's no colour for a problem. Clover's own faults and entries not saved have a warning sign beside the words, never the baby, the room or a parent.
- A deep red night uses `color(display-p3 1 0 0)`, with `#FF0000` as the fallback.
- **The colours are set before the first paint,** so there's never a white flash.

**Flower colours** (day / evening) are for each parent's own small flower and the real one on the wall. Two parents can't pick the same shape and colour. Each has an LED colour to match, still to be tuned by eye on the real flowers.

| Marigold | Peony | Iris | Cornflower | Buttercup | Sage |
| --- | --- | --- | --- | --- | --- |
| `#C2410C` / `#FF9E6B` | `#B4236B` / `#FF8FBF` | `#6D4BC2` / `#B9A2FF` | `#1D6FA5` / `#7CC4F2` | `#A16207` / `#F2C84B` | `#0F766E` / `#5FD1BF` |

### Shape and space

- Most things stand 8 or 12 px apart. Words keep 20 to 24 px from the edge of the screen, and buttons 5 to 14 px.
- Cards and sheets have corners of 28 to 34 px, and what's in them has smaller ones. The main buttons are fully round. Only Bloom has soft shadows, and none at night.
- Targets are at least 56 px in logging and 44 px elsewhere. At night they're 70 px (66 px for digits), on phones with room for it. The quick fixes in the receipt are 44 px, and 52 px at night.
- **Two quick taps do what one does.** A sheet that has just opened takes none for 0.4 seconds, so the second one never hits what has just come under the finger. Where a sheet has just closed, the place of the last tap rests as long. A button that turns into its opposite makes its page rest as long (`rest` in `ui/press.ts`).
- At 390×664, the whole dock is visible with 130 % text. With 200 % text the feed buttons are, and the page scrolls to the others. The narrowest width supported is 320 px.
- One icon set, 24 px grid, 2 px line, round ends. Each icon has a word beside it. The few that stand alone, such as the cross, the arrows and the moon in More, have a name for screen readers.

### Motion

- Feedback starts within 100 ms, and logging motion ends within 400 ms, apart from the picture settling.
- **A picture moves only when something has changed, and then rests.** The one exception is the light or petal of a running feed, which breathes slowly by day. Nothing moves by itself at night.
- Sheets follow the finger. Places change at once.
- View Transitions only for changing the look, with `::view-transition { pointer-events: none }`.
- No sound. Android phones may give a 10 ms buzz on a save by day.

## Words

The app reads like any other app on the phone: plain, factual and complete. Clear comes before short, because most people read a page for the first time, tired, and in a hurry.

1. A button says what a tap does: *Add milestone*, *Search everything*. A name alone only opens the page with that name, or is one choice under a heading that can be seen.
2. What saves at once says what it saves. Then a whole phrase says what was done, with the way back beside it: "Moved to Wren · Saved".
3. A line by itself says what it is and whom it's from: "Note from Ash". A number has its noun, a stretch of time its start, and a picture or a graph has a line or a key that says what it shows.
4. Buttons have the usual verbs, such as *Save*, *Cancel*, *Edit*, *Delete*, *Restore*, *Undo*, *Discard* and *Continue*. Never "OK", "Submit" or "Are you sure?"
5. Say what's true, then what to do, if there's anything to do. No error codes and no blame.
6. Numbers are digits: "2 feeds and 1 diaper". One sentence has no period at its end, and two sentences both have one. The health texts are paragraphs and keep theirs.
7. No coaching, comfort, praise or jokes, and nothing that the page already shows. A line that nobody would miss is left out.
8. Clover is a device. It's offline, starting up, not responding, being reset or full. It never hears, waits or wakes up.
9. No word that judges, such as *should*, *still hasn't*, *missed*, *overdue*, *too much*, *too little*, *at risk*, *great job* or *don't forget*. The health texts keep to the words of their sources.
10. The baby is named, or "they". No "mommy" or "daddy".
11. No exclamation marks, except in what the family writes.
12. "Saved" means that Clover has it. Before that it's "Not synced", and if Clover turns it down, "Not saved".

| Situation | Text |
| --- | --- |
| Saved | "3:42 pm · Saved" |
| Logged while Clover is offline | "3:42 pm · Not synced" |
| Turned down | "Wet diaper from 2:20 pm wasn't saved. It's only on this phone." |
| Clover is full | "Clover box storage is full. New entries stay on this phone." |
| Clover is offline | "The Clover box is offline. Last updated 2:14 pm." |
| Nothing logged | "No entries", and in Days "Nothing logged on this day" |
| Fewer feeds than usual, or days without an entry | Nothing |
| A time that's still to come | "This time is in the future" |
| Deleted | "Deleted", with *Restore* |
| Both parents edited one entry | "Ash also edited this", with both versions |
| The air is stuffy | "Stuffy", with "CO₂ is high. Open a window or a door." |
| A wrong Wi-Fi password | "Wrong password", with "Passwords are case-sensitive" |
| A handoff | "Ash asked you to take over", and *Take over* on its page |
| A helper | "Jo can use Clover until 6:00 pm", and later "Access ended" |

**One thing has one name.** *Family* is the people and the babies, and the *Clover box* is what hangs on the wall. A sleep has *Start sleep* and *End sleep*, and a diaper is *Wet*, *Dirty* or both. A *Milestone* is a first, a *Handoff* gives the watch to the other parent, and *Care notes* tell helpers how the family does things. The other names are *Contacts*, *For the doctor*, *Parent support*, *Helplines*, *Connect other apps and devices*, *Recently deleted*, *Edit history*, *Quiet hours*, *Night light*, *Hide age, milestones and baby book*, *Backup*, *Restore* and *Reset the Clover box*.

**After a medicine, a temperature or red in a diaper,** the slot has no letter, no month and no memory for 12 hours. A vitamin that's given once a day, on six of the last seven days, doesn't count.

All of it is in one folder, `src/words`, ready for translation. A test keeps exclamation marks and the words of rules 9 and 10 out of it. v2.0 is in English, with American spelling. The health texts use the words of the family's country, such as "nappies" in the UK.

## Accessibility

WCAG 2.2 AA is the least the app must reach.

- The whole app works by keyboard and by screen reader, in source order: sentence, picture, slot, buttons, tabs. In Blocks the slot comes after the buttons, as it does on the screen.
- A button is called what stands on it, "Breastfeed, start left side", so that voice control finds it too. The sentence above it has said when the last feed was.
- A save is announced once, politely: "Wet diaper, 3:42 am · Saved". So is whatever else comes up by itself: a question, a handoff, what went wrong, or that Clover is offline. Timers aren't read out as they tick.
- Every graph and picture has a list or table behind one button. The picture on Today is a slider, and Days holds its list. The Book's pictures lead there.
- Every drag has a button, a slider or a key that does the same.
- It works at 200 % text and at 320 px wide with no sideways scrolling. No word is cut off or broken in two for it: two columns become one, and a long word in large type gets smaller. Zoom is never blocked.
- It honours reduced motion, higher contrast, reduced transparency and forced colours. With higher contrast every filled button has an edge, and the chosen one a thicker one.
- At night all flowers have one colour, so two people with the same shape differ in another way: peony, iris and sage are only outlined, and each three differ in how bright they are.
- Focus is always visible (3 px, 3:1) and never hidden by the dock. If what has it goes away, it goes on from there: to what took its place, and after a sheet to what opened it. A sheet that was opened by its address, or was there when the page was loaded again, has no such button: then it goes to the page's heading.
- There are no time limits.

## Sync and offline

Clover is the record, and each phone holds a copy.

**On the phone:** IndexedDB holds the entries, the queue, Clover's settings, the photos (as an `ArrayBuffer` and a type), and what a restore still has to send. `localStorage` holds this phone's choices, words half typed, and each new entry until IndexedDB has it. Safari may delete both after 7 days without use. A phone that lost its token asks to join again.

**Opening:**

1. Draw from the copy: 14 days of it, not everything.
2. Ask `hello` who this phone is and which records these are. A phone without a copy asks for today's `entries` next.
3. Send the queue.
4. Ask for `now` and the settings, then for `changes?since=<next>` until `more` is false, 200 at a time. The first time, this fills in the rest in the background.
5. Open `live?tab=<id>`. Each event is only a hint to fetch. After its first one, ask for `settings` too: nobody told this phone about those while it wasn't listening.

**Rules:**

- Keep `storeId` and `next`. Go on only from `next`, never from the `seq` in a reply to `POST changes`.
- The queue sends on load, on return, on a live event, and every 5 s while it isn't empty. Oldest first. It never waits for a tap.
- **Everything queues:** edits, deletions, hearts, milestones, letters and growth too.
- IDs are 16 lowercase hex digits from `crypto.getRandomValues`.
- Always send `base`. Combine a waiting `create` and `stop`, and waiting edits to one entry. Send `sides` whenever `at` changes.
- Act on each [result](api.md#saving). Set aside a `refused` or `unknown` change with a plain reason; the rest carry on.
- After 409 `full`, 500 or 507, keep every change and send the same batch again.
- Close the stream when the page is hidden, and fetch on return. `EventSource` stops for good after an answer other than 200, and a power cut ends it without a word, so reopen it 2 s after an error or 35 s of silence. If it said nothing at all, for 8 s, all four streams are taken: ask for `now` and the settings every 5 s, and try it again after 15 s.
- Of several tabs only one sends, and each hears what another one changed. A duplicated tab takes a new ID for its stream.
- If a file of the app doesn't come, because Clover was updated or has no connection free, load the page again: up to six times, a little later each time, and never while Clover is offline.
- **Phones keep the app's page and files,** so it opens at once and doesn't wait for the network. In return it asks Clover for a newer page whenever Clover answers again, as after an update, but not twice in ten minutes. A newer one starts at once if nobody has touched the app yet, or else when the phone is put away or hasn't been touched for a minute. In setup and while entries are being restored, that's ten minutes. It never happens over an open sheet, and Clover has to answer first: away from home, the browser's own error would take the place of the app.

**What people see:**

| Situation | What happens |
| --- | --- |
| App open, Clover offline | Logging works as usual. The receipt says "2:20 pm · Not synced". The slot says "The Clover box is offline. Last updated 2:14 pm. 1 entry is only on this phone." Elapsed times go on |
| Several entries waiting | Said in one place, the slot: "The Clover box is offline. Last updated 2:14 pm. 3 entries are only on this phone." |
| Clover comes back | The receipt changes to "Saved" quietly |
| Clover restarting | "The Clover box is starting up. New entries sync after that." |
| The app doesn't load | After 10 s: "Clover isn't loading", what to check, and which browsers it needs if this one is too old |
| Clover offline, and nothing of it is on the phone | "Can't connect to the Clover box", what to check, and *Try again* |
| Clover offline, and the page isn't on the phone yet | "Can't open this page offline. It isn't on this phone yet.", and what to check |
| **Catch up** | On the first open after 3 h or more, if nobody logged anything for 3 h of the day: "Add past entries". The hours since the last entry are a table of quarters, with what's already there. "Choose a time. Each box is 15 minutes." Tap a time, then what happened: two taps an entry, three for a sleep. A sleep is a band with its name at the start. "Add at 1:30 pm" stands above the kinds. Once something is in, it's "Added at 1:30 pm:" with that entry beside it. After *Sleep* it's "Asleep from 1:30 pm. Choose the end time.", with *Cancel this sleep*, which leaves what was added before. Whatever has no word that fits in the table has its sign from *More*. For the family's own kinds that's a stopwatch if it's timed, otherwise a tag. The same tap again removes it, and the sheet stays open. *Sleep* at the same start with another end changes that end. However it is closed, Today then says "3 entries added", which one was last, and *Undo last entry*. With more than one child, whose day it is stays in sight above the hours. *Add entry* in Days opens the same table for any earlier day |
| App closed, away from home | It opens from what the phone keeps, with everything logged so far, and logging works. If the phone has cleared its browser's cache meanwhile, it can't open until it's home. `[UNTESTED]` |

**Plain HTTP is the complete product.** It allows no service worker, so opening away from Clover rests on the browser's ordinary cache. Don't use `crypto.subtle`, `crypto.randomUUID`, wake lock, share, the async clipboard, Web Locks or push. Copy with `document.execCommand('copy')`, and let people select the text if that fails.

**One address.** `clover.local` and Clover's IP both work, but storage and the cookie belong to one address. The app shows the name it was opened with, usually `clover.local`. *Add phone* has the IP beside it as a fallback, and says: "Save one of these two addresses on that phone and always open that one. At the other, it has to ask for access again."

## Device and Wi-Fi

Every sheet about Clover or its records opens with what's true now, in large letters, and has a picture under it where there's something to see. The words change as things do. Only a parent's phone has these sheets.

**The picture** is Clover, drawn from the housing's real measurements, so whatever is drawn is where it really is. When something is wrong, the flowers show what the real ones show when someone presses [the button](firmware.md#service-button-and-status): both red for a weak charger, one red for a stopped sensor, amber for weak Wi-Fi, purple for a clock that lost its time. A flower without a lamp stays dark.

**What comes first,** if more than one thing is wrong. The first is the title, with its fix as the button. The others are one line each.

1. Clover is offline, starting up or being reset. Nothing else can be known then.
2. Nothing new is saved: it needs an update, can't read its records, is full, or can't save.
3. The charger, a stopped sensor, the Wi-Fi, the time.
4. More than 80 % full, or some records were lost.

Each one says what it means for the entries, and what to do. "The Clover box has low power": "Entries are still saved, but the lights are dimmed. Try another charger or cable." If nothing is wrong, it says "The Clover box is working" and "No problems found", and the flowers in the drawing are lit if they are on the wall. A part that was never fitted isn't a fault. *Restart the box* is there whenever Clover answers, and it's the main button when Clover can't save or a sensor has stopped. "A restart takes about 10 seconds. Your entries stay" stands below it, and afterwards the page says "Restarted at 2:36 pm. No problems found." While Clover is starting up or being reset, there are no buttons.

**Technical details** takes the front off, for whoever built it. Each part has a number, and beside the same number below is what it reads right now. Then come the address, how long it's been on and why it started, storage and memory, a button that copies it all for whoever helps, and *How to update the box*. That page begins with "The person who set up the box can do this on a computer", and says which version is on it, and that the app can't check for a newer one, because Clover asks nobody on the internet. Then it has the two commands, and says on which computer and in which program to type them.

**Its Wi-Fi:** the networks are the ones Clover can see, not the phone. *Choose another Wi-Fi now* lists them. The page of each says that the family's phones have to use it, too, and, if it has no password, that anyone nearby could read the entries. The password can be read while it's typed, and isn't kept. If joining fails, Clover goes back to the old network by itself, and the app says why and where it is now: "Wrong password", with "Passwords are case-sensitive. The box is still on Oak House." After 40 s without an answer it says "Connect this phone to Blackbird". Clover may use both bands, or only the one picked here, which says "Keep both if the connection works. 2.4 GHz reaches farther."

**After a move, or with a new router or password,** Clover can't be reached, so somebody has to hold its button. *The old Wi-Fi is gone* on the Wi-Fi page and *Connect the box to new Wi-Fi* on the page about Clover being offline both show how, in three small pictures, and that the entries stay. The last line says that the phones have to be on the same Wi-Fi.

## Backup, restore and reset

**The log as a picture:** each day is one shape, as high as what's in it, and each week is one once there are 120 days. Hills draws a ridge, Bloom petals, Blocks blocks. Its name, "Entries per day", stands below it. It shows how much there is, what a backup adds, what's back so far, and it fades while somebody holds the button that erases everything.

- **A copy on each parent's phone,** kept up to date while the app is open. "Your data" says "Last synced 2:14 pm." if that's more than two minutes ago, and "3 entries not synced." if some of it hasn't reached Clover.
- ***Download backup*** says what it's good for: if the box breaks, a new one can restore the entries from it. It pages through `changes?versions=all` and makes one readable JSON Lines file: a header (`clover-backup`, format 1, `storeId`, date, Clover's own settings), one version on each line, then a last line with the count and a CRC-32. Keep `raw` as it is. Photos are a second file, and its button says that they're not in the backup. The Wi-Fi password, tokens and keys are never in it. While Clover is offline, or can't read its records, it's *Download this phone's copy*. **What isn't synced is only on this phone,** which is what happens to every new entry while Clover is full. So then the file is made from this phone's copy, if that has everything else too. If it doesn't, the page says "3 entries that aren't synced aren't in it" before the download. **Whether the browser has kept a file, the app can't know,** so it says "Check that the backup clover-2026-12-22.jsonl (102 kB) is in this phone's downloads". An app on an iPhone's Home Screen can't save files at all: there's no button there, and the page says which address to open in Safari.
- ***Download spreadsheet*** makes a CSV file with each entry on one line, in the family's units and time. Typed words that begin like a formula get an apostrophe. It says that it's for reading only, because Clover can't load it back.
- **Restore** checks the file, shows what it will add, and only then does anything. It never overwrites. The [API page](api.md#backup-and-restore) has both. Batches are split by bytes as well as by count. It asks who somebody in it is here when that isn't plain, one question for each, and how long something took that never ended if another one runs here. "412 of 1,400 entries restored" counts what Clover said it took. Names and settings come along, but nobody would call those entries, so they're never counted. *Pause restore* and *End restore* keep what's back, and the page says so. On a new Clover, somebody who was just typed in gets what the file knows about them, such as their flower or the time of birth, and the quiet hours, the lights' settings and the altitude become the old one's where nobody has changed them yet. The bar under it says "Backup file" and how far through it Clover is, because a file may hold much that was here already.
- **What's wrong with a file** is the title, and nothing goes before somebody says so. One that's cut short or damaged can still give what can be read. Photos come from their own file, so at the end it says how many of yours this phone still lacks, and takes them.
- **While a restore goes on** behind Today, the slot says "Restoring entries. Some are still missing here.", since what's above it may be old. It goes on after a power cut or a time without Wi-Fi. While the app is closed it waits, and its page says so: "Keep the app open. If you close it, the restore continues the next time you open it." If it has stopped, the slot says "The restore isn't finished. Some entries are missing here.".
- **A different `storeId`** means another or an erased Clover. The phone keeps its copy and queue until the person has been told and offered a download. [The API page](api.md#start-over) has the two cases. On another one, it says "If this is your family's new Clover box, restore your entries. If you're visiting, just close this page." After a reset it's "To restore entries from this phone, join again.", because this phone may be the only one that still has it all. *Join again* deletes nothing. Once a parent has let it in, it shows what it would add: everything, or what a file didn't have. *Delete data from this phone* deletes the copy here.
- ***Reset the Clover box*** offers *Download backup first*, beside what's erased and what's kept. "This erases all data on it for everyone. It can't be undone." That stays in sight after a download, and the button to go on says *Continue to erase*. Photos are a file of their own: "The 2 photos on this phone aren't in the backup" stays until they're downloaded too, and until then the button to go on says *Continue to erase without the photos*. What else a backup doesn't have is a line of its own under "Erased", and under "Kept" it says "Downloaded backups", never that there is one. Then there's a button to hold for two seconds. Whoever can't hold one taps *I can't hold the button* and gets a plain one, which two quick taps can't set off. There's no goodbye: some do this in grief.
- **After a reset,** that phone rests on "The Clover box was reset", which asks for nothing. Otherwise its next question would be the baby's name. For whoever gives Clover away, it has the command that clears its Wi-Fi too. *Restore from a backup* and *Set up Clover again* are there for whoever wants them, and setup's first question leads back here. When another phone asks to join, this page has a button to approve it.
- **If another parent resets Clover** while a sheet about Clover or its records is open, the sheet closes, and the page behind it says what happened and what this phone still has.
- **At 80 % full,** a note on Today says "Clover box storage is 80% full", and again at 85, 90 and 95 %. It opens "Your data", which says for how long there's still room. Nothing a family logged is ever dropped to make space.

## Building the app

| Part | Choice |
| --- | --- |
| Language | TypeScript, strict |
| Interface | Preact and `@preact/signals` |
| Bundler | esbuild: ES modules, splitting, for Safari 16.4 and Chrome 111. Then terser makes the scripts smaller, and zopfli compresses every file |
| Styles | Plain CSS with custom properties |

No router, chart, date or CSS library. Node 24 is needed only to build and test the app. Its source is in `app/src`: `core` (API, sync, queue, time and units), `words` (every text), `day` (turns entries into what the pictures draw), `look` (the pictures), `ui`, `screens` and `styles`. `app/demo` holds the invented family, and never goes into the firmware.

`npm run build` leaves each file compressed beside itself, and `tools/v2.py` puts those inside the firmware, so the app and the API always match. All of it comes with `npm ci`, and the same source gives the same bytes on every system. gzip it is, since browsers take Brotli only over HTTPS. While developing:

```
python3 tools/v2.py sim --web 8080          this computer
python3 tools/v2.py sim --web 8080 --lan    phones on your network too
```

**Security policy:** pages carry `default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`. The `blob:` is for photos, which the app draws from the phone's own storage. One small script is part of the page itself, and the policy names it by its hash. It picks day or night before the first paint, and it loads the page again if one of the app's files got lost on the way, which it couldn't do as a file. No other inline script runs. Setting `element.style` from a script is allowed.

**Size,** compressed:

| | A parent's phone | A helper's phone |
| --- | ---: | ---: |
| First load: the page, `app.js` and `style.css` | 121 KB | 121 KB |
| `everyone`: the way in, and the sheets that a helper has too | 92 KB | 92 KB |
| `rest`: everything else for a parent | 101 KB | |
| `helper`: the helper's page | | 13 KB |
| The font of the look: Hills 11 KB, Bloom 18 KB, Blocks 27 KB | 11 KB | 11 KB |
| **First visit** | **325 KB** | **237 KB** |

- `npm run size` prints each file and checks the sums. CI fails above 130 KB for the first load, 345 KB for a parent, 250 KB for a helper, or 480 KB for everything Clover keeps (now 453 KB).
- Only the first load is waited for. The parts come once Today is on the screen: see `ui/rest.ts`. After that, everything a parent or helper may need away from home is on their phone.
- `seldom` (9 KB) only comes when somebody opens one of its pages: approving a phone, keys for Siri and Home Assistant, and the printed book. If it can't come, the page says so and has *Try again*.
- Phones keep each file until it changes. Its name ends in a hash of what's in it, and scripts name each other through a map in the page, so an update only sends the files that are different. An old page that asks for a file from before an update loads the page of now, and the sheet that was open opens again.
- All three looks are in everyone's files. Setup and Settings show them side by side, and leaving two out would save 11 KB. American and British health texts are together, too: apart they'd save 4 KB, and a phone could be without them.
- The whole firmware, app included, must stay under 2,831,155 bytes: 90 % of its slot. `tools/v2.py` checks it.
- At most 6 requests before Today can be used.
- On home Wi-Fi with a warm cache, the buttons work within 1 s of opening, on a four-year-old mid-range phone. `[UNTESTED]`

## Order of work

**Everything on this page is built,** and tested on the real firmware code in a simulator.

**Before v2.0 is released,** all of it has to be tried on a real Clover with real phones, first what's marked `[UNTESTED]`, and a pediatrician has to approve what's marked `[REVIEW]`. [The plan](plan.md#left-in-order) has the order.

**Later:** translation, southern-hemisphere seasons, other apps' files, webhooks and MQTT. Siri, NFC stickers and Home Assistant need nothing from the app but [a key](connect.md#a-key-for-each-thing).

**Left out on purpose:** AI, sleep prediction, community, articles, streaks, goals, badges with progress, leaderboards, percentiles of its own, vital signs, alarms, sounds, accounts, analytics, advertising, more looks, a colour wheel, a widget board, a tally for each parent, and reminders (HTTP can't make them reliable).

## Tests

- **Unit tests** (`npm test`) for the queue, sync, time, units, the texts, and what each screen works out. `npm run test:sim` tries the core on the real firmware code, power cuts included.
- **Browser tests** (`npm run test:browser`). `phones-…` are phones at the real firmware in the simulator, in Chromium, WebKit and Firefox. A proxy leads them there from `http://clover.local/`, because `localhost` counts as secure and would hide every limit of plain HTTP. `screens-…` open the demo page, with a pretend Clover, in Chromium and WebKit. Sizes: 320×568 to 1100×820, also sideways, and text up to 200 %.
- **axe** on every screen in every look, by day, in the evening and at night. The same test finds words that are cut off, faint or too small, and whatever there is to read or tap in the margins that a phone keeps for its camera and corners, upright and on its side.
- **By keyboard and by ear:** one test goes through every screen with Tab and the arrow keys, looks at each focus ring, at each name and at what's chosen, and another writes down what a screen reader says by itself. A third answers every question of the setup, on phones of three sizes.
- **Pictures** of every look around the clock, compared by eye after a change. The demo page shows any time, and days that are hard to draw: `?state=empty`, `nosleep` (a day without sleep) or `busy` (14 feeds). A test also reads the contrast of every word over the sky, every half hour.
- **Cases that must pass:**
  - a batch sent twice changes nothing;
  - a receipt comes and goes, and no button moves by more than 2 px, in any look, at any size of text;
  - two phones edit different fields and both are kept, or the same field and one is asked;
  - a power cut with entries waiting loses and doubles nothing;
  - four phones stay live and a fifth polls;
  - two babies fed at once from two phones each get their own feed, and *Undo* removes only the one it names;
  - a helper never sees letters, notes between parents, past days, growth or people;
  - a backup restored onto an erased Clover returns every entry and version, even if it was stopped halfway and repeated;
  - no health card changes with the number typed;
  - one tap logs, sizes hold, and six requests are enough for Today.
- **By hand before release:** VoiceOver and TalkBack, and every state on this page on a real iPhone and a real Android phone.

**Ready means:** two parents use it for 14 days without a lost or doubled entry, five new parents each log a feed in under 5 seconds, one-handed in the dark and with no instruction, and a pediatrician has approved every `[REVIEW]` line.
