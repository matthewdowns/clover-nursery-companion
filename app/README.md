# Clover's app

The app that Clover v2 serves to phones. So far it has its core, which keeps and sends the family's records, and a placeholder page. The screens come next.

The design is in [docs/v2/app.md](../docs/v2/app.md), and [docs/v2/api.md](../docs/v2/api.md) says how it talks to Clover.

## Run it

You need Node 24, Python 3 and a C++ compiler. In this folder:

```
npm ci
npm run dev                                  builds, watches, and serves http://localhost:8090
python3 ../tools/v2.py sim --web 8080        in another terminal: a pretend Clover for it to talk to
```

For a real Clover, or another port: `npm run dev -- 8090 http://192.168.1.20`.

| Command | Does |
| --- | --- |
| `npm run build` | Builds the app into `dist/` |
| `npm run check` | Checks the types |
| `npm test` | Tests the core against a small stand-in for Clover, with random failures |
| `npm run test:sim` | Tests it against the real firmware code in the simulator, power cuts included |
| `npm run size` | Shows the built size, and fails if it's over the limit |

- `FUZZ_SEED=12 npm run test:sim` tries other random failures.
- `CLOVER_SIM` names a simulator that's already compiled: `python3 ../tools/v2.py sim --build FOLDER`.
- To put the app in the firmware: `python3 tools/v2.py build --app-dir app/dist`, from the folder above.

## Folders

| Where | What |
| --- | --- |
| `src/core` | Everything but the screens. It never touches the page. |
| `src/main.tsx`, `src/index.html`, `src/styles` | The placeholder page |
| `test/unit`, `test/sim` | The tests. `test/fake.ts` is the stand-in for Clover. |
| `tools` | Build, development server and size check |

In `src/core`: `store.ts` is what screens use. `sync.ts` talks to Clover through `api.ts` and `live.ts`. `keep.ts` and `db.ts` hold the phone's copy. `queue.ts` and `model.ts` work out what waits and how it looks meanwhile. `backup.ts` writes and reads backup files. `plan.ts` works out what a restore should send, `shelf.ts` holds that on the phone, and `restore.ts` sends it. `link.ts` takes the code out of a joining link. `time.ts`, `timers.ts` and `units.ts` do the sums.

## Read and write from a screen

Import from `src/core/index.ts` only.

```tsx
import { openClover } from './core/index.ts'

const clover = await openClover()

function Latest() {
  const [first] = clover.entries.value.values() // Newest first
  if (!first) return <p>Nothing yet</p>
  return <p>{first.entry.kind}: {first.save === 'saved' ? 'Saved' : first.save === 'waiting' ? 'Waiting for Clover' : 'Not saved'}</p>
}

const done = await clover.log({ kind: 'diaper', d: { what: 'wet' } })
if (done.ok) await clover.undo(done.receipt)
```

- **Reading:** `entries`, `running`, `waiting`, `held`, `state`, `storage`, `zone`, `dayStart` and `units` are signals, so a screen redraws by itself. `entries` has the last two weeks and everything lasting, such as people and children. `loadFrom(time)` brings in older ones.
- **Writing:** `log`, `edit`, `remove`, `putBack`, `stop`, `switchSide`, `keepGoing`, `share` and `undo`. Each is kept on the phone, then sent. `ok: true` means the phone has it, **not** that Clover does.
- **"Saved"** is only for `save === 'saved'`: Clover has stored it.
- **`held`** lists what Clover turned down. Each one needs a person to choose: `keepMine`, `letGo`, `tryAgain` or `stopOther`.
- **`storage`** says when the phone can't keep anything. Show it, since waiting changes are then lost if the page closes.
- **Time:** use `clover.now()`, not the phone's clock, which may be wrong.
- Show names and notes as text, never as HTML.

## Join, and set up Wi-Fi

- **A link with a code** (`#join=`) works by itself. The code leaves the address at once, and `linkJoin` says how it went. For a typed code, call `join`.
- **`asksWho`** is true for a phone that came in with a code on a Clover that has a family, since Clover takes it for the first person. Ask "Who's this phone?", then call `iAm(person)`. It stays true after a reload.
- **`invite`** makes a code for a helper. If Clover doesn't know the time, it sends the phone's and tries once more.
- **`clover.api`** has the Wi-Fi calls: `wifi`, `networks`, `joinNetwork`, `restart` and `handover`. `hold_button` means somebody has to hold Clover's button first.
- **`state.zone`** is Clover's time zone, for helpers too.

## Back up, restore and start over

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
- **`restorer.plan`** sends nothing either. Show its `summary` and `people`. To match people another way, pass your choices to `restorer.choose`. **`planBack`** is the same for "Put your entries back".
- **`restorer.state`** is a signal with how far it is. A restore goes on by itself after a reload or a power cut. If it's `asking`, something was still going in the backup and something else is now: call `answer`. When it's `over`, `tally` counts what was added, updated, already here, kept and refused, and `rows` lists them.
- **Removed text:** 30 days after an entry is removed, Clover erases its note and details, and the phone does the same. It can't be put back then. A backup made earlier still has the text, so say so.
- **`askToStartOver`** then **`startOver`**, after a second tap. The token lasts a minute.
- When `state.other` is `'erased'`, a parent erased the records. The phone keeps its copy until you call **`forget`**, so say what happened and offer `copyBackup` first.
