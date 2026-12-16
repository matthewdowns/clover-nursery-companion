[Clover](../README.md) / [Guides](README.md) / Dashboard

# A day with Clover

<img src="demo.png" width="250" align="right" alt="Today with the room, last feed, last diaper and garden">

## Who's using this phone

The first time a browser opens Clover, it asks who is here with your child. Choose one of the two authors from the profile, or **Someone else** for a visitor or helper. The browser remembers the choice, so every feed, change, First and letter saved there carries that name without asking. Tap the name in the header, or **Settings → Style → You**, to switch.

- **Today** greets you by name. The last-care cards and recent activity show who logged each entry, and another phone's nursing timer shows who started it.
- **Journal** rows show who logged them, and the day's totals show how the care was shared. Edits keep the original name. The CSV export adds a `logged_by` column, and a `breast_side` column for nursing.
- **Letters** go from one parent to the other. See [family letters](#book-firsts-growing-and-family-letters).

There is no password. The choice is a convenience stored in this browser, not a lock. Entries from earlier firmware, and from a guest, have no name.

### On the home screen

Add Clover to the phone's home screen to open it full screen with its own icon. On an iPhone, open the dashboard in Safari, tap **Share**, then **Add to Home Screen**. On Android, use Chrome's menu and **Add to Home screen**. A phone using Clover in the browser shows these steps once on Today, and **Settings → Style → On your home screen** keeps them. The home-screen app keeps its own storage, so it asks who you are once, and plays the dedication once, the first time it opens.

## Today

Tap **Log feed** or **Log diaper**. Choose the type and any details you know. A new feed starts on the type of the last feed. Under **When**, keep **Now**, or tap **10 min ago**, **30 min ago** or **1 hr ago** when you log late. **Other time** opens a date and time field. **Add details** holds the notes.

- **Bottle** · **Use last bottle** fills in the previous type and amount. Review both before saving.
- **Nursing** · Choose **Left**, **Right** or **Both**. Within half a day of a one-sided feed, the other side is already chosen, and the Last feed card shows which side is next. Choose **Start timer**. The browser that starts it controls and saves the session. Other connected phones can see that a timer is running. Use the original browser and dashboard address to resume. **Stop timer** fills in the start time and rounded minutes.
- **Diaper** · For dirty or wet-and-dirty changes, **Poo details** includes color, texture, and seediness.

Once the past day has a few feeds, the Last feed card also shows the usual gap between them, such as **Every ~2h 40m**. A top-up within 45 minutes counts with its feed, and gaps over eight hours are left out.

**Recent activity** lists the three latest saves. Tap a row or a last-care card to see the journal. If a save is interrupted, see [pending entries](data.md#pending-entries).

Below the garden, a few cards come and go:

- **While you slept** · When you open Clover three or more hours after you last looked, it gathers what the other parent logged meanwhile. **Send a heart** thanks them for every entry at once.
- **Hearts** · Open the other parent's entry in the journal, or their First in the book, and choose **Send a heart**. They see who sent it next time they open Clover, and the entry keeps a small heart. Tap again to take it back.
- **Today in one line** · Each parent can keep one short line a day, up to 140 bytes, and see the other's. The lines collect in the book.
- **On this day** · Lines and Firsts from a week ago and from the same day in each of the past twelve months.
- **A chapter** · On each monthly birthday, a button on Today opens a summary of the month: feeds and changes, who logged them, night feeds, nursing time, bottles, the busiest day, new Firsts and the latest weight.

<br clear="right">

## Journal

Open the date picker to review a day or the last 24 hours. Swipe sideways on the journal, or use the arrows, to move a day at a time. Filter by **All**, **Feeds**, or **Diapers**. **Export view** keeps the selected date range and filter.

To catch up, choose the day and **Add missed entry**. To correct a record, open the row and choose **Edit** or **Delete**. The journal offers **Undo** after a save. The browser remembers the date and filter in the address.

## Room

Choose **1 hour**, **6 hours**, or **24 hours** to see highs, lows, and gaps. Select a point on the chart or use the arrow keys, **Previous**, and **Next**. **Latest** resumes following new readings.

Clover keeps 24 hours of 10-minute samples. The dashboard supplies the local clock after boot. The first sample is saved promptly, then every third sample is written to flash. A power loss can lose the last two unsaved samples. **Export room readings** saves the visible range as CSV with Fahrenheit and relative humidity. Missing values are blank. Timestamps are UTC or estimated if the clock is unavailable.

## Book: Firsts, growing and family letters

<img src="bloom-public.png" width="218" align="right" alt="Celebration for a saved First">

Enter a memory. It is signed with the name chosen for this browser. A guest chooses who is writing. **Happened on** defaults to today and accepts earlier dates. Drafts survive reloads in that tab when session storage is available. **Revisit** replays a memory without saving a duplicate.

Add a birthday under **Settings → Style** for age captions. The medal collection shows the latest achievements first. Tap a medal to replay it. The board remembers 15 care and memory milestones even after log rollover. Five age milestones follow the birthday, including corrections. Under the collection, **Next on the path** shows the three medals closest to being earned, with progress such as "19 of 25 feeds" or the days left until an age milestone. After you save a feed or change, its celebration shows the step it took toward the nearest one.

The first sync uses retained events in save order and dates a medal with the qualifying event. Midnight Club checks feeds between midnight and 5 a.m. in the phone’s local time. **Tag Team** goes to the first night both parents feed between midnight and five, and **Night Owls** to the seventh. Those two are checked while a phone has Clover open that day.

**Our days** lists the daily lines, newest first, sixty days at a time. **Growing** keeps weight in pounds and ounces, and length and head size in inches, with a weight chart. Tap **Edit** or **Delete** on a measurement to change it. A family build can add a birth story at the top of the book. See [family extras](personalization.md#add-family-extras).

<br clear="right">

Under **Settings → Style → Letters**, write up to eight letters of 400 UTF-8 bytes each. A new letter is from you and, by default, for the other parent. Choose **Everyone** to share it with every phone except your own. Schedule a time, or deliver it after the reader's next feed or change. Draw your signature under **Settings → Style → You**, and it closes your letters and the printed book. Clover checks delivery while the dashboard is open. The letter appears on Today and stays in **Letters for you**. Editing reschedules it and keeps the original writer. A letter waiting for you shows as **Sealed for you** in the editor. That keeps the surprise, but anyone who chooses your name can open it.

## Print the keepsake book

<img src="book-cover.png" width="245" align="right" alt="Clover under a crescent moon on the book cover">

1. Open **Book → Keep a copy**. For printing on both sides, select **Double-sided binding** before downloading.
2. Optionally, choose **Add photos**. They are resized on the phone and go into this download only, two to a page. Clover never stores them.
3. Choose **Download book**. The offline HTML combines memories, medals and daily lines by month, oldest first, with each month's care totals under its heading. It adds the birth story, if there is one, a growth chart and table, the photos and both signatures. **Plain text** exports the memories, medals and lines without the illustrations.
4. Open the HTML in a browser. Print or save as PDF on **US Letter**, portrait, actual size (100%), with no extra margins, browser headers or footers.
5. For single-sided printing, bind on the left. For duplex, keep the cover first and flip on the **long edge** so the wider inner margins alternate correctly. Try the first sheet before printing the entire book.

The book leaves about an inch for binding. Short chapters include space to write by hand. The [care backup](data.md) does not include the book.

<br clear="right">

## Garden, celebrations and settings

Tap Clover to say hello. Feeds add flowers and changes add butterflies that become fireflies in the evening. Each parent has their own: the first author's feeds bloom as blossoms and the second author's as buttercups, and the second author's butterflies are sky blue. The reflection shows how many each of you logged that day. **Today’s garden** or **Goodnight garden** shows a reflection. The illustration displays up to 28 flowers and 28 visitors while the totals show all entries for that local day.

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
