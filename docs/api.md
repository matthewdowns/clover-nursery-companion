[Clover](../README.md) / [Guides](README.md) / API

# Local HTTP API

Use the address printed by Serial Monitor or `http://nursery-companion.local` on your LAN. The device serves [the dashboard](../NurseryCompanionWeb/dashboard/) at `GET /`, always gzip-compressed with `Content-Encoding: gzip`. Its `ETag` changes with each build, so a browser that sends `If-None-Match` gets `304 Not Modified` until the firmware changes. The [firmware](../NurseryCompanionWeb/NurseryCompanionWeb.ino) defines all routes.

```sh
curl http://nursery-companion.local/api/status
curl http://nursery-companion.local/api/device
```

The API uses HTTP without account authentication. The `X-Nursery-Client: 1` header is a request check, **not a secret**. Do not expose the device to the internet. Use synthetic data when sharing responses.

## Request conventions

- Send the client header on writes. Use form encoding unless a route specifies multipart.
- Use Unix seconds for timestamps. For local calendar boundaries calculate each midnight separately to accommodate daylight saving time.
- Keep `dataGeneration` from status with pending writes. Send it as `generation` where required. A reset invalidates previous generations. Do not change the generation to force an old write through.
- HTTP 400 indicates invalid fields, 403 a forbidden request, 404 a missing entry, 409 a conflict, 412 an outdated generation and 503 a device or storage failure.

## Device and network

- `GET /api/status` returns `temperatureC` and `humidity` (numbers or `null`), `sensorError` and `storageReady` (booleans), and `lastFeed` and `lastDiaper` (UTC Unix seconds, or `0` if empty). The `sampleAgeSeconds` field gives the age of the last successful sample, or `null` before the first. When a sensor read fails, the last good sample is returned with `sensorError: true`. `historyVersion` changes after successful care writes, `familyVersion` after birthday and letter changes, and `keepsakeVersion` after hearts, lines, growth or signatures change. `feedDetails` contains the latest feed subtype, quantity, caregiver and breast side. `nursing` is `[epoch, side]` for the newest breastfeed, with side `0` when it was not recorded. `bottleDetails` contains those values for the latest bottle feed, or zeroes when none is recorded. `recentCare` lists up to three newest retained care events as `[id, epoch, kind, subtype, amount, caregiver]`. Amount uses the feed quantity or diaper fullness. `diaperDetails` contains the latest diaper subtype, fullness and caregiver. `timerId`, `timerSince` and `timerBy` describe the shared breastfeeding timer, or are zero when none is running. Caregiver `0` is unknown, `1` is the profile's first author and `2` the second.

- `GET /api/device` reports the connection mode, network name, IP address, signal when on home Wi-Fi, sensor model and state, uptime, flash size and free RAM, and filesystem capacity and free space. Filesystem byte values are zero if unavailable. `careSlotsUsed` includes deleted entries and is null if the log is unavailable. `careSlotLimit` and `careEvictBatch` give the capacity and the number of slots cleared per rollover. `dashboardUrl` is the local dashboard URL after the name is registered, or an empty string.

- `GET /dashboard-qr.svg` serves the QR artwork for the local dashboard when its address is available.
- `POST /api/wifi` accepts `ssid` and `password` during hotspot setup and restarts the device. Keep credentials out of logs.

## Reading the journal

- `GET /api/today?start=<epoch>&end=<epoch>` returns compact `[epoch, kind, subtype, amount, caregiver]` entries in a UTC range of up to 32 days, including the start and excluding the end. Kind `0` is a feed and kind `1` is a diaper change. Amount uses the feed quantity or diaper fullness. Add `details=1` for a page of up to 12 detailed rows in `{events,before}`, over a range of up to 26 hours. Pass the returned `before` ID to fetch the next page. For chronological pagination, add `order=time` and pass both `before` and `beforeEpoch` from the response. Use `kind=feed` or `kind=diaper` to filter entries before pagination. Chronological responses include `totals` as [feeds, diapers] across the entire requested range, regardless of the type filter. `people` counts the filtered entries as [unknown, first author, second author]. The detailed rows are `[id,epoch,kind,subtype,quantity,fullness,notes,stoolColor,stoolTexture,seediness,revision,caregiver]`. For a breastfeed, `fullness` holds the side.
- `GET /api/search?q=<note text>` searches retained care notes for a substring. ASCII letter case is ignored. Results use the chronological history format, newest first, with the same `before` and `beforeEpoch` pagination.

## Saving care

Send `POST /api/feed` or `POST /api/diaper` with the client header and form encoding above. A successful response includes updated status and `savedId`.

