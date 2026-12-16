[Clover](../README.md) / [Guides](README.md) / Data

# Storage, backups and resets

**A care backup is not a complete device image.** Before changing boards or resetting, save the care backup and the keepsake book separately. Copy any letters you want to keep.

## What lives where

| Data | Location | How to keep a copy |
| --- | --- | --- |
| Feeds, changes, times and notes | NodeMCU flash | Download the care backup for restoration, or CSV for a spreadsheet |
| Firsts and earned medals | NodeMCU flash | Download the book or plain text. These are reading copies without an import option. |
| Birthday and up to eight letters | NodeMCU flash | Keep your own copy. The birthday determines age milestones. |
| Hearts, daily lines, growth and signatures | NodeMCU flash | Lines, growth and signatures are in the downloaded book. Hearts are not. |
| Photos for the book | The open browser tab only | They are part of each downloaded book and nowhere else |
| Room readings | NodeMCU flash and recent samples in RAM | **Room → Export room readings** |
| Wi-Fi and shared light settings | NodeMCU flash | Record settings separately if replacing the board |
| Unsynced entries, timer controls, who is using the browser, appearance, letter receipts, hearts already seen and the last visit | Browser at the original dashboard address | Sync or transfer pending entries before changing addresses |
| Name, dedication and author labels | [Local profile](personalization.md) and firmware | Keep the profile outside public version control |

The care log holds **24,576 slots**, about three and a half years at 18 feeds and changes a day. The next successful new save after it fills clears the oldest 1,024 slots. Notes count too: if records and notes together pass about 1 MB, which takes thousands of long notes, the oldest 1,024 slots clear early. Deleted records still use slots until rollover. See **Settings → Data → Local storage**. Firsts have a separate limit of 256 memories. Keepsakes keep up to 1,024 hearts, 800 daily lines and 200 measurements, each dropping its oldest record when full.

## Pending entries

If a save is interrupted, reopen the same address in the same browser. Choose **Resume feed** or **Resume diaper**, then **Retry save**.

If Clover goes offline while the page is open, use **Save on this device**. You can log another entry while one waits. Reconnect, tap the pending count, review the entries and choose **Sync entries**. They keep their original times. Unconfirmed entries remain in that browser.

The hotspot, LAN IP and local hostname have separate browser storage. To switch addresses, open **Settings → Data → Transfer pending entries** at the original address. Export the file, import it at the destination and select **Sync entries**. The file contains private notes and retry IDs.

## Export and restore

- **Settings → Data → Export full log (CSV)** downloads the retained care log. **Export view** in the journal downloads only the selected range and type.
- **Settings → Data → Back up or restore care log → Download backup** creates a restorable copy with notes, identities and retry history.
- **Book → Keep a copy** creates the [illustrated book](dashboard.md#print-the-keepsake-book) or plain text. Neither includes the letter collection.

To restore a care backup, open **Back up or restore care log** on a board with **zero slots used**. Choose the backup, review the entry count and date range, then select **Restore this backup**. Deleting entries individually does not empty the slots. Keep an independent copy of any data on the destination before resetting it.

## Reset

Both options under **Settings → Data** require two confirmations. Each button has a five-second countdown.

| Option | Cleared | Retained |
| --- | --- | --- |
| Reset data | Care log, room trends, Firsts, medals, hearts, daily lines, growth, signatures, birthday, letters, timers and pending entries | Wi-Fi, hotspot password, light settings and compiled profile |
| Factory reset | The same data plus saved network and lighting configuration | Installed firmware and compiled profile |

After a factory reset the board starts its setup hotspot. Send `?` at 115200 baud to see the new password. To remove **only** the saved home network, send `!` instead of using either reset.

Other browsers discard old pending entries and timers when they reconnect. The board rejects old-generation writes and the dashboard rejects old transfer files. You can still manually restore a previously downloaded care backup. Neither reset removes exported files or the profile built into the firmware. Reflash a generic build before giving a board to another family.
