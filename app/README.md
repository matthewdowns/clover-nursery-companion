# Clover's app

The app that Clover v2 serves to phones. Its core keeps and sends the family's records, and its screens show them in three looks: Hills, Bloom and Blocks.

The design is in [docs/v2/app.md](../docs/v2/app.md), and [docs/v2/api.md](../docs/v2/api.md) says how it talks to Clover.

## Run it

You need Node 24, Python 3 and a C++ compiler. In this folder:

```
npm ci
npm run dev                                   builds, watches, and serves http://localhost:8090
python3 ../tools/v2.py sim --web 8080 --stub  in another terminal: a pretend Clover for it to talk to
```

For a real Clover, or another port: `npm run dev -- 8090 http://192.168.1.20`.

| Command | Does |
| --- | --- |
| `npm run build` | Builds the app into `dist/` |
| `npm run check` | Checks the types |
| `npm test` | Tests the core against a small stand-in for Clover, with random failures |
| `npm run test:sim` | Tests it against the real firmware code in the simulator, power cuts included |
| `npm run test:browser` | Opens it in Chromium and WebKit on the real firmware code, at `http://clover.local/` as at home. `ENGINE=firefox` in front takes Firefox. A word after it runs only the files with that name: `phones` are at the simulated Clover, and `screens` in the demo |
| `npm run size` | Shows what a parent's and a helper's phone download, and fails if it's over the limit |