| Field | Value |
| --- | --- |
| `epoch` | Event time in UTC Unix seconds |
| `generation` | The value of `dataGeneration` when the event was queued |
| `requestId` | Numeric retry identifier |
| `subtype` for feeds | 1 breastfeeding, 2 bottled breast milk, 3 formula |
| `quantity` | Whole minutes for nursing or tenths of a US fluid ounce for bottles. A 2.5 oz bottle uses `25`. |
| `subtype` for diapers | 1 wet, 2 dirty, 3 both |
| `fullness` for diapers | 1 light, 2 medium, 3 heavy |
| `side` for breastfeeding | 1 left, 2 right, 3 both. Optional. |
| `stoolColor`, `stoolTexture`, `seediness` | For dirty or mixed diapers. Use 1–8, 1–6, and 1–3 respectively, in dashboard option order. |
| `notes` | Up to 160 UTF-8 bytes |
| `caregiver` | Who logged it: 1 for the first author, 2 for the second, 0 or omitted when unknown. An edit keeps the original value. |

Zero means unspecified for optional numeric details. Retry a new entry with its original `requestId` and `epoch`. The device retains this identity across edits and restarts while the entry remains in the log. An earlier generation returns HTTP 412 after reset.

### Edit or remove an entry

To edit, send the updated fields to the original endpoint with the entry's `id`, current `revision`, and a new nonzero `requestId`.

- `POST /api/delete` removes an existing entry. It uses the same request fields as `POST /api/undo` and returns a conflict if the entry was edited after the supplied revision.
- `POST /api/undo` accepts the same client header and form encoding, with `id`, the current `revision`, and a new numeric `requestId`. It removes a newly saved entry from history and export. To undo an edit, submit the previous fields with the edited revision.

## Nursing timer


- `POST /api/feed-timer` takes `id`, `epoch`, `generation` and an optional `caregiver` (0–2) for who started it. Reuse the timer ID when refreshing. A zero epoch stops the matching timer. The shared state expires after two hours without a refresh. The phone that started the timer retains the session.

## Firsts, family and garden

