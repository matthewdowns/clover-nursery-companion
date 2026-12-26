[Clover](../../README.md) / [v2](README.md) / API

# v2 API

Phones, Shortcuts and scripts talk to Clover through this API. It's JSON over plain HTTP on the home network, at `http://clover.local/api/v2/`. [Connect other apps and devices](connect.md) has the steps for Siri, stickers and scripts. Firmware updates have [their own route](firmware.md#updates).

This page covers what the firmware answers today. A few of its routes answer [over the USB cable](firmware.md#the-console-for-programs) too.

To try it without a board:

```
python3 tools/v2.py sim --web 8080 --stub
```

Without `--stub` it has the app too, which takes Node 24. Then open `http://localhost:8080`. The simulator prints the setup code. Add `--hotspot 8081` for the [setup hotspot's side](firmware.md#simulator).

## Rules for every request

- **Name:** the `Host` must be Clover's own: `clover.local`, `clover`, or its address. `clover-2.local` and the like work too, since mDNS adds a number when the name is taken. A board with another [`network.hostname`](firmware.md#this-boards-settings-file) has that in place of `clover`. Anything else gets 421. This stops a web page from reaching Clover through a name of its own. On the [setup hotspot](#over-the-setup-hotspot), the hotspot's own address, usually 192.168.71.1, works too, and a GET for any other name is sent to the setup page.
- **Token:** every route except `hello`, `join` and a few [over the setup hotspot](#over-the-setup-hotspot) needs a phone's token, as the `clover` cookie or as `Authorization: Bearer <token>`. Clover stores only the token's SHA-256. People type a key into that header by hand, so capitals and spaces don't matter there, and the word `Bearer` may be missing. A request with that header is about that key alone: a cookie beside it doesn't count, and a wrong key gets 401.
- **Every POST** sends JSON. With a key in its header, that's all. Without one, it also needs `Content-Type: application/json`, `X-Clover: 1` and an `Origin` that matches the `Host`, so another site's page can't use the cookie. Clover refuses every cross-origin request, and lets no other site load its files or its answers.
- **Size:** up to 64 KB for `changes` and `restore`, with at most 50 changes or versions, and 4 KB for everything else.
- **No body on a GET.** One that promises a body is refused and its connection closed.
- **Time:** a request has 10 seconds to arrive, plus 1 ms for every 8 bytes that do.
- **Order:** the token is checked before the body is read, so a stranger can't make Clover read anything.
- **Numbers** have at most the decimals the field keeps, so round before sending: `0.1 + 0.2` in JavaScript is refused.

Clover answers one request at a time, and has [ten connections](firmware.md#web-server) for the whole home. A script that asks now and then should send `Connection: close`. A malicious device on the home network can still slow it down with many unfinished requests, use up the tries at a code, or fill the places for phones asking to join. Without a token, it can't read or change anything.

**Plain HTTP:** Clover uses your home Wi-Fi without encryption of its own. Someone able to read your network's traffic could read this too, tokens included.

Every error has the same shape. `code` is for the app and never changes meaning. `say` is for people.

```json
{"error": {"code": "not_joined", "say": "This phone hasn't joined Clover."}}
```

[`POST log`](#post-log) and [`GET say`](#get-say) are for Siri and stickers. They answer in plain text (`text/plain; charset=utf-8`), and so do their refusals: the reply is one or two sentences to show or to speak. The status is the same as anywhere else, but a `log` that has no key always gets 401.

| Status | Codes |
| ---: | --- |
| 400 | `bad_request` |
| 401 | `not_joined`, `ended` (a helper's access has ended) |
| 403 | `wrong_page` (no key, and no `X-Clover` or another page's `Origin`), `not_allowed`, `wrong_code`, `wrong_token` (see [Reset](#reset)), `refused`, `hold_button` (see [Over the setup hotspot](#over-the-setup-hotspot)) |
| 404 | `not_found` |
| 408 | `too_slow` |
| 409 | `full`, `joined`, `last_parent`, `no_time` |
| 413 | `too_large`, `too_many` |
| 421 | `wrong_name` |
| 429 | `wait` |
| 500 | `no_memory` |
| 503 | `starting`, `damaged`, `erasing`, `live_full` |
| 507 | `not_saved` |

`Retry-After` says how many seconds to wait before asking again. It comes with `wait` (60), `starting` (2), `erasing` (5) and `live_full` (10). `damaged` has none, since it needs a person.

Times are UTC in seconds since 1970. `zone` is minutes from UTC when the entry happened. `timeQuality` is `unknown`, `phone`, `clock` or `synced`: see [Time](firmware.md#time).

## Joining

### `GET hello`

Answers anybody, so it says nothing about the family.

```json
{"api": 2, "version": "2.0.0-dev", "id": "02:00:00:C1:0E:05",
 "storeId": "b63bc03a408ff115", "storeOrigin": "new", "previousStoreId": null, "state": "ready", "claimed": true,
 "utc": 1798000100, "timeQuality": "clock", "addresses": ["192.168.1.50"],
 "you": {"role": "parent", "person": 1, "phone": 1}}
```

- **`id`** names the board, and never changes. Clover [announces](firmware.md#network) the same one on the network.
- **`storeId`** names this set of records. It's null while Clover is starting or being erased. If it changes, the phone is looking at a different or erased Clover and must start its copy again.
- **`storeOrigin`** is `new`, or `erased` if the set began with a [reset](#reset). **`previousStoreId`** is then the ID of the set that was erased, and null otherwise. Both are null while `storeId` is.
- **`state`** is `starting` for a moment after a restart, then `ready`. `erasing` means Clover is being reset. `damaged` means the records can be read but not added to. If they can't be read at all, `hello` answers 503 `damaged` instead, so a damaged Clover never looks new.
- **`claimed`** is true once the first phone has used its token or any entry exists, and null while Clover is starting.
- **`utc`** is null until Clover knows the time. **`addresses`** is empty while it isn't on your Wi-Fi.
- **`you`** is null for a phone that hasn't joined. For one that has, the reply renews its cookie for 400 days. A helper's or a key's also has `may` and `ends`: see [Phones](#phones).
- **`ended: true`** appears when a helper's access has ended, with the time in `ends`.

### `POST join`

There are four ways to join. Each ends with `{"role": "parent", "person": 1, "phone": 1}` and the token in a cookie that page scripts can't read. `name` is what to call the phone, up to 60 bytes.

| Who | Sends | Notes |
| --- | --- | --- |
| The first phone | `{"code": "36206126", "name"}` | The setup code is new at each start and shown only on the USB console and in the simulator. It stops working once a phone has used its token. |
| A phone that used the setup hotspot | `{"code": "80417735", "name"}` | The code from [`POST handover`](#post-handover). It works for one phone, within 10 minutes. |
| Another parent's phone, or a helper's | `{"name": "Ash's phone"}` | Asks to join. See below. |
| A helper with a code | `{"code": "52901846"}` | A parent makes the code. It works for one phone, within a week. |

**Asking:** the reply is `{"waiting": true, "request": 7, "secret": "…", "phrase": "striped basket"}`. Show the phrase: a parent's phone shows the same one, so they know which phone they're approving. Then send `{"request": 7, "secret": "…"}` every few seconds:

| Reply | Meaning |
| --- | --- |
| 200 `waiting` | Nobody has answered yet |
| 200 with a `role` | It has joined |
| 403 `refused` | A parent declined |
| 404 `not_found` | Ten minutes went by, or Clover restarted. Ask again. |

**To take the request back,** send `{"request": 7, "secret": "…", "cancel": true}`. The answer is `{}`, and the parents' phones stop showing it. Once the phone is in, it's 404, and a parent has to remove the phone.

Up to four phones can wait at once. After five wrong codes, Clover waits a minute. Both answer 429 `wait`.

**If the reply is lost,** send the same thing again. Until the new token has been used, the same code or request works again, for the same place. So the app should ask for `hello` straight after joining.

**If the first phone loses its token** before anything is logged, type `join reset` on the USB console. It's refused once there are entries. The next phone still gets a new number.

A Clover that has entries but can't read its list of phones stays closed too. Nobody becomes a parent because a list is empty.

**If every parent's phone is lost,** someone holds Clover's button for 10 seconds and joins its hotspot. That lets one new parent's phone join, and deletes nothing. The app tells the other parents about it. The new phone joins as person 1, so the app should ask who it is and correct that with [`access/change`](#post-access). It can then remove the lost phones. A 17th place is kept for this, so 409 `full` comes only if that is taken too.

## Phones

Clover knows up to 16 phones and keys. Each has a role:

| Role | Can |
| --- | --- |
| `parent` | Do everything |
| `helper` | See the room and the baby's care, log the kinds a parent chose, and change its own entries for a day |
| `key` | Do only what was selected for it. For a Shortcut or a script, sent as `Authorization: Bearer <key>`. |

**`may`** lists what a helper or a key is allowed: the names of [kinds](#kinds) from `breast` to `custom`, `lights`, and for a key also `room` and `care`. A helper always has those two. `lights` is for the [flowers](#lights).

**`ends`** is when a helper's access ends, or null. After that, its phone gets 401 `ended`. A parent can still extend it, for as long as nobody else needs its place. Without the clock chip, Clover doesn't know the time for a moment after a power cut. Access that had ended stays ended then, and no other access ends.

### `GET access`

Parents only, as is everything under `access/`.

```json
{"phones": [{"phone": 1, "role": "parent", "person": 1, "name": "Wren's phone", "seen": 4},
            {"phone": 3, "role": "helper", "person": 2, "name": "Jo", "may": ["bottle", "sleep"], "ends": 1798040000,
             "waiting": true, "seen": null}],
 "most": 16,
 "requests": [{"request": 7, "name": "Ash's phone", "phrase": "striped basket", "age": 12}]}
```

- **`waiting: true`** means its code hasn't been used, and **`ended: true`** that its access has ended or its code has expired. Otherwise they're left out.
- **`seen`** is how many seconds ago it last asked for anything, or null if it hasn't since Clover started.
- **`phone`** is a number that's never used again, so old entries stay with the phone that logged them.

### `POST access/…`

| Route | Takes | Does |
| --- | --- | --- |
| `access/allow` | `request`, `person`, and `role` (`parent` unless it says `helper`), `may`, `ends`, `name` | Approves a phone that asked |
| `access/refuse` | `request` | Declines it |
| `access/invite` | `name`, `person`, `may`, `ends` | Makes a helper's code: `{"phone": 3, "code": "52901846"}` |
| `access/key` | `name`, `may`, and `person` and `ends` if wanted | Makes a key: `{"phone": 4, "key": "…"}` |
| `access/change` | `phone`, and any of `name`, `person`, `may`, `ends` | Changes what's sent. A null `ends` means no end. A role can't change. |
| `access/remove` | `phone` | Its token stops working at once. The phone may keep its own copy. |

A code or a key is shown only this once. The other routes answer as `GET access` does.

- **`access/invite` needs the time,** since the code expires after a week. Until Clover knows it, the answer is 409 `no_time`. Send [`POST clock`](#post-clock) first.
- **`person`** must be the `number` of a `person` entry. Only a key can be nobody's.
- **The last parent's phone can't be removed:** 409 `last_parent`. Nobody could approve a phone after that.

### What a helper gets

| Request | For a helper |
| --- | --- |
| `GET now` | The time and `zone`, the room, and `running`, `last` and `also` without who logged them, notes or other free text, and `night`. No pump, `entries` or `storage`. |
| `GET doses` | Medicine in the last 24 hours, without notes: `{utc, doses}` |
| `GET shift` | `{seq, country, colour, quietStartMinute, quietEndMinute, shared, entries}`. `country` is the family's, or null: the app shows the numbers to call there. `colour` is the family's color for the app, such as `violet`, or null. `shared` has the `child`, `units`, `howTo` and `contacts` entries, its own `person`, and each `item` if it may log `custom`. `entries` has what this phone logged in the last 24 hours, up to 200, with long texts cut (`short`) in a very long reply. |
| `GET live` | Only `change`, `room` and `store` |
| `GET say` | Every question |
| `lights`, `lights/cue` | All of it with `lights`. Then `now` and `live` have them too. |
| `POST changes`, `POST log` | See below |

Everything else is 403 `not_allowed`.

In `changes` and `log`, a helper can:

- **create** the kinds it may log. Others are `refused`, with `kind` as the field.
- **change or remove its own entries** for 24 hours, unless another phone has edited them since. After that they're `refused`, with `id` as the field.
- **stop** a feed or a sleep that anyone started, and **switch** a feed's side, if it may log that kind.

For anyone else's entry it gets `unknown`, so it never learns what else is in the log.

**One helper or key can't soon fill the log.** Each may write 64 KB at once, which is about 1,800 diapers, and 17 KB a day after that, so it would take more than two months. Past that, `changes` and `log` answer 429 `wait`. Of the 64 entries that can run at once, 32 are only for parents.

**A key** gets `now` with `room` or `care`, showing only that part and no `zone`; `doses` with `care`; `room/history` with `room`; `lights` and `lights/cue` with `lights`, which `now` then has too; `changes` and `log` if it may log any kind; and `say` about what it may see.

## Wi-Fi

For parents, and for the setup page [over the hotspot](#over-the-setup-hotspot). No route ever returns a password.

### `GET wifi`

```json
{"network": {"ssid": "Oak House", "connected": true, "signal": -55, "address": "192.168.1.50"},
 "try": {"ssid": "Oak House", "result": "joined"},
 "hotspot": {"held": true, "left": 104}}
```

- **`network`** is the saved one, or null. `signal` is in dBm, and null with `address` while it isn't connected.
- **`try`** is the last new network since Clover started, or null.
- **`hotspot`** is null while it's off. `held` says a hold of the button started it. `left` is in seconds, or null if it has no time limit.
- **`bytes`** comes with an `ssid` that isn't plain text, since a network may have any 32 bytes as its name. It holds the real name in base64, and `ssid` is only for showing. Send `bytes` back to choose that network.

| `result` | Meaning |
| --- | --- |
| `joining` | Still trying. At most about 20 s |
| `joined` | It joined, and the network is saved |
| `wrong_password` | Or the router refused it in the same way |
| `not_found` | Not in range, or on a band the `wifiBand` setting leaves out |
| `no_address` | It joined, but the router gave it no address |
| `refused` | The router refused it, or Clover couldn't leave the old network |
| `not_saved` | It joined, but flash failed |

After anything but `joined`, Clover keeps the network it had and goes back to it.

### `GET wifi/networks`

`{"scanning": false, "age": 3, "networks": [{"ssid": "Oak House", "signal": -55, "open": false}]}`, strongest first, one for each name, at most 24. Hidden networks aren't listed.

Asking starts a scan if the last is over 15 seconds old, except during a try. While `scanning` is true, ask again each second. `age` is null before the first scan.

### `POST wifi`

`{"ssid": "Oak House", "password": "…"}`, or `bytes` in place of `ssid`. The name is 1–32 bytes. The password is 8–63 bytes, and an accented letter takes two. Leave it out for an open network.

The reply is the same as `GET wifi`, with the try under way. Ask `GET wifi` each second for how it went. Clover leaves its old network for the try, so a phone at home loses it for a moment, and must find Clover on the new network if that works.

### `POST restart`

Parents only. `{}` answers `{"restarting": true}`. Clover then saves everything and restarts, within a second or so. If it was still on trial after an update, it goes back to the version before.

## Over the setup hotspot

Clover knows which side a request came in on from the connection itself, not from anything the phone sends.

**Without a token,** these work over the hotspot while Clover has no family yet, or once someone has held its button for 10 seconds: `GET wifi`, `GET wifi/networks`, `POST wifi`, [`POST clock`](#post-clock) and `POST handover`. Otherwise they answer 403 `hold_button`. A hotspot that started because no network is saved, or from the console, isn't enough on a Clover with a family. A hold counts for 15 minutes, while its hotspot is on.

### `POST handover`

`{}` answers `{"code": "80417735", "link": "http://clover.local/#join=80417735", "left": 600}`.

A cookie belongs to one address, so the setup page can't sign a phone in to `clover.local`. The code does: the app takes it from the link and sends it with [`POST join`](#post-join). `left` is in seconds. Asking again gives the same code while it's good.

- It's only given over the hotspot. At home, even a parent gets 403 `not_allowed`.
- **Each hold is good for one phone.** After that it's `hold_button` until someone holds the button again.
- A code made on a Clover with no family stops working once someone else has claimed it. No code outlives a restart.

## Entries

An entry is anything a family logs:

```json
{"id": "00000000abcdef02", "kind": "bottle", "at": 1798000060, "end": 1798000660, "zone": -360,
 "child": [2], "note": "Took it all", "d": {"ml": 90, "contents": "milk"},
 "loggedAt": 1798000700, "by": 1, "phone": 1, "timeQuality": "clock", "source": "app",
 "rev": 2, "seq": 31, "editedAt": 1798000900, "editedBy": 1, "editedPhone": 1}
```

| Field | Meaning |
| --- | --- |
| `id` | 16 lowercase hex digits, chosen at random by the phone. Sending the same entry twice is therefore safe. IDs below `0000000000010000` are for the shared settings kinds. |
| `at`, `end` | When it started and ended, from 1500000000 to 4000000000. `running: true` marks one that hasn't ended. |
| `zone` | A multiple of 15. Left out, it's the family's own at that time. |
| `child` | Child numbers. Left out, it means child 1, and that's how Clover sends it. |
| `note` | Up to 960 bytes |
| `assumed` | The names of fields the app filled in without being told |
| `loggedAt` | When it was logged. A phone that was away sends this; otherwise Clover fills it in. |
| `source` | `app`, `nfc`, `shortcut`, `import` or `api` |
| `d` | The kind's own fields |
| `by`, `phone`, `timeQuality`, `rev`, `seq`, `edited…`, `removed`, `removedAt`, `textDropped` | Clover's own. A phone can't set them. |

A field that isn't known is left out.

- **`rev`** counts the entry's versions, from 1. Every version is kept.
- **`seq`** counts every version of every entry on this Clover. It never goes down and is never used twice.
- **`short: true`** marks an entry whose long texts were cut to 60 bytes, as in `now` and at the end of a very long reply to `changes`.
- **`raw`** holds what this firmware can't name, because newer firmware wrote it: `{"kind", "flags", "fields": [[number, value or base64]]}`. A backup must keep it as it is.

### Removed text

30 days after an entry is removed, Clover erases its note and the fields in `d`, in every version. What stays is when it was, whose, who logged and removed it, and `textDropped: true`.

- **Phones hear of it** in `changes`, as one more version of the entry, with `textDropped`. The phone then drops the text from every version of that entry it holds. Older versions change without a new `seq`, so nothing else says so.
- **It can't be restored:** `putBack` answers `refused`, with `textDropped` as the field. An edit answers `conflict`.
- **The days count from `removedAt`.** If Clover's clock couldn't be trusted when the entry was removed, they count from the first day it can.
- **Some kinds keep their fields:** `person`, `child` and `item`, because other entries still show their names, the family's shared settings (such as `contacts`), and any kind this firmware doesn't know. Only a reset erases those.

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
| `person`, `child` | `json`, and `number`, which Clover assigns and never uses again. A person's `json` can hold `name`, `colour` (`marigold peony iris cornflower buttercup sage`), `shape` (`round pointed`) and `helps`, which is true for a helper. A child's can hold `name`, `born` (a date), `bornAt` (minutes after midnight), `due` (a date) and `mark`, how a family tells two children apart (24 letters) |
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
| `{"op": "remove", "id", "base"}` | Marks it removed. Its versions are kept, but [their text goes](#removed-text) after 30 days. |
| `{"op": "putBack", "id", "base"}` | Undoes that |
| `{"op": "stop", "id", "base", "end"}` | Ends a running entry |
| `{"op": "switch", "id", "side", "at"}` | Closes a breastfeed's open side and starts the other |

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
| `unknown` | There's no such entry | Say so, and drop the change |
| `full` | No room | Keep it and say so |

**Conflicts:** if two people edit *different* fields of an entry, both changes are saved. If they change the *same* field to different values, the second gets `conflict` and nothing is overwritten. Editing a removed entry is a conflict too, and so are two long texts that don't fit into one entry together (9 KB). `assumed` never is: its names merge one by one, so two parents can each correct a guessed value of the same entry.

**The reply's `seq` isn't a place to go on from.** Someone else's changes may lie before it. Only `next` from `GET changes` is.

**500 `no_memory`** can come after everything was saved. Send the same batch again.

**A whole-request error:** on 409 `full` and 507 `not_saved`, an earlier part of the batch **may already be on flash**. Keep every change and send the same batch again: whatever was saved answers `same`.

**503 `damaged`:** the log can be read but not added to, because newer firmware wrote part of it or a file couldn't be read. Nothing is changed or erased.

**When it's nearly full,** new entries are refused first, then edits. About 28 KB is kept back so removals still work. Each writes its entry once more, so that runs out too. `storage` in `now` and `health` shows it coming, with `used` and `total` in bytes: an entry that would take `used` past `total` is `full`.

### `POST log`

One call for each tap: a sticker, a button, or "Hey Siri, wet diaper". Clover sets the ID and the time, checks what's running, and answers with what it did:

```
{"what": "wet"}

Saved. Wet diaper, 2:10 pm.
```

| `what` | Does |
| --- | --- |
| `wet`, `dirty`, `both` | Logs a diaper |
| `bottle` | Logs a bottle with `ml` or `oz`. Without either, it's the same amount as last time, and that is marked in `assumed`. |
| `left`, `right` | Starts a breastfeed on this side. If one is running, it switches to this side. |
| `stop` | Ends the feed |
| `feed` | Ends the feed, or starts one on the side that didn't start the last one. If the family feeds by bottle or by tube, it logs one of those. |
| `asleep`, `awake` | Starts a sleep, or ends it |
| `sleep` | Ends the sleep, or starts one |
| `pump` | Starts pumping, or ends it |
| `bath`, `tummy` | Logs a bath or tummy time |
| `note` | Logs the text in `text` |

- **`child`** is a number or a name, in capitals or not. Left out, it's the first child. In a family with more than one child, the answer has the name.
- **`source`** can say `nfc` or `shortcut`, as in an [entry](#entries).
- **Repeats are logged once.** A sticker can be read twice by accident. Within a minute, the same word from the same phone or key saves nothing new: "Already saved. Wet diaper, 2:10 pm."
- **A mistake can be corrected** within that minute. `dirty` right after `wet` makes it one diaper with both, another amount corrects the bottle, and the other side corrects a feed that has just started.
- **Rights** are those of the entry it makes. With no `care`, a key isn't told the times, lengths or amounts that others have logged. It can still tell that a feed or sleep is running, and `feed` still uses the side opposite the last one.
- **A forgotten timer** has to be ended first. After 2 hours of feeding or pumping, or 14 hours of sleep, the answer is 409 and asks for the end time, which is entered in the app. `stop` and `awake` still end it now.
- **Medicine can't be logged this way,** because the dose has to be checked on a screen.

Capitals and spaces around a word don't matter. An empty field counts as left out, and so does `the baby` as a child. A field that Clover doesn't know is refused by name.

## Backup and restore

Only parents' phones can do either. The app makes the backup, so Clover has no route for one.

### The backup file

The app pages through `GET changes?versions=all` from the start, and writes a file of JSON Lines (UTF-8, each line ending in `\n`). `tools/backup.py` writes the same one [every night](connect.md#a-backup-every-night).

```
{"format":"clover-backup","version":1,"storeId":"…","date":1798000000,"settings":{…}}
{"id":"00000000000a0001","kind":"bottle","at":1797990000, …}
{"id":"00000000000a0001","kind":"bottle","at":1797990000, … "rev":2, …}
{"count":2,"crc32":"0a1b2c3d"}
```

- **First line:** what it is, the format's version (1), the `storeId` it came from, the date in UTC seconds, and Clover's own settings, as [`GET settings`](#get-settings-post-settings) gives them. A file without those is fine. One that a phone made from its own copy also has `copy`: whether that was `whole`, and how many entries were still `unsent`.
- **Then one version a line,** in `seq` order and just as Clover sent it, with `raw` and removed entries too.
- **Last line:** the number of versions, and the CRC-32 (as in zip) of every byte before this line, as 8 hex digits. A file without it is cut short.

It never contains Wi-Fi passwords, tokens or keys. It does contain everything the family has logged, unencrypted.

### `POST restore`

`{"entries": [...]}`: up to 50 versions from a backup, in the file's order. Nothing this Clover has is ever changed or removed.

Each is kept as given, with its own `by`, `phone`, `loggedAt`, `rev` and edit and removal stamps. Only `seq` is new. The reply is `{seq, results: [{id, result, …}]}`, in the same order:

| Result | Meaning | The app should |
| --- | --- | --- |
| `saved` | Added, with its new `seq`. The entry wasn't here, or this is its next version. | Go on |
| `same` | It was already here | Go on |
| `kept` | This Clover has something else, shown in `entry`, and keeps it | Leave out the entry's later versions |
| `running` | It would run beside another feed, sleep or pump, shown in `entry` if there's one | Send it again together with its later versions. If it never ends in the backup, ask the person. |
| `refused` | `field` can't be used. `raw` means something in it, and `entry` the version as a whole. | Say so, and leave out the entry's later versions |
| `full` | No room. Everything after it in the batch is `full` too. | Stop |

Errors for the whole request are the same as for [`POST changes`](#post-changes).

- **It can stop anywhere.** Start again from the first version: what's already here answers `same`, and the result is the same as if it had never stopped.
- **Before sending,** give people, children and phones the numbers they'll have on this Clover: `by`, `editedBy`, `child`, `phone`, `editedPhone`, a person's or child's own `number`, and the fields that hold a person. On a new Clover, people and children can keep theirs. A number that someone else here has is refused.
- **Use `phone` 0** for a phone this Clover doesn't know. Otherwise a phone that joins later could get that number, and the old entries would count as its own.
- **The family's shared settings** (`family`, `units` and so on) have fixed IDs. A Clover that already has its own answers `kept`; the app can still change them with an ordinary edit.
- **Erased text doesn't come back.** If Clover has already [erased an entry's text](#removed-text), a version from the backup that still has it answers `kept`.
- **A gap in an entry's versions,** left by damaged flash, is only accepted if the version before the gap is in the same request.
- **Update first.** A backup from newer firmware may name kinds and fields that older firmware doesn't know, and those are refused.

<a id="start-over"></a>

## Reset

`POST erase` erases the family's records permanently. Only a parent's phone can ask, and it takes two calls:

1. `{}` answers `{"token": "…", "seconds": 60}`. Nothing has changed yet.
2. `{"token": "…"}` from the same phone, within those 60 seconds, answers `{"state": "erasing"}`.

The token works once. A new first call or a restart ends it. A token that is wrong, late, used or another phone's gets 403 `wrong_token`, and nothing changes.

| Erased | Kept |
| --- | --- |
| Every entry, room history, every other phone and key, and what the last crash left in memory | Wi-Fi, the update key, the settings, what the air sensor has learned, and the phone that asked |

- **The phone that asked** keeps its token and number and becomes person 1. No `person` entry exists yet, so the app asks for a name and writes one first.
- **Every other phone** loses access at once: its stream ends, and its token gets 401 `not_joined`. Their numbers are never used again.
- **It takes a while:** about a minute if the storage is full, a few seconds if it's nearly empty, and up to about 4 minutes with a slow flash chip. These are worked out, not measured.
- **Meanwhile** every route that needs the records or room history, joining too, answers 503 `erasing` at once, so nothing is accepted that would then be lost. `hello`, `health`, `settings`, `clock`, `lights`, `wifi`, `GET access` and `live` still work.
- **When it's done,** `hello` has a new `storeId`. [`live`](#get-live) sends `store` when the erase starts and again when it's done.
- **If the power goes,** Clover goes on erasing at the next start. It never asks for a setup code, and no other phone can join.

| Before | `POST erase` |
| --- | --- |
| Nearly full, or read-only (`state` is `damaged` but entries can be read) | Works. Files from newer firmware, and ones that can't be read, are erased too. |
| Storage that can't be read at all | 503 `damaged`. It has to be repaired by hand: see [`storage format`](firmware.md#store). |
| Clover is starting | 503 `starting` |
| The first small write to flash fails | 507 `not_saved`. Nothing has changed, and the same token still works. |

**What another phone should do** when it's connected again. `hello` answers it without a token:

| It sees | It does |
| --- | --- |
| `erased`, and `previousStoreId` is the one it knows | Says so, offers a download, and keeps its copy and its queue. They go only when somebody there deletes them, or when a parent has approved the phone again and somebody chooses to restore them |
| `new`, or an ID it doesn't know | Offers "Restore entries" |

Clover remembers only the last erase. A phone that missed two sees an ID it doesn't know.

**What may stay on the chip:** every block of the storage and crash partitions that held anything is erased, not just unlinked. The `settings` partition is not, since it holds what is kept. Clover can't erase what was removed there: the other phones' names and the hashes of their tokens stay in it until the chip reuses the space. No token, entry or room reading is among them. Someone would need the board in hand and a cable to read them. To clear those too, run `python3 tools/v2.py upload --erase`, which erases everything, Wi-Fi and the update key included. Clover can't erase downloaded backups or the copies on phones.

## Reading

| Request | Query | Reply |
| --- | --- | --- |
| `GET now` | | The home screen in one reply: `seq`, `utc`, `timeQuality`, `zone` (Clover's timezone, as in [`settings`](#settings)), `room`, `running`, `last` (`feed`, `diaper`, `sleep`, `pump`), `also` (only with more than one child: the last feed, diaper and sleep of each that `last` doesn't have), `night`, `lights` (as [`GET lights`](#lights)), `entries`, `storage` |
| `GET changes` | `since` (a `seq`), `limit` (200, at most 500), `versions=all` | `{storeId, entries, next, more}`: the latest version of everything that changed after `since`, removed entries too. `versions=all` gives every version, as a backup needs. |
| `GET entries` | `from`, `to`, `kind`, `child`, `text`, `limit` (50, at most 200), `before` | `{entries, next}`, newest first, without removed ones. Send `next` as `before` for the next page. |
| `GET entries/<id>/history` | `since` | `{versions, next, more}`, oldest first. While `more` is true, send `next` as `since`. |
| `GET room/history` | `from`, `to`, `step` (60 or 900 seconds) | `{from, step, co2Ppm, temperatureC, humidityPercent, vocIndex, noxIndex, lux, next}`. Each is a list with one value for each step. A null is a gap. At most 1,500 steps; `next` is where to go on from. |
| `GET health` | | Version, uptime, restart reason, parts, power, Wi-Fi, storage and memory. In `storage`, `missing` is about how many saved versions damage took |

**Staying in step:** keep the `next` from the last `GET changes`, and ask again with `since=<next>` until `more` is false. Start from 0 if `storeId` changes.

**`last` in `now`** leaves out entries more than an hour in the future, once Clover knows the time. A phone with a wrong clock made them. They still come with `entries`.

**`room` in `now`:** each reading is `{value, quality, age}`, with `age` in seconds. `quality` is `missing`, `warming`, `good` or `reduced`. The `value` of a `missing` one is null. Its `age` says when the sensor was last read, and is null if that hasn't happened since Clover started. `stuffy` is Clover's own rating of the CO₂, and `airedAt` is the one in [`settings`](#settings), or null.

**`night` in `now`** is `{"on": true, "why": "dark_room"}` or `"quiet_hours"`. By day there's no `why`.

### `GET say`

Answers a question in one or two sentences. `GET say?about=feed` says:

```
Last feed 2:10 pm, left side, 40 minutes ago. It lasted 14 minutes.
```

| `about` | Says | A key needs |
| --- | --- | --- |
| `feed` | When the last feed was, or since when one is running | `care` |
| `diaper` | When the last one was, and what was in it | `care` |
| `sleep` | Asleep or awake, and since when | `care` |
| `medicine` | What was given in the last 24 hours, as the family wrote it. Nothing is added up. | `care` |
| `day` | Feeds, milk, diapers and the longest sleep since the family's day started. As in the app, a feed within half an hour of the last one's end is part of it. | `care` |
| `room` | The temperature, and whether the air is fresh or stuffy | `room` |

With more than one child, there's a sentence about each, with the name. `child` picks one, by number or by name.

Amounts and temperatures come in the family's units. The family's `country` decides them until somebody chooses, and also between 3:12 pm and 15:12. Minutes are counted by the clock, as in the app: from 11:23 to 12:43 is 1 hour 20 minutes, whatever the seconds were.

### `GET live`

An event stream that says when something has changed. The page then asks for the change itself.

| Event | Ask for |
| --- | --- |
| `change`, with `{"seq"}`. Always the first event. | `changes` |
| `settings` | `settings`. Helpers aren't told, and see a new `zone` the next time they ask for `now`. |
| `room`, every 15 seconds, and at once when Clover's clock was corrected | `now` |
| `health` | `health` |
| `access`: a phone asked to join, or the list changed. For a helper: what they may do or their end changed. | `access`, or `hello` for a helper |
| `lights` | `lights` |
| `store`: the records were opened, or Clover is being [reset](#reset) | `hello` |

Something comes at least every 15 seconds. A stream that's silent for longer is lost. `settings` and `health` go only to parents, and `lights` to whoever may use them. A phone's stream closes when it's removed or its access ends.

Up to four streams run at once. A fifth gets 503 `live_full` and should ask `now` every few seconds instead, and `settings` if it shows them, since `now` doesn't tell when they change. Send `?tab=<up to 16 characters>`, kept for as long as the tab lives, so a page that reloads gets its own place again.

A browser's `EventSource` doesn't tell the page which status it got. If a stream fails before its first event, ask for `now`: a 401 there means the phone was removed, and a good answer means that all four streams are taken.

## Lights

For parents, and for helpers and keys with `lights`.

### `GET lights`, `POST lights`

Both return what the flowers are doing:

```json
{"flowers": {"left": {"scene": "steady", "colour": [255, 120, 0, 0], "level": 40, "offInSeconds": 900, "showing": 18},
             "right": {"scene": "off", "colour": [255, 120, 0, 0], "level": 40, "offInSeconds": null, "showing": 0}},
 "limitedBy": "night"}
```

POST takes any of these. If one can't be used, nothing changes.

| Member | Meaning |
| --- | --- |
| `flower` | `left`, `right` or `both`. `both` if it's left out. |
| `scene` | `off`, `night`, `steady` or `breathing` |
| `colour` | Red, green, blue and white, each 0–255 |
| `level` | 10–100 |
| `offInMinutes` | 1–720. The flower dims over the last minute. Null takes the timer away. |

- **A flower that's off remembers** its colour and level. Sending only those doesn't turn it on.
- **`night`** is warm white at `nightLightLevel`, unless a `colour` or `level` comes with it. The flower's own colour comes back after it.
- **`showing`** is the level the flower really reaches, once its fade is over. It's lower than `level` when a limit holds it down, and `limitedBy` says which: `night` (a dark room or quiet hours), `cap` (the family's current cap), `supply` (a weak charger lowered the cap) or null. It's 0 if the `colour` is too dark to show at all.
- **`why`** is there when a flower shows something other than its scene: `cue`, or `feeding` for the glow, which only a flower that's off can show.
- **A build with one plate** has only `left`. Clover can't tell whether its lights are connected: a family that built it without says so in the app, which keeps `"flowers": false` with the family's settings.
- **After a restart** the flowers are off.

### `POST lights/cue`

`{"flower": "both", "colour": [255, 0, 80, 0], "level": 60, "seconds": 4, "atNight": false}` shows a colour for a moment, then whatever was there before. Only `colour` is needed; the rest is what you get without it. `seconds` is 1–10.

The reply is `{"shown": true}`. At night it's `{"shown": false, "why": "dark_room"}` or `"quiet_hours"`, unless `atNight` is true, because a cue could wake someone.

## Settings

### `GET settings`, `POST settings`

POST takes any of these and returns them all. If one can't be used, nothing changes. They apply at once.

| Setting | Limits |
| --- | --- |
| `zone` | `{"name": "America/Chicago", "rule": "CST6CDT,M3.2.0,M11.1.0"}`. The name is for showing. Clover works from the POSIX rule. |
| `quietStartMinute`, `quietEndMinute` | 0–1439, minutes after local midnight. The same twice means none. |
| `darkLux`, `lightLux` | 0.1–1000, dark below light |
| `altitudeM` | −400 to 5000, in metres. Clover works out the air pressure from it for the CO₂ sensor, which is made for up to about 3,000 m. 0, the default, leaves the sensor what it assumes by itself: 101,300 Pa, as near sea level. |
| `temperatureOffsetC` | −10 to 10 |
| `nightLimitPercent` | 1–7 % of the current cap |
| `wifiBand` | `auto`, `2.4` or `5` |
| `airedAt` | When the room was last aired, or 0 |
| `nightLight` | `off` or `on`: the night light turns on during quiet hours. `off` at first. |
| `nightLightLevel` | 10–100, how bright the night light is. 16 at first. |
| `feedingGlow` | `off` or `on`: the flower for the side in use glows amber during a feed. `off` at first. |

### `POST clock`

`{"utc": 1798000100, "zone": {...}}`, both optional. An app sends its time when `timeQuality` in `hello` is `unknown`. Clover takes it only if it has nothing better. The reply's `timeQuality` is from just *before* this time was taken.

## Notes for the app

- **Combine a waiting `create` and `stop`** into one entry with an `end`. A sleep that was both started and ended while the phone was away then can't be stopped by one that's running now.
- **Combine waiting edits** to one entry before sending them, so a flood of small edits doesn't fill the log.
- **Split a restore by bytes** as well as by count: 50 long letters are more than 64 KB. Try not to split an entry's versions.
- **On `textDropped`,** drop the entry's text from the phone too, in all its versions, and don't offer to restore it. A backup made earlier keeps it: tell the person.
- **Offer a download** before the first call of [`POST erase`](#reset).
