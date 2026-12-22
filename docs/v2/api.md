[Clover](../../README.md) / [v2 design](README.md) / API

# v2 API

Phones, Shortcuts and scripts talk to Clover through this API. It's JSON over plain HTTP on the home network, at `http://clover.local/api/v2/`. Firmware updates have [their own route](firmware.md#updates).

This page covers what the firmware answers today. Helpers, joining by approval, removing a phone, restore, erase, lights and the setup hotspot's pages come in later steps.

To try it without a board:

```
python3 tools/v2.py sim --web 8080
```

Then open `http://localhost:8080`. The simulator prints the setup code.

## Rules for every request

- **Name:** the `Host` must be Clover's own: `clover.local`, `clover`, its address, or 192.168.4.1. `clover-2.local` and the like work too, since mDNS adds a number when the name is taken. Anything else gets 421. This stops a web page from reaching Clover through a name of its own.
- **Token:** every route except `hello` and `join` needs a phone's token, as the `clover` cookie or as `Authorization: Bearer <token>`. Clover stores only the token's SHA-256.
- **Every POST** needs `Content-Type: application/json` and `X-Clover: 1`. It also needs an `Origin` that matches the `Host`, unless a valid `Bearer` token is sent. Clover never answers a cross-origin question with a yes.
- **Size:** up to 64 KB and 50 changes for `changes`, and 4 KB for everything else.
- **No body on a GET.** One that promises a body is refused and its connection closed.
- **Time:** a request has 10 seconds to arrive, plus 1 ms for every 8 bytes that do.
- **Order:** the token is checked before the body is read, so a stranger can't make Clover read anything.
- **Numbers** have at most the decimals the field keeps, so round before sending: `0.1 + 0.2` in JavaScript is refused.

Clover answers one request at a time. A device on the home network that means harm can still slow it down with many unfinished requests, or use up the tries at the setup code. It can't read or change anything.

Every error has the same shape. `code` is for the app and never changes meaning. `say` is for people.

```json
{"error": {"code": "not_joined", "say": "This phone hasn't joined Clover."}}
```