- `FUZZ_SEED=12 npm run test:sim` tries other random failures.
- `CHANCE_SEED=12 CHANCE_RUNS=500 npm run test:browser chance` tries other random evenings. Somebody taps whatever is there, while the other parent logs, hours go by, and the Wi-Fi comes and goes. Nothing may throw, hang or go blank, and in the end a tap still logs.
- Once, before the browser tests: `npx playwright-core install chromium webkit`.
- `CLOVER_SIM` names a simulator that's already compiled: `python3 ../tools/v2.py sim --build FOLDER`.
- `python3 tools/v2.py build` and `upload`, from the folder above, put the app in the firmware. They build it first if it has changed.
- The [install page](../docs/v2/firmware.md#the-install-page) in `site/` uses these tools, the Hills look and the pretend phones. Its flasher, esptool-js, is a dev dependency here. The app has none of it. The front page beside it has the demo in a phone, and speaks to it through `window.demo`.

## Folders

| Where | What |
| --- | --- |
| `src/core` | The family's records: kept on the phone, sent to Clover. It never touches the page. |
| `src/state.ts` | What screens read: the time, the family, the day, the look, night |
| `src/screens` | A folder for each part of the app, with Today in the first file a phone loads. The others come in parts: `everyone.ts`, `rest.ts` for parents, `helper.ts`, and `seldom.ts` for what works only with Clover there and few open. A page that somebody may need away from home never goes in the last one |
| `src/ui` | What every screen is made of: sheets, rows, switches, digits, icons, and where someone is (`route.ts`) |
| `src/look` | The drawings of each look, on a canvas |
| `src/day` | The day worked out: what's running, which side is next, when it's night |
| `src/words` | Everything the app says |
| `src/styles` | A set of colours for each look by day, in the evening and at night, and a file for each part of the app. `style.css` has what Today needs, and `everyone.css`, `rest.css` and `helper.css` go with the parts |
| `test/unit`, `test/sim` | The tests. `test/fake.ts` is the stand-in for Clover. |
| `tools` | Build, compression, development server and size check |

In `src/core`: `store.ts` is what screens use. `sync.ts` talks to Clover through `api.ts` and `live.ts`. `keep.ts` and `db.ts` hold the phone's copy. `queue.ts` and `model.ts` work out what waits and how it looks meanwhile. `backup.ts` writes and reads backup files. `plan.ts` works out what a restore should send, `shelf.ts` holds that on the phone, and `restore.ts` sends it. `link.ts` takes the code out of a joining link. `time.ts`, `timers.ts` and `units.ts` do the sums.

## Read and write from a screen

Import from `src/core/index.ts` only.

```tsx
import { openClover } from './core/index.ts'

const clover = await openClover()

function Latest() {
  const [first] = clover.entries.value.values() // Newest first
  if (!first) return <p>No entries</p>
  return <p>{first.entry.kind}: {first.save === 'saved' ? 'Saved' : first.save === 'waiting' ? 'Not synced' : 'Not saved'}</p>
}

const done = await clover.log({ kind: 'diaper', d: { what: 'wet' } })
if (done.ok) await clover.undo(done.receipt)
```

- **Reading:** `entries`, `running`, `waiting`, `held`, `state`, `storage`, `zone`, `dayStart` and `units` are signals, so a screen redraws by itself. `entries` has the last two weeks and everything lasting, such as people and children. `loadFrom(time)` brings in older ones, and `loadKinds('first', 'letter')` all of a kind. `between(from, to)` reads a stretch once without adding it to `entries`, for months long past.
- **Writing:** `log`, `edit`, `remove`, `putBack`, `stop`, `switchSide`, `keepGoing`, `share` and `undo`. Each is kept on the phone, then sent. `ok: true` means the phone has it, **not** that Clover does.
- **"Saved"** is only for `save === 'saved'`: Clover has stored it.
- **`held`** lists what Clover turned down. Each one needs a person to choose: `keepMine`, `letGo`, `tryAgain` or `stopOther`.
- **`storage`** says when the phone can't keep anything. Show it, since waiting changes are then lost if the page closes.
- **Time:** use `clover.now()`, not the phone's clock, which may be wrong.
- Show names and notes as text, never as HTML.

## Build a screen

A screen has a folder, `src/screens/<name>/`, whose `index.tsx` exports its page or its sheets. Its words are in `src/words/<name>.ts`, its styles in `src/styles/<name>.css`, and its tests in `test/unit/<name>.test.ts`. No word on screen is written in a screen itself: `test/unit/rules.test.ts` checks that, and that none of the texts has a word the app never uses. Read [the design](../docs/v2/app.md) first: what it says about a screen, then Design, [Words](../docs/v2/app.md#words) and Accessibility.

**Read** from `src/state.ts`. These are signals, so read `.value` while drawing and the screen follows by itself.

| Name | Holds |
| --- | --- |
| `now` | The time in UTC seconds, on Clover's clock, every 5 seconds |
| `local` | The time zone, units, 12 or 24 hours and language, which the functions in `src/words` ask for |
| `child`, `children`, `expecting` | The baby, all of them, and whether the family is still expecting |
| `people`, `me`, `nameOf(n)`, `shapeOf(n)` | The parents and others, by their number |
| `flowers` | The lights on the wall by name: `left` and `right`, one of them, or none if Clover was built without. A parent says so in the family's settings, since Clover can't tell |
| `family`, `off`, `items`, `tiles` | How the baby is fed and so on, the kinds that are switched off, the family's own things to log, and the two kinds below the feed button on Today |
| `log`, `feeding`, `asleep` | The last two weeks sorted into feeds, sleeps, diapers and others, and what's running |
| `night`, `time`, `look` | Whether it's night, `day`, `evening` or `night`, and which look this phone has |
| `clover` | The core itself, for everything else |

`said(() => …)` makes a computed value that only counts as new when it says something new.

**Write** with `clover.log`, `clover.edit` and the others above. `other(entry)` from `screens/today/acts.ts` logs an entry and leaves its receipt, with *Undo*, in Today. Say "Saved" only for `save === 'saved'`.

**Go somewhere** with `open('entry/<id>')`, `swap('…')` in place of the sheet on top, `shut()`, or `go('days', '2026-12-20')`, from `ui/route.ts`. The phone's own Back button does the same. A sheet's component gets what follows the first `/` as `id`.

**Use what's there:**

| From | What |
| --- | --- |
| `ui/sheet.tsx` | `Sheet({title, children, foot, tools})`. `foot` stays in sight and holds the one main button, `class="wide chief"`. Another button is `wide`. |
| `ui/kit.tsx` | `Group` and `Row` for lists, `Toggle`, `Choice` as chips or as a list, `Field` for words (it saves when it's left), `Card`, `Call` |
| `ui/when.tsx`, `ui/pad.tsx` | A time, and digits without the phone's keyboard |
| `ui/icons.tsx` | One set of line icons on a 24 px square, 2 px lines with round ends. Draw a new one to match. |
| `ui/picture.ts` | `usePicture(make, {watch})`: a canvas that's drawn when something changed, and rests in between |
| `look/canvas.ts` | `Moves`, `Crowd` and `Glide` for movement, `ease`, and `still()`, which is true when the phone asks for less motion |
| `ui/photos.tsx` | `addPhoto(file, {on, text})` shrinks a photo, keeps it on this phone and logs it. `Photo` shows one, or says whose phone it's on. `packPhotos` and `takeIn` hand them over as one file. |
| `ui/save.ts` | `saveFile(blob, name)` hands a file to the phone |
| `ui/copy.ts` | `copyWords(words)` copies them, and is false if this browser won't. Then let people select them. |
| `styles/place.css` | `.place` with a `header` and `h1`: the frame of a page that isn't a sheet |

**Style** with the look's own variables, never with a fixed colour, so that every look, the evening, the night and a red night follow by themselves.

| Variable | For |
| --- | --- |
| `--page`, `--ink`, `--soft` | A page, its words, and quieter words |
| `--sheet`, `--sheet-ink`, `--sheet-soft`, `--line` | The same on a sheet. `--line` is also the ground of rows, chips and fields. |
| `--chief`, `--chief-ink` | The one main button, and what's chosen |
| `--fed`, `--slept`, `--changed` | A colour stands for a kind of thing, never for a person, and always with a word, an icon or a shape |
| `--title`, `--title-space`, `--figure`, `--figure-space` | The look's letters for titles and for large numbers |
| `--curve`, `--corner`, `--edge`, `--gap` | Corners of a sheet and of a card, and space |
| `--tabs`, `--top`, `--bottom` | What the tabs and the phone itself cover |

- **Sizes of text** are `calc(17 * var(--px))`, never plain `px` or `rem`, so they follow the phone's text size. Nothing is under 13.
- **The page tells the styles** what they need: `<html>` has `data-look`, `data-time`, `data-size` (`usual`, `larger`, `large`) and `data-hand`. For width, ask the container: `@container pane (min-width: 500px)`.
- **At night** a page is black, dim and quiet: nothing moves by itself, and nothing is said that can wait.

**Look at it** before calling it done, as pictures side by side: each look by day, in the evening and at night; 320, 390 and 820 px wide; text at 200 %; an empty family and a busy one. `npm run demo` makes a page with the real app and a pretend Clover in it, in any state: see [demo/](demo/).

**The pictures in the guides** come from the same page. After a change that shows in them: `npm run demo`, then `node demo/pictures.ts`, with names after it to make only those, such as `days`. The moving one needs `img2webp`, from the `webp` package. `home` puts the screens into a render of the [housing](../hardware/v2/README.md#check-and-render).

## Join, and set up Wi-Fi

- **A link with a code** (`#join=`) works by itself. The code leaves the address at once, and `linkJoin` says how it went. For a typed code, call `join`.
- **`join({ name })`** asks the phones that are in. Clover tells the `request`, its `secret` and the two words of its `phrase` only in that first answer, so keep them until `checkJoin(request, secret)` says how it went.
- **`asksWho`** is true for a phone that came in with a code on a Clover that has a family, since Clover takes it for the first person. Ask "What's your name?", then call `iAm(person)`. It stays true after a reload.
- **`invite`** makes a code for a helper. If Clover doesn't know the time, it sends the phone's and tries once more.
- **`clover.api`** has the Wi-Fi calls: `wifi`, `networks`, `joinNetwork`, `restart` and `handover`. `hold_button` means somebody has to hold Clover's button first.
- **`state.zone`** is Clover's time zone, for helpers too.
- **From `src/screens/join`:** `followAsking()` in `asking.ts` keeps `asking`, the phones that ask to join, and the sheet `join` answers them. `LookChooser` in `looks.tsx` shows every look as a live picture and changes the look by itself. Put it straight into a sheet.
- **`Lamp` and `Mark`** in `ui/flowers.tsx` are the large flower as on the wall, in the colour of the nearest `data-flower`, and Clover's own mark. `drawn(text)` in `ui/qr.ts` is a QR code for up to 106 characters, as one path.

## Back up, restore and reset

These are for a parent's phone, and most of them throw an `ApiError` when Clover says no or can't be reached.

```tsx
const { file, name } = await clover.backup({ onProgress: (part) => draw(part) })

const read = await readBackup(chosenFile)
if (read.ok) {
  const plan = await clover.restorer.plan(read.file)
  if (plan.ok) await clover.restorer.start(plan.ready) // Once somebody has seen what it will do
}
```

- **`backup`** has every version of every entry. **`copyBackup`** makes a file from the phone's copy, for when Clover is gone or was erased. It only has the latest version of each entry, and perhaps only the last weeks, so show `whole`, `from`, `to` and `unsent`.
- **`readBackup`** sends nothing. If the file has `trouble`, ask first, then start with `{ anyway: true }`.
- **`restorer.plan`** sends nothing either. Show its `summary` and `people`. To match people another way, pass your choices to `restorer.choose`. **`planBack`** is the same for *Restore entries*, from the phone's own copy.
- **`restorer.state`** is a signal with how far it is. A restore goes on by itself after a reload or a power cut. If it's `asking`, something was still going in the backup and something else is now: call `answer`. When it's `over`, `tally` counts what was added, updated, already here, kept and refused, and `rows` lists them.
- **Deleted text:** 30 days after an entry is deleted, Clover erases its note and details, and the phone does the same. It can't be restored then. A backup made earlier still has the text, so say so.
- **`askToStartOver`** then **`startOver`** reset Clover, after a second step. The token lasts a minute.
- When `state.other` is `'erased'`, a parent erased the records. The phone keeps its copy until you call **`forget`**, which takes its photos too, so say what happened and offer `copyBackup` first. A parent whose phone has joined again may restore them with `planBack`.