- `GET /api/family` returns birth (YYYYMMDD or zero), revision, generation and letters as [slot, id, Unix seconds, trigger, text, from, to]. From and to are 0 for anyone, or 1–2 for an author. POST with X-Nursery-Client set to 1 and current revision and generation. Use slot 0 and birth for the birthday, slots 1…8 with when, trigger (0 scheduled, 1 feed, 2 diaper), text, from and to for letters, or slot and remove=1 for deletion.
- `GET /api/firsts?before=0` returns the newest 12 memories as `[id, epoch, author, text]` rows in `firsts`. Request the returned `before` cursor until it is zero.
- `POST /api/firsts` requires `X-Nursery-Client: 1` and form fields `id` (nonzero 32-bit unsigned integer), `epoch` (Unix seconds), `author` (1 or 2 for the profile's first or second author), `text` (up to 240 UTF-8 bytes), and `generation` from the current status. Reuse the entire payload for retries. An outdated or missing generation returns 412.

- `GET /api/garden?start=…&end=…&night=…` accepts local midnight, next midnight and 5 am as Unix seconds. Returns daily counts, retained milestone evidence and generation/version stamps. `feedsBy` and `diapersBy` split the day's counts as [unknown, first author, second author]. `sharedNights` counts the nights on which both authors fed between midnight and five. `allFeeds` and `allChanges` count every retained feed and change, and `entries` counts both, for the progress toward the counted medals.

- `POST /api/garden` with the same day boundaries and current generation syncs earned dates and returns the medal slots. Until Midnight Club is earned the browser checks retained feed times and sends the matching epoch back for verification.

A shared night earns Tag Team, and the seventh earns Night Owls, when the POST runs on that day. See [garden.js](../NurseryCompanionWeb/dashboard/garden.js) for the medal slot order and local-time handling. The dashboard sends `start`, `end`, `night`, `generation` and `midnight` in the POST body. The first pass uses zero for `midnight`. If `feedTimes` contains a qualifying night feed, the second pass submits its epoch.

## Keepsakes

Hearts, one line a day, growth and signatures. Writes need `X-Nursery-Client: 1` and the current `generation`, and each successful write changes `keepsakeVersion` and returns `{"saved":true}`. A full store drops its oldest record. Days are local calendar days as `YYYYMMDD`.

- `GET /api/hearts` returns `hearts` as `[kind, id, from, epoch, at]`. Kind 0 is a feed, 1 a diaper change and 2 a First. `id` and `epoch` identify that entry, `from` is the author who sent the heart and `at` is when. `POST` takes the same fields, plus `remove=1` to take a heart back. Each author keeps one heart per entry. Up to 1024 are stored.
- `GET /api/lines?from=<day>&to=<day>` or `?days=<day>,<day>,…` (up to 16) returns `lines` as `[day, author, epoch, text]`. `POST` takes `day`, `author` (1 or 2), `epoch` and `text` up to 140 UTF-8 bytes. Each author keeps one line per day. Empty text removes it. Up to 800 are stored.
- `GET /api/growth` returns `growth` as `[id, day, grams, lengthMm, headMm, author]`, with 0 for anything not measured. `POST` takes `id` (0 for a new measurement), `day`, `grams` (up to 30000), `length` (mm, up to 1500), `head` (mm, up to 700) and `author` (0–2), with at least one measurement. Use `id` and `remove=1` to delete. Up to 200 are stored.
- `GET /api/signatures` returns `signatures` as two SVG path strings for the first and second author, empty when unsigned. `POST` takes `author` and `path`: up to 1800 characters of `M`, `L`, `Q`, `C`, `Z` commands and numbers in a 300 × 100 box. An empty path removes it.

## Climate and lights

- `GET /api/trend` returns `{stepMinutes,ageMinutes,points}`. Points are oldest first, in tenths of °C and tenths of percent relative humidity. A `null` point marks an unsuccessful reading. Add `details=1` for `{stepSeconds,uptimeSeconds,session,samples}`. The timestamped samples use `[sampleUptimeSeconds,temperatureTenthsC,humidityTenthsPercent]` with null readings for failed samples. Add `details=2` for flash-backed readings with `nowEpoch` and `[sampleEpoch,temperatureTenthsC,humidityTenthsPercent]` rows. A `nowEpoch` of zero means the clock has yet to be set. `POST /api/trend/clock` accepts `epoch` (Unix seconds) with the usual `X-Nursery-Client: 1` header and sets the clock for that boot.

The status response includes `lights` as [revision, brightness, mode, flags, start minute, end minute, overnight limit, local minute]. Local minute is −1 before synchronization. The browser sends generation-checked `POST /api/lights` requests with actions save, clock or cue. Saves also check the lighting revision. Only changed settings are written to flash. See `dashboard/lights.js` and `Flowers.h`.

Use `action=clock` with `seconds` since local midnight. For `action=save` include `seconds`, `revision` and all six settings. For `action=cue` use `id` 4–11 from the [cue enum](../NurseryCompanionWeb/Flowers.h). All actions take `generation`.

| Field | Values |
| --- | --- |
| `level`, `night` | 0–100 percent |
| `mode` | 0 Fireflies, 1 Breathing, 2 Duet, 3 Moonlight, 4 Occasions |
| `flags` | Bit mask combining 1 celebrations, 2 timer, 4 schedule, 8 visitor |
| `start`, `end` | 0–1439 minutes since midnight. Use distinct values with scheduling enabled. |

## Export, restore and reset

- `GET /api/export.csv` downloads all retained care entries, oldest first, with UTC timestamps, details, notes and who logged each one. Optional `start` and `end` select a range of up to 26 hours. Add `kind=feed` or `kind=diaper` to export only that type. Spreadsheet-style formula prefixes in notes are escaped in the export.
- `GET /api/backup` downloads a care log backup: `NURSERY4`, the record count and body length as little-endian 32-bit numbers, the body, then an FNV-1a checksum of the body. The body is each 32-byte record from [Timeline.h](../NurseryCompanionWeb/Timeline.h), with its note offset set to zero, followed by its note.
- `GET /api/update` returns a one-time `nonce` (32 hex digits) and the free firmware `space`, or 404 when the build has no update key. `POST /api/update` takes the firmware as a multipart file named `firmware`, with `X-Nursery-Client: 1`, `X-Update-MD5` (hex), `X-Update-Size` and `X-Update-Proof`: the hex HMAC-SHA256, under the build's update key, of the nonce bytes, MD5 bytes and size as a little-endian 32-bit number. Each nonce allows one attempt for two minutes. Updates work only over home Wi-Fi, never during a feed timer or restore. The board restarts into the new firmware after a 200 response and keeps the old one otherwise. [clover.py](../tools/clover.py) `upload --wifi` does all of this.
- `POST /api/restore` accepts the backup as a multipart file named `backup` for an empty log. Send `X-Nursery-Client: 1` and a unique nonzero numeric `X-Nursery-Restore` value for the upload. A nonempty destination returns 409.

**Destructive operations** · Read [reset scope](data.md#reset) first. The dashboard uses `POST /api/reset/prepare` and `POST /api/reset/commit` with two delayed confirmations. Preparation returns a short-lived token tied to the reset kind and client address. Commit requires that same kind and token within 60 seconds. Use the Settings flow for ordinary resets.