| Status | Codes |
| ---: | --- |
| 400 | `bad_request` |
| 401 | `not_joined` |
| 403 | `wrong_page` (no `X-Clover`, or another page's `Origin`), `not_allowed` |
| 404 | `not_found` |
| 408 | `too_slow` |
| 409 | `full` |
| 413 | `too_large`, `too_many` |
| 421 | `wrong_name` |
| 429 | `wait` |
| 500 | `no_memory` |
| 503 | `starting`, `damaged`, `live_full` |
| 507 | `not_saved` |

Times are UTC in seconds since 1970. `zone` is minutes from UTC when the entry happened. `timeQuality` is `unknown`, `phone`, `clock` or `synced`: see [Time](firmware.md#time).

## Joining

### `GET hello`

Answers anybody, so it says nothing about the family.

```json
{"api": 2, "version": "2.0.0-dev", "storeId": "b63bc03a408ff115", "state": "ready", "claimed": true,
 "utc": 1798000100, "timeQuality": "clock", "addresses": ["192.168.1.50"],
 "you": {"role": "parent", "person": 1, "phone": 1}}
```

- **`storeId`** names this set of records. It's null while Clover is starting. If it changes, the phone is looking at a different or erased Clover and must start its copy again.
- **`state`** is `starting` for a moment after a restart, then `ready`. `damaged` means the records can be read but not added to. If they can't be read at all, `hello` answers 503 `damaged` instead, so a damaged Clover never looks new.
- **`claimed`** is true once the first phone has used its token or any entry exists.
- **`you`** is null for a phone that hasn't joined. For one that has, the reply renews its cookie.

### `POST join`

`{"code": "36206126"}` → `{"role": "parent", "person": 1, "phone": 1}`, with the token in a cookie that page scripts can't read.

Only the **first** phone can join for now. It needs the setup code, which is new at each start and shown only on the USB console and in the simulator. After five wrong codes, Clover waits a minute. Once that phone has used its token, every later join gets 403.

**If the reply is lost,** send the same code again. Until the first token has been used, a new join takes its place. So the app should ask for `hello` straight after joining.

**If the first phone loses its token** before anything is logged, type `join reset` on the USB console. It's refused once there are entries.

A Clover that has entries but can't read its list of phones stays closed too. Nobody becomes a parent because a list is empty.

## Entries

An entry is anything a family logs:

```json
{"id": "00000000abcdef02", "kind": "bottle", "at": 1798000060, "end": 1798000660, "zone": -360,
 "child": [1], "note": "Took it all", "d": {"ml": 90, "contents": "milk"},
 "loggedAt": 1798000700, "by": 1, "phone": 1, "timeQuality": "clock", "source": "app",
 "rev": 2, "seq": 31, "editedAt": 1798000900, "editedBy": 1, "editedPhone": 1}
```

| Field | Meaning |
| --- | --- |
| `id` | 16 lowercase hex digits, chosen at random by the phone. Sending the same entry twice is therefore safe. IDs below `0000000000010000` are for the shared settings kinds. |
| `at`, `end` | When it started and ended. `running: true` marks one that hasn't ended. |
| `zone` | A multiple of 15 |
| `child` | Child numbers. Left out, it means child 1. |
| `note` | Up to 960 bytes |
| `assumed` | The names of fields the app filled in without being told |
| `loggedAt` | When it was logged. A phone that was away sends this; otherwise Clover fills it in. |
| `source` | `app`, `nfc`, `shortcut`, `import` or `api` |
| `d` | The kind's own fields |
| `by`, `phone`, `timeQuality`, `rev`, `seq`, `edited…`, `removed`, `removedAt` | Clover's own. A phone can't set them. |

A field that isn't known is left out.

- **`rev`** counts the entry's versions, from 1. Every version is kept.
- **`seq`** counts every version of every entry on this Clover. It never goes down and is never used twice.
- **`short: true`** marks an entry whose long texts were cut to 60 bytes, as in `now` and at the end of a very long reply to `changes`.
- **`raw`** holds what this firmware can't name, because newer firmware wrote it: `{"kind", "flags", "fields": [[number, value or base64]]}`. A backup must keep it as it is.

### Kinds

| Kind | Fields in `d` |
| --- | --- |
| `breast` | `sides`: a list of `{side: left or right, at, end}`, `latch` |
| `bottle`, `tube` | `ml`, `contents` (`unknown milk formula mixed donor`), `from` (a `milk` entry) |
| `solids` | `foods`, `liked` (`unknown`, `liked`, `unsure`, `not today`), `reaction` |
| `pump` | `leftMl`, `rightMl`, `kept` |
| `diaper` | `what` (`unknown wet dirty both`), `colour` (`unknown yellow brown green orange black red white grey`), `size` (`unknown small medium large`), `rash` |
| `sleep` | `place` |
| `medicine` | `name`, `amount` (as written on the label, a text), `unit`, `reason`, `givenBy` (a person), `unsent` |
| `temperature` | `value`, `unit` (`C F`), `how` (`unknown underarm ear forehead rectal mouth`) |
| `bath`, `tummy` | None |
| `note` | `question`, `pinned` |
| `custom` | `what` (an `item` entry), `value` |
| `item` | `name`, `symbol`, `unit`, `timed` |
| `growth` | `grams`, `lengthMm`, `headMm`, `where` (`home visit`), `percentile`, `visit` (an entry) |
| `milk` | `ml`, `where` (`unknown fridge freezer`), `state` (`ready used gone`), `from` (an entry), `until` |
| `letter` | `text`, `opens`, `to`, `openedAt` |
| `first` | `title`, `timeUnknown` |
| `heart`, `pressed` | `on` (an entry), `text` |
| `month` | `month` (such as `2026-12`), `text` |
| `turn` | `text`, `takenAt`, `takenBy` (a person) |
| `visit` | `said`, `next`, `with` |
| `photo` | `on` (an entry), `text`, `file`. The picture itself stays on the phone. |
| `person`, `child` | `json`, and `number`, which Clover assigns and never uses again |
| `family`, `units`, `howTo`, `contacts`, `display` | `json`. There's one of each, so its ID is fixed: its kind number, `0000000000000022`, `24`, `25`, `26` and `27` in hex. |

The limits are in [Kinds.h](../../firmware/Clover/src/store/Kinds.h), the one table behind storing, checking and sending.

Only one feed can run at a time for each child, and the same goes for one sleep. `breast`, `bottle` and `tube` all count as feeds. One `pump` can run at a time too.

## Saving

### `POST changes`

`{"changes": [...]}`, up to 50, applied in order:

| Change | Does |
| --- | --- |
| `{"op": "create", "entry": {...}}` | Adds an entry |
| `{"op": "edit", "id", "base", "set": {...}}` | Changes the fields in `set`. A null takes a field away. `base` is the `rev` the phone was looking at. |
| `{"op": "remove", "id", "base"}` | Marks it removed. Its versions are kept. |
| `{"op": "putBack", "id", "base"}` | Undoes that |
| `{"op": "stop", "id", "base", "end"}` | Ends a running entry |
| `{"op": "switch", "id", "side", "at"}` | Closes a breast feed's open side and starts the other |

**Always send `base`,** though only `edit` insists on it. Say a phone's `remove` is saved but the reply is lost, and someone puts the entry back. When the phone sends it again, `base` lets Clover answer `conflict` instead of removing it a second time.

The reply has one result for each change, in the same order:

```json
{"seq": 32, "results": [{"id": "00000000abcdef02", "result": "saved", "seq": 32, "entry": {...}}]}
```

| Result | Meaning | The phone should |
| --- | --- | --- |
| `saved` | It's on flash | Take `entry` as the truth |
| `same` | It was already so, as when the first reply was lost | Treat it as saved |
| `conflict` | Someone else changed the same thing, or the ID belongs to a different entry. `entry` is what Clover has. | Ask the person |
| `running` | Another feed, sleep or pump is running: `entry` | Offer to stop that one |
| `refused` | `field` can't be used | Show it. Sending it again won't help. |
| `skipped` | It follows a `create` in this batch that wasn't saved | Keep it with that `create` |
| `unknown` | There's no such entry | Drop the change |
| `full` | No room | Keep it and say so |

**Conflicts:** two people who edit *different* fields of an entry both get their way. If they change the *same* field to different values, the second gets `conflict` and nothing is overwritten. Editing a removed entry is a conflict too.

**The reply's `seq` isn't a place to go on from.** Someone else's changes may lie before it. Only `next` from `GET changes` is.

**500 `no_memory`** can come after everything was saved. Send the same batch again.

**A whole-request error:** on 409 `full` and 507 `not_saved`, an earlier part of the batch **may already be on flash**. Keep every change and send the same batch again: whatever was saved answers `same`.

**503 `damaged`:** the log can be read but not added to, because newer firmware wrote part of it or a file couldn't be read. Nothing is changed or erased.

**When it's nearly full,** new entries are refused first, then edits. Space is kept back so removals still work.

## Reading

| Request | Query | Reply |
| --- | --- | --- |
| `GET now` | | The home screen in one reply: `seq`, `utc`, `room`, `running`, `last` (`feed`, `diaper`, `sleep`, `pump`), `night`, `entries`, `storage` |
| `GET changes` | `since` (a `seq`), `limit` (200, at most 500), `versions=all` | `{storeId, entries, next, more}`: the latest version of everything that changed after `since`, removed entries too. `versions=all` gives every version, as a backup needs. |
| `GET entries` | `from`, `to`, `kind`, `child`, `text`, `limit` (50, at most 200), `before` | `{entries, next}`, newest first, without removed ones. Send `next` as `before` for the next page. |
| `GET entries/<id>/history` | `since` | `{versions, next, more}`, oldest first. While `more` is true, send `next` as `since`. |
| `GET room/history` | `from`, `to`, `step` (60 or 900 seconds) | `{from, step, co2Ppm, temperatureC, humidityPercent, vocIndex, noxIndex, lux, next}`. Each is a list with one value for each step. A null is a gap. At most 1,500 steps; `next` is where to go on from. |
| `GET health` | | Version, uptime, restart reason, parts, power, Wi-Fi, storage and memory |

**Staying in step:** keep the `next` from the last `GET changes`, and ask again with `since=<next>` until `more` is false. Start from 0 if `storeId` changes.

**`last` in `now`** leaves out entries more than an hour in the future, once Clover knows the time. A phone with a wrong clock made them. They still come with `entries`.

**`room` in `now`:** each reading is `{value, quality, age}`, with `age` in seconds. `quality` is `missing`, `warming`, `good` or `reduced`.

### `GET live`

An event stream that says **that** something changed, never what. The page then asks for it.

| Event | Ask for |
| --- | --- |
| `change`, with `{"seq"}`. Always the first event. | `changes` |
| `settings` | `settings` |
| `room`, every 15 seconds | `now` |
| `health` | `health` |

Up to four streams run at once. A fifth gets 503 `live_full` and should ask `now` every few seconds instead. Send `?tab=<up to 16 characters>`, kept for as long as the tab lives, so a page that reloads takes its own place back.

A browser's `EventSource` doesn't tell the page which status it got. If a stream fails before its first event, ask for `now`: a 401 there means the phone was removed, and a good answer means that all four streams are taken.

## Settings

### `GET settings`, `POST settings`

POST takes any of these and returns them all. If one can't be used, nothing changes. They apply at once.

| Setting | Limits |
| --- | --- |
| `zone` | `{"name": "America/Chicago", "rule": "CST6CDT,M3.2.0,M11.1.0"}`. The name is for showing. Clover works from the POSIX rule. |
| `quietStartMinute`, `quietEndMinute` | 0–1439, minutes after local midnight. The same twice means none. |
| `darkLux`, `lightLux` | 0.1–1000, dark below light |
| `altitudeM` | −400 to 5000. Stored, not used yet. |
| `temperatureOffsetC` | −10 to 10 |
| `nightLimitPercent` | 1–7 % of the current cap |
| `wifiBand` | `auto`, `2.4` or `5` |
| `airedAt` | When the room was last aired, or 0 |

### `POST clock`

`{"utc": 1798000100, "zone": {...}}`, both optional. An app sends its time when `timeQuality` in `hello` is `unknown`. Clover takes it only if it has nothing better. The reply's `timeQuality` is from just *before* this time was taken.

## Notes for the app

- **Combine a waiting `create` and `stop`** into one entry with an `end`. A sleep that was both started and ended while the phone was away then can't be stopped by one that's running now.
- **Combine waiting edits** to one entry before sending them, so a flood of small edits doesn't fill the log.
- **Split a restore by bytes** as well as by count: 50 long letters are more than 64 KB.
- **Offer a download** before anything that starts over.
