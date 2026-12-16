[Clover](../README.md) / [Guides](README.md) / Dashboard

# A day with Clover

<img src="demo.png" width="250" align="right" alt="Today with the room, last feed, last diaper and garden">

## Who's using this phone

The first time a browser opens Clover, it asks who is here with your child. Choose one of the two authors from the profile, or **Someone else** for a visitor or helper. The browser remembers the choice, so every feed, change, First and letter saved there carries that name without asking. Tap the name in the header, or **Settings → Style → You**, to switch.

- **Today** greets you by name. The last-care cards and recent activity show who logged each entry, and another phone's nursing timer shows who started it.
- **Journal** rows show who logged them, and the day's totals show how the care was shared. Edits keep the original name. The CSV export adds a `logged_by` column.
- **Letters** go from one parent to the other. See [family letters](#book-firsts-and-family-letters).

There is no password. The choice is a convenience stored in this browser, not a lock. Entries from earlier firmware, and from a guest, have no name.

## Today

Tap **Log feed** or **Log diaper**. Choose the type and any details you know. **Add details** lets you add notes or change the time. Leave the time blank to use the current time.

- **Bottle** · **Use last bottle** fills in the previous type and amount. Review both before saving.
- **Nursing** · Choose **Start timer**. The browser that starts it controls and saves the session. Other connected phones can see that a timer is running. Use the original browser and dashboard address to resume. **Stop timer** fills in the start time and rounded minutes.
- **Diaper** · For dirty or wet-and-dirty changes, **Poo details** includes color, texture, and seediness.

**Recent activity** lists the three latest saves. Tap a row or a last-care card to see the journal. If a save is interrupted, see [pending entries](data.md#pending-entries).

<br clear="right">

## Journal

Open the date picker to review a day or the last 24 hours. Filter by **All**, **Feeds**, or **Diapers**. **Export view** keeps the selected date range and filter.

To catch up, choose the day and **Add missed entry**. To correct a record, open the row and choose **Edit** or **Delete**. The journal offers **Undo** after a save. The browser remembers the date and filter in the address.

## Room

Choose **1 hour**, **6 hours**, or **24 hours** to see highs, lows, and gaps. Select a point on the chart or use the arrow keys, **Previous**, and **Next**. **Latest** resumes following new readings.

Clover keeps 24 hours of 10-minute samples. The dashboard supplies the local clock after boot. The first sample is saved promptly, then every third sample is written to flash. A power loss can lose the last two unsaved samples. **Export room readings** saves the visible range as CSV with Fahrenheit and relative humidity. Missing values are blank. Timestamps are UTC or estimated if the clock is unavailable.

## Book: Firsts and family letters

<img src="bloom-public.png" width="218" align="right" alt="Celebration for a saved First">

Enter a memory. It is signed with the name chosen for this browser. A guest chooses who is writing. **Happened on** defaults to today and accepts earlier dates. Drafts survive reloads in that tab when session storage is available. **Revisit** replays a memory without saving a duplicate.

Add a birthday under **Settings → Style** for age captions. The medal collection shows the latest achievements first. Tap a medal to replay it. The board remembers 13 care and memory milestones even after log rollover. Five age milestones follow the birthday, including corrections.

The first sync uses retained events in save order and dates a medal with the qualifying event. Midnight Club checks feeds between midnight and 5 a.m. in the phone’s local time. An older browser-only award with no matching feed is marked undated.

<br clear="right">

Under **Settings → Style → Letters**, write up to eight letters of 400 UTF-8 bytes each. A new letter is from you and, by default, for the other parent. Choose **Everyone** to share it with every phone except your own. Schedule a time, or deliver it after the reader's next feed or change. Clover checks delivery while the dashboard is open. The letter appears on Today and stays in **Letters for you**. Editing reschedules it and keeps the original writer. A letter waiting for you shows as **Sealed for you** in the editor. That keeps the surprise, but anyone who chooses your name can open it.

## Print the keepsake book

<img src="book-cover.png" width="245" align="right" alt="Clover under a crescent moon on the book cover">

1. Open **Book → Keep a copy**. For printing on both sides, select **Double-sided binding** before downloading.
2. Choose **Download book**. The offline HTML combines memories and medals by month, oldest first. **Plain text** exports the same timeline without the illustrations.
3. Open the HTML in a browser. Print or save as PDF on **US Letter**, portrait, actual size (100%), with no extra margins, browser headers or footers.
4. For single-sided printing, bind on the left. For duplex, keep the cover first and flip on the **long edge** so the wider inner margins alternate correctly. Try the first sheet before printing the entire book.

The book leaves about an inch for binding. Short chapters include space to write by hand. The [care backup](data.md) does not include the book.

<br clear="right">

## Garden, celebrations and settings

Tap Clover to say hello. Feeds add flowers and changes add butterflies that become fireflies in the evening. **Today’s garden** or **Goodnight garden** shows a reflection. The illustration displays up to 28 flowers and 28 visitors while the totals show all entries for that local day.

In **Settings → Style**, choose **System**, **Light**, or **Dark**. **Storybook** celebrations wait for a tap. **Compact** keeps the journal visible. Reduced motion uses short confirmations. The optional chime is off by default. The sealed letter plays on the first visit and can be replayed with **Read the dedication**.

## Lights

Select **Settings → Lights** after [wiring both LEDs](wiring.md). Brightness sets the maximum. **Off** stops both lights. The preview lasts 15 seconds. The controls do not change the board's built-in LEDs.

| Trigger | Response |
|---|---|
| Everyday glow | Fireflies drift independently. Breathing pulses together. Duet alternates. Moonlight holds steady. Occasions only leaves the flowers dark between events. |
| New feed, diaper or First | Together, alternating, or staggered then together. Edits, duplicate retries, pending queue sync and restores stay silent. |
| Shared nursing timer | Slow paired breathing until stopped, discarded or expired. A celebration temporarily takes priority. |
| Open a letter, medal or garden | A double heartbeat, a rising pair or a long fade. The letter editor preview stays silent. |
| First dedication confirmation or monthly birthday | A staggered bloom or birthday wave. Birthday checks and rare visits run in the visible garden, once per browser per day at most. |
| Clover’s firefly | A rare visitor leaves Today for the left flower. Follows browser Reduce Motion. |

The settings apply to both phones and survive a data reset. A factory reset clears them. Quiet hours default to 22:00–07:00 with an overnight limit of 0%. The schedule uses the phone's local clock, refreshed about every ten minutes while a dashboard is active. After a restart, scheduled lights wait in darkness for the dashboard clock. Once set, the board runs the schedule independently. Reopen the dashboard after a clock change. Quiet hours suppress automatic celebrations and visitors. The lower of the overnight and master limits applies to everyday lighting, the timer and manual tests.

## Device information

Open Settings to check the Wi-Fi address, signal, sensor, uptime, RAM and flash space. On home Wi-Fi, **Open QR label** gives you a printable 29 mm square, including its white border. Test the address on your phone before attaching it to the case.
