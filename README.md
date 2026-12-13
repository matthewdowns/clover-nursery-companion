# Clover Nursery Companion

Clover is a local, USB-powered nursery journal for one child. An ESP8266 hosts the mobile dashboard, records feeds and diaper changes, and saves letters and milestones. A little rabbit tends the garden as your journal grows. Export an illustrated book to print and bind at home.

<p>
  <img src="docs/demo.png" width="24%" alt="Clover dashboard with sample room data">
  <img src="docs/bloom-public.png" width="24%" alt="Celebrating a new memory">
  <img src="docs/book-cover.png" width="38%" alt="Illustrated keepsake cover with Clover and flowers">
</p>
- [Firmware](NurseryCompanionWeb/) for NodeMCU with optional DHT22 and two LEDs
- [Blank enclosure, STL and 3MF files](hardware/) with editable geometry and a fit test
- [Wiring and setup](#phone-dashboard) and [local API](#local-api)

No cloud account or internet connection is required for normal use. The local HTTP dashboard has no login. Anyone on a network that can reach the device can read and modify family data. Keep it on a trusted network and do not expose it to the internet. This is a journal and room display, not a medical or safety monitor.

## Make it yours

The included sketch works as-is with “Baby” and two author labels. To make a personal build, install Python 3.10+ and copy `profile.example.json` to `profile.local.json` in the project root. Edit the copy in a text editor. Set the child's name, two author labels, the sender displayed on letters, the letter signature, the envelope greeting, the dedication and its closing. Use the same author order across upgrades so old memories retain their attribution.

From the project root run

```sh
python NurseryCompanionWeb/generate_dashboard_gzip.py --profile profile.local.json
```

Open **build/NurseryCompanionWeb/NurseryCompanionWeb.ino** in Arduino IDE and upload it. Rebuild after editing the profile. The generator reuses the bundled stylesheet. No Tailwind installation is needed for personal builds. Set the birthday separately in Settings on the device.

One build serves one child. Changing a name relabels the whole journal. It does not create another child's records. Export existing data before repurposing a board. The profile and generated build directory are ignored by Git. The compiled firmware still embeds the profile and serves it to connected clients. Keep profiles, personalized binaries and exported books private.

## Phone dashboard

Open `NurseryCompanionWeb/NurseryCompanionWeb.ino` for the USB-powered version. The NodeMCU creates a password-protected Wi-Fi network and serves the dashboard directly to a phone browser. The dashboard also exposes a small local HTTP API for a future native app.

1. Disconnect USB while wiring. Wire the temperature and humidity module's **VCC to 3V3**, **GND to GND**, and **DATA/S to D5**. Follow the module's labels. A bare DHT sensor needs a 4.7–10 kΩ resistor from DATA to 3V3. The sketch selects **DHT22 / AM2302**, the default for this build. Change `sensorType` to `DHT11` if your sensor is marked DHT11. The page and care log also work with the sensor disconnected.
2. Connect the NodeMCU by USB. In Arduino IDE, select **NodeMCU 1.0 (ESP-12E Module)**, the ESP8266 3.1.2 core, and your previous filesystem flash layout if you want to retain its logs. For a new board with 4 MB of flash, **4MB (FS:2MB OTA:~1019KB)** is suitable. Set **Erase Flash → Only Sketch**. Install Adafruit's **DHT sensor library** and **Adafruit Unified Sensor** if needed, then upload.
3. Open **Serial Monitor at 115200 baud** and send `?`. It prints the board's `Nursery-…` network name and its Wi-Fi password. On your phone, join that network. If the phone prompts you about internet access, choose to stay connected. Open **http://192.168.4.1** in the phone browser.
4. Tap **Log feed** or **Log diaper**, choose a type, and save. Add an amount or any other details you know. In a new feed, **Use last bottle** fills the most recent bottle type and recorded amount so you can review them before saving. In a dirty or wet-and-dirty diaper, open **Poo details** to log color, texture, and seediness. Use **Add details** for notes or to choose an earlier time. A blank time records the current time. If a new feed or diaper save is interrupted, reopen the dashboard in the same browser and tap **Resume feed** or **Resume diaper**, then **Retry save**. If the dashboard is already open when the NodeMCU goes offline, use **Save on this device** to hold a new entry in the browser. Choose **Log another feed** or **Log another diaper** from a saved entry to capture another while it waits. After reconnecting, open the same dashboard address in the same browser. The navigation shows how many entries are waiting to sync. Tap the count to review that queue, then tap **Sync entries** to send it to the shared journal with the original times. If a sync is interrupted, any unconfirmed entries stay in the browser. Use **Review pending entries** to open any queued feed or diaper and check its time and details before retrying it. To move pending entries to the other dashboard address, keep the original page open and use **Settings → Data → Transfer pending entries** to export. Open the destination address, import the same file, and then choose **Sync entries**. The transfer file includes notes and the original retry IDs. For breastfeeding, **Start timer** stores the start time in that browser. The feed card shows elapsed time while the timer runs and the final duration until you save. Open the same dashboard address on the same phone to resume. **Stop timer** fills in the start time and duration, rounded to whole minutes. The phone that started the timer controls it. The other phone can see an active timer while connected to the NodeMCU. The completed feed is shared after saving to the NodeMCU.
5. **Today → Recent activity** shows the latest three saved care events. Tap one to open its full journal entry. **Care journal** opens to the local day on your phone. Tap **Last feed** or **Last diaper** to jump to the day it was logged with the journal filtered to that type. Open a past day and choose **Add missed entry** to log a feed or diaper on that date. Enter the time before saving. Use the arrows to browse days, or tap the date to jump to another day, see the last 24 hours, or export the current view as CSV. Use **All**, **Feeds**, or **Diapers** to filter the entire selected period. The selected date or rolling range and the filter are saved in the address, so a reload or bookmark opens the same journal view. Daily and rolling views show counts for the selected filter. Switching tabs keeps your place in the journal. Opening a recent entry takes you directly to its day. Tap an entry to see its notes and details, then choose **Edit** to make a correction or **Delete** to remove it after confirming. **Undo** appears next to the save confirmation. If you add a missed entry or edit an existing one, look for it in the journal.

### Use your home Wi-Fi

1. While connected to the Nursery hotspot, open **http://192.168.4.1** and expand **Connect to home Wi-Fi**. Enter the name and password of your password-protected **2.4 GHz** home network, then tap **Join Wi-Fi**.
2. The NodeMCU restarts. Rejoin your home network on the phone and open [nursery-companion.local](http://nursery-companion.local/). If your phone cannot resolve the name, send `?` in **Serial Monitor at 115200 baud** and open the full `http://` address it prints.
3. The dashboard opens directly. Anyone who can reach that address can view the dashboard and log entries. The setup form is available on the password-protected hotspot.

If the saved home network is unavailable at startup or drops out, the NodeMCU opens the Nursery hotspot after about 15 seconds and keeps trying. When home Wi-Fi returns, it closes the hotspot and resumes serving the dashboard at its home address. Any pending entries stay in the browser at the address where you entered them. The dashboard checks less often during an outage. Use **Retry connection** to check immediately. To forget a working home network and return to the hotspot, send `!` in Serial Monitor. This removes the saved network settings. Feed and diaper records stay on the board. If your router changes the device's LAN address, send `?` for the new address.

For standalone use, power the NodeMCU through its micro-USB port with a 5 V USB wall charger.

### Flower lights

Unplug USB before wiring. Use two ordinary two-lead diffused amber or warm-white LEDs. Each LED gets its own 2.2 kΩ resistor. Left and right are from the front of the finished enclosure. The order reverses when looking at the back of the lid.

```text
NodeMCU D7 (GPIO13) --- 2.2 kΩ --- long leg (+) LEFT  short leg (-) --- GND
NodeMCU D6 (GPIO12) --- 2.2 kΩ --- long leg (+) RIGHT short leg (-) --- GND
```

The short legs can share a ground pin. Keep D5 for the DHT data wire. Insulate the exposed leads and leave enough slack to open the lid. Reconnect USB and use **Settings → Lights → Gentle · 8% → Test L → R** before gluing the LEDs. Each flower gets three seconds. Quiet hours can block the test. LEDs vary, so adjust from a low setting. The NodeMCU's own hardware LEDs are separate.

**Brightness** is the upper limit for all patterns. The full slider range maps to at most 4080 of 16368 PWM steps for a soft glow. The firmware updates fades about every 10 ms and smooths transitions between patterns. The slider animates the illustration as you drag and saves to the board on release. The preview runs for 15 seconds. **Off** sets the master to zero immediately and cancels effects. Wi-Fi connection no longer lights D6.

| Trigger | Response |
|---|---|
| Everyday glow | Fireflies drift independently. Breathing pulses together. Duet alternates. Moonlight holds steady. Occasions only leaves the flowers dark between events. |
| New feed, diaper or First | Together, alternating, or staggered then together. Edits, duplicate retries, pending queue sync and restores stay silent. |
| Shared nursing timer | Slow paired breathing until stopped, discarded or expired. A celebration temporarily takes priority. |
| Open a letter, medal or garden | A double heartbeat, a rising pair or a long fade. The letter editor preview stays silent. |
| First dedication confirmation or monthly birthday | A staggered bloom or birthday wave. Birthday checks and rare visits run in the visible garden, once per browser per day at most. |
| Clover’s firefly | A rare visitor leaves Today for the left flower. Follows browser Reduce Motion. |

The settings apply to both phones and survive a data reset. A factory reset clears them. Quiet hours default to 22:00–07:00 with an overnight limit of 0%. The schedule uses the phone's local clock, refreshed about every ten minutes while a dashboard is active. After a restart, scheduled lights wait in darkness for the dashboard clock. Once set, the board runs the schedule independently. Reopen the dashboard after a clock change. Quiet hours suppress automatic celebrations and visitors. The lower of the overnight and master limits applies to everyday lighting, the timer and manual tests.

The direct hotspot has no internet uplink. A storage or sensor problem is shown on the page. Care events are stored locally. The rolling log holds up to 4,096 records. When full, it clears the oldest 512 slots as part of the next successful new save. **Settings → Data → Local storage** shows slots used and capacity. Deleted entries keep their slots until they roll off. Tap the journal date and choose **Export view** to download all entries matching its date range and feed or diaper filter. Open **Settings → Data → Export full log (CSV)** for a backup of all retained entries. Dirty and wet-and-dirty diaper entries can include optional color, texture, and seediness, which appear in the timeline and CSV export. Editing, deleting, or undoing a care entry preserves the other records.

Open **Room** for current temperature, humidity, and their history. Choose **1 hour**, **6 hours**, or **24 hours** to change the chart range and its high and low readings. The reading count and shaded gaps show how much of the range has data. The NodeMCU keeps up to 24 hours of 10-minute readings. The first dashboard visit after startup sets the device clock locally and dates the readings collected since boot. The first new sample is saved promptly, then every third sample triggers a checkpoint to LittleFS. A sudden outage can interrupt the last two unsaved readings. Use **Previous** and **Next** to step through readings. Tap a chart or use its arrow keys to choose a specific point. Choose **Latest** to jump to the newest reading and follow new samples as they arrive. **Export room readings** downloads the selected range as CSV with UTC timestamps, Fahrenheit, and relative humidity. Missing measurements are blank. If the device clock is unavailable, the export uses the estimated times shown in the chart.

Use the gear icon to open **Settings**. Under **Style → Appearance**, choose **System**, **Light**, or **Dark** for this browser. Settings also shows the current Wi-Fi network, IP address, signal strength, filesystem space, sensor state, uptime, and free RAM. On home Wi-Fi, **Open QR label** opens a printable SVG for the enclosure. Print at actual size for a 29 × 29 mm label, including the white border.

The dashboard source is in `NurseryCompanionWeb/dashboard/`. The generator bundles the dashboard HTML, Tailwind stylesheet, lights, garden, stories and book modules. After editing it, run the following from the project folder with the Tailwind CSS 4.1.18 CLI on your PATH. You can also pass the path of a standalone Tailwind CLI executable.

```sh
python NurseryCompanionWeb/generate_dashboard_gzip.py --tailwind tailwindcss
```

This generates `Dashboard.h` and `DashboardGzip.h` together. The generated files are included so you can upload from Arduino IDE without installing Tailwind. The NodeMCU serves all styles locally and sends gzip to browsers that accept it.

Under **Settings → Data → Back up or restore care log**, choose **Download backup** to save the full journal. On a fresh or empty NodeMCU running this firmware, choose that file, review its entry count and date range, and select **Restore this backup**. Restore requires zero care log slots in use. Deleted entries keep their slots until rollover. The backup preserves notes, record identities, and the retry history. CSV remains available for spreadsheets.

### Clover’s garden

Tap Clover on Today, or tap a few times in a row. Saved feeds add flowers and changes add butterflies that turn into fireflies in the evening. Open **Today’s garden** or **Goodnight garden** for a moonlit reflection. Counts use the phone’s local day. The artwork shows up to 28 of each, with the full counts in the reflection.

Under **Settings → Style → Baby’s story**, set an optional birthday for age captions in Today, Firsts and the downloaded book. Write and preview up to eight **Letters from Dad** (400 UTF-8 bytes each). Schedule a time on your phone or choose the next saved feed or change dated at or after the save time. A waiting letter appears on Today and stays in Firsts after opening. Delivery is checked while the site is open. There are no push notifications. Editing a letter schedules it anew.

The birthday and letters live on the NodeMCU. **Everyone with dashboard access can view and edit even scheduled letters.** Scheduling is a surprise in the interface, not encryption. Keep separate copies if you want to preserve them. The care log backup and Firsts download do not include the letter collection. Both resets clear the birthday and letters.

**Firsts → Baby’s medals** lists earned medals newest first. Tap one to replay its celebration. **Firsts → Keep a copy** merges medals and memories in date order in the printable illustrated book and plain text. The book includes milestones, not every routine care entry. Use the CSV export for the full retained log.

The dashboard syncs 13 care and memory milestones to a 52-byte file on the NodeMCU. The first sync reconstructs dates from available records in save order, using the event time on the qualifying entry. The first feed between midnight and 5 am uses the phone’s local time zone. A legacy browser-only Midnight Club award without a matching retained feed is marked undated. Already earned medals survive edits, deletion and log rotation. The five age medals follow the saved birthday, including corrections. The care backup does not contain the medal file. Save a book before resetting the device.

Letter read receipts and delivery history are browser-local. The optional chime in Style is off by default and generated on your phone.

The lid QR opens the dashboard with a sealed letter on the first visit. Tap the wax seal to read the dedication, then **Step into Baby’s garden** to enter. **Settings → Style → Read the dedication** replays it from the sealed envelope. Reduced motion skips the unfolding animation. Use **Today**, **Journal**, **Room**, and **Firsts** in the bottom navigation on phones and the top navigation on desktop.

The **Today** feed card shows when another browser has a running breastfeeding timer. The browser that starts the timer controls and saves the session.

Under **Settings → Style → Celebrations**, choose **Storybook** for a full-screen scene or **Compact** for a brief confirmation. Reduce Motion uses compact confirmations automatically. Previews don’t add records or advance the rotation for saved entries.

Each feeding and diaper option shuffles its own 24 titles and 20 messages independently. The small heading follows the logged time in the phone’s local time zone. Firsts retain your exact words and rotate the surrounding text. The garden draws from five sets of reflections based on the day’s entries. A browser stores numeric shuffle positions locally so reopening the app keeps your place. Replaying a memory uses a separate rotation.

Open **Firsts** to write a memory as Mom or Dad. **Happened on** defaults to today. Choose an earlier date if you’re catching up. A draft stays in this tab across reloads when session storage is available. Tap **Save memory** to add it to the device. **Revisit** opens a saved memory without adding another entry.

Use **Download book** to keep an illustrated, offline HTML copy, ordered by when each memory happened. Open it in a browser and print on US Letter in portrait at actual size with browser headers and footers off. Use no extra margins. The book includes a left binding margin of about one inch. For duplex pages, check **Double-sided binding** before downloading, then print on both sides, flipping on the long edge. Keep the cover in the print sequence so the binding edge alternates correctly. The cover, botanical artwork, and page breaks are part of the offline file. **Plain text** downloads the same timeline as text. Both files contain private notes, so keep them somewhere private. The device holds up to 256 memories. Download these separately from the care log backup before resetting the board.

Under **Settings → Data → Reset**, **Reset data** clears the care log, stored room trends, firsts, medals, birthday, letters, and any legacy handoff data, then restarts on the saved Wi-Fi. **Factory reset** also clears the saved Wi-Fi and hotspot password, then restarts in setup hotspot mode. Send `?` in Serial Monitor at 115200 baud to see the new hotspot password. Each confirmation has a five-second countdown. A data reset removes pending care entries and feeding timers from the current browser and from other browsers when they reconnect. The device rejects pending writes from before the reset, and the dashboard rejects older pending-entry transfer files. Downloaded care backups can still be restored manually.

### Local API

The status response includes `lights` as [revision, brightness, mode, flags, start minute, end minute, overnight limit, local minute]. Local minute is −1 before synchronization. The browser sends generation-checked `POST /api/lights` requests with actions save, clock or cue. Saves also check the lighting revision. Only changed settings are written to flash. See `dashboard/lights.js` and `Flowers.h`.

- `GET /api/status` returns `temperatureC` and `humidity` (numbers or `null`), `sensorError` and `storageReady` (booleans), and `lastFeed` and `lastDiaper` (UTC Unix seconds, or `0` if empty). The `sampleAgeSeconds` field gives the age of the last successful sample, or `null` before the first. When a sensor read fails, the last good sample is returned with `sensorError: true`. `historyVersion` changes after successful writes. `feedDetails` contains the latest feed subtype and quantity. `bottleDetails` contains those values for the latest bottle feed, or zeroes when none is recorded. `recentCare` lists up to three newest retained care events as `[id, epoch, kind, subtype, amount]`. Amount uses the feed quantity or diaper fullness. `diaperDetails` contains the latest diaper subtype and fullness.
- `POST /api/garden` with the same day boundaries and current generation syncs earned dates and returns the medal slots. Until Midnight Club is earned the browser checks retained feed times and sends the matching epoch back for verification.
- `GET /api/garden?start=…&end=…&night=…` accepts local midnight, next midnight and 5 am as Unix seconds. Returns daily counts, retained milestone evidence and generation/version stamps.
- `GET /api/family` returns birth (YYYYMMDD or zero), revision, generation and letters as [slot, id, Unix seconds, trigger, text]. POST with X-Nursery-Client set to 1 and current revision and generation. Use slot 0 and birth for the birthday, slots 1…8 with when, trigger (0 scheduled, 1 feed, 2 diaper) and text for letters, or slot and remove=1 for deletion.
- `GET /api/firsts?before=0` returns the newest 12 memories as `[id, epoch, author, text]` rows in `firsts`. Request the returned `before` cursor until it is zero.
- `POST /api/firsts` requires `X-Nursery-Client: 1` and form fields `id` (nonzero 32-bit unsigned integer), `epoch` (Unix seconds), `author` (1 for Mom or 2 for Dad), `text` (up to 240 UTF-8 bytes), and `generation` from the current status. Reuse the entire payload for retries. An outdated or missing generation returns 412.
- `GET /api/feed-timer` returns the shared timer ID and start time, or zeroes when no timer is active.
- `GET /api/device` reports the connection mode, network name, IP address, signal when on home Wi-Fi, sensor model and state, uptime, flash size and free RAM, and filesystem capacity and free space. Filesystem byte values are zero if unavailable. `careSlotsUsed` includes deleted entries and is null if the log is unavailable. `careSlotLimit` and `careEvictBatch` give the capacity and the number of slots cleared per rollover. `dashboardUrl` is the local dashboard URL after the name is registered, or an empty string.
- `GET /api/today?start=<epoch>&end=<epoch>` returns `[epoch, kind]` entries in the given UTC range, including the start and excluding the end. Kind `0` is a feed and kind `1` is a diaper change. Add `details=1` for a page of up to 12 detailed rows in `{events,before}`. Pass the returned `before` ID to fetch the next page. For chronological pagination, add `order=time` and pass both `before` and `beforeEpoch` from the response. Use `kind=feed` or `kind=diaper` to filter entries before pagination. Chronological responses include `totals` as [feeds, diapers] across the entire requested range, regardless of the type filter. The detailed rows are `[id,epoch,kind,subtype,quantity,fullness,notes,stoolColor,stoolTexture,seediness,revision]`.
- `GET /api/search?q=<note text>` searches retained care notes for a substring. ASCII letter case is ignored. Results use the chronological history format, newest first, with the same `before` and `beforeEpoch` pagination.
- `GET /api/week?edges=<eight comma-separated UTC Unix seconds>` returns seven `[feeds, diapers]` pairs from oldest day to newest. Each bucket includes its starting boundary and excludes its ending boundary. Pass local midnights converted to UTC to keep the right dates through daylight saving changes.
- `GET /api/export.csv` downloads all retained care entries, oldest first, with UTC timestamps, details, and notes. Optional `start` and `end` select a range of up to 26 hours. Add `kind=feed` or `kind=diaper` to export only that type. Spreadsheet-style formula prefixes in notes are escaped in the export.
- `GET /api/backup` downloads a versioned care log backup with an integrity check.
- `POST /api/restore` accepts the backup as a multipart file named `backup` for an empty log. Send `X-Nursery-Client: 1` and a unique nonzero numeric `X-Nursery-Restore` value for the upload. A nonempty destination returns 409.
- `POST /api/feed` and `POST /api/diaper` accept an `application/x-www-form-urlencoded` body containing `epoch=<UTC Unix seconds>` and the header `X-Nursery-Client: 1`. Optional form fields are `subtype` (feed: 1 breastfeeding, 2 bottled breast milk, 3 formula; diaper: 1 wet, 2 dirty, 3 both), `quantity` (integer minutes for breastfeeding or tenths of a US fluid ounce for bottles), `fullness` (diaper: 1 light, 2 medium, 3 heavy), `notes` (up to 160 UTF-8 bytes), and a numeric `requestId` for retries. Send the original `requestId` and `epoch` when retrying a new entry. The NodeMCU keeps this identity for retained entries across edits and restarts. Dirty and wet-and-dirty diapers also accept `stoolColor` (1–8), `stoolTexture` (1–6), and `seediness` (1–3), numbered in dashboard option order. Zero represents unspecified numeric fields. A successful save returns updated status with `savedId`. Keep the `dataGeneration` from `GET /api/status` with each queued entry and send it as `generation` when saving. A data reset changes it, and the device returns 412 for writes from an earlier generation. To edit an entry, also send its `id`, the current `revision`, and a new nonzero `requestId`. HTTP 400 indicates invalid fields, 403 a missing client header, 409 a conflicting retry, and 503 a storage failure.

- `POST /api/delete` removes an existing entry. It uses the same request fields as `POST /api/undo` and returns a conflict if the entry was edited after the supplied revision.
- `POST /api/undo` accepts the same client header and form encoding, with `id`, the current `revision`, and a new numeric `requestId`. It removes a newly saved entry from history and export. To undo an edit, submit the previous fields with the edited revision.
- `GET /api/trend` returns `{stepMinutes,ageMinutes,points}`. Points are oldest first, in tenths of °C and tenths of percent relative humidity. A `null` point marks an unsuccessful reading. Add `details=1` for `{stepSeconds,uptimeSeconds,session,samples}`. The timestamped samples use `[sampleUptimeSeconds,temperatureTenthsC,humidityTenthsPercent]` with null readings for failed samples. Add `details=2` for flash-backed readings with `nowEpoch` and `[sampleEpoch,temperatureTenthsC,humidityTenthsPercent]` rows. A `nowEpoch` of zero means the clock has yet to be set. `POST /api/trend/clock` accepts `epoch` (Unix seconds) with the usual `X-Nursery-Client: 1` header and sets the clock for that boot.

### Dashboard regression tests

The device-independent lighting engine can be tested with a C++14 compiler by compiling and running `tests/flowers.cpp`. It covers all modes and cues, the active timer input, the brightness cap, quiet-hour boundaries, zero output and timer wraparound.

For a fresh checkout, install Node.js and run `npm install --no-save --package-lock=false playwright@1.62.1`, then `npx playwright install chromium`. The generated dashboard headers are committed so a normal firmware build needs no Node.js or Tailwind installation.

After rebuilding the dashboard headers, run `node tests/journal.cjs`, `node tests/firsts.cjs`, `node tests/garden.cjs` `node tests/stories.cjs` and `node tests/lights.cjs` from the project root with Playwright and Chromium installed. Set `CHROMIUM_PATH` to use a local Chromium or Edge executable. The tests run against simulated data in an isolated browser with no connection to the board.

## License

Original software, artwork and enclosure design are available under the [MIT License](LICENSE). The compiled stylesheet includes [Tailwind CSS](THIRD_PARTY_NOTICES.md). Libraries, tools and other external dependencies retain their own licenses.
