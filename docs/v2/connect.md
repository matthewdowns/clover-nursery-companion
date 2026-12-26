[Clover](../../README.md) / [v2](README.md) / Connect other apps and devices

# Connect other apps and devices

Clover works on its own. You can also connect it to Siri, NFC stickers, Home Assistant or a script. Each one is optional and takes a few minutes. The baby on this page is called Wren.

| What you can do | What you need |
| --- | --- |
| Say ["Hey Siri, wet diaper"](#hey-siri-wet-diaper), and ask ["When did Wren last eat?"](#ask-clover) | An iPhone |
| [Tap a sticker](#stickers) by the changing table | An iPhone or an Android phone, and NFC stickers for about ten cents each |
| Press a wireless button, ask a speaker in the kitchen, or run the humidifier while the air is dry | [Home Assistant](#home-assistant), free software that runs a smart home |
| Save a [backup every night](#a-backup-every-night), or write a script | [A computer](#on-a-computer) |

Clover connects to all of them on your home network, without a cloud or an account.

## "Hey Siri, wet diaper"

**First, create a key** in the Clover app, on the iPhone that will use it:

1. Open **More**, then **Settings**, then **Siri, stickers, smart home**.
2. Tap **Log by voice: Siri**. What it needs is selected already.
3. Tap **Set up Siri**. The next page has the steps below, with a button to copy each text you paste. You can go to the other app and come back. The key in these steps is shown until you close Clover on this phone. After that, **Setup instructions** on the same page can create a new one.

**Then create the shortcut** in the **Shortcuts** app, which comes with the iPhone:

1. Tap **+**. Tap **New Shortcut** at the top, then **Rename**, and type `Wet diaper`. This is what you say to Siri.
2. Tap **Add Action**, search for **Get Contents of URL** and tap it. As its URL, type `http://clover.local/api/v2/log`.
3. Tap **Show More** and fill in:
   - **Method:** `POST`
   - **Headers:** add one. On the left type `Authorization`, and on the right paste your key.
   - **Request Body:** `JSON`. Add a **Text** field with `what` on the left and `wet` on the right.
4. Search for **Show Content** at the bottom, and tap it. Siri reads the answer aloud.
5. Tap the play button. The iPhone asks whether Shortcuts may find devices on your network, and whether this shortcut may connect to Clover. Always allow both.

Clover answers:

> Saved. Wet diaper, 2:10 pm.

The diaper is in the log. You can now say "Hey Siri, wet diaper" to your iPhone, HomePod or Apple Watch.

- If you say it twice within a minute, it's logged once.
- If something goes wrong, the answer says what to do.
- If Siri wants you to unlock the iPhone first, open the shortcut, tap the **i**, then **Privacy**, and turn on **Allow Running When Locked**.
- Away from home, the shortcut can't connect and nothing is logged.

### More shortcuts

Touch and hold **Wet diaper**, tap **Duplicate**, and give the copy a name. Then open it, change `wet`, and tap the play button once. The copy already has your key.

| Shortcut | Instead of `wet` | What it does |
| --- | --- | --- |
| **Dirty diaper** | `dirty` | |
| **Wet and dirty** | `both` | |
| **Bottle** | `bottle` | Logs the same amount as last time |
| **Feed** | `feed` | Starts a feed on the next side, or ends the feed that's running. If Wren is fed by bottle or by tube, it logs one of those |
| **Feed left**, **Feed right** | `left`, `right` | Starts a feed on this side, or switches to it |
| **End feed** | `stop` | |
| **Sleep** | `sleep` | Starts or ends sleep |
| **Asleep**, **Awake** | `asleep`, `awake` | Asleep starts sleep, and Awake ends it |
| **Pump** | `pump` | Starts or ends pumping. The key needs **Pump** |
| **Bath**, **Tummy time** | `bath`, `tummy` | The key needs **Bath** and **Tummy time** |

- **Another amount:** under `what`, add a **Number** field with `oz` on the left, or `ml`, and the amount on the right.
- **A second child:** add a **Text** field with `child` on the left and the name on the right. Without it, the entry is for the first child. With twins, make one shortcut for each, such as `Wet diaper for Lark`. If you have more than one child, the answer says which one it logged for.
- **Without speaking:** a shortcut can also be a button on the Home Screen. Open it, tap the **i**, then **Add to Home Screen**. The Action button on the side of an iPhone 15 Pro or later can run one too. You choose it in the iPhone's **Settings**.
- **The other parent's iPhone:** open a shortcut, tap the share button and send it to them. They replace your key with one of their own, so that their entries have their name. The shortcut contains your key, so don't send it to anyone else.
- **Medicine** can't be logged this way, because the dose has to be checked on a screen. Log it in the Clover app.

### Ask Clover

Duplicate **Wet diaper** once more and name the copy `When did Wren last eat`. In **Get Contents of URL**, change the method to `GET` and the URL to `http://clover.local/api/v2/say?about=feed`.

> Last feed 1:30 pm, left side, 40 minutes ago. It lasted 14 minutes.

The last word of the URL is the topic:

| Shortcut | Word |
| --- | --- |
| **When did Wren last eat** | `feed` |
| **When was Wren last changed** | `diaper` |
| **Is Wren asleep** | `sleep` |
| **What medicine did Wren have** | `medicine` |
| **How was the day** | `day` |
| **How is the nursery** | `room`. The key needs **Room data** |

### Tell Clover

This shortcut asks for a note and logs it. Duplicate **Wet diaper** and name the copy `Tell Clover`.

1. Add the action **Ask for Input**, type a question into it, such as `What happened?`, and drag it to the top.
2. In **Get Contents of URL**, change `wet` to `note`, and add a **Text** field with `text` on the left. On the right, tap **Select Variable** above the keyboard, then the blue answer under **Ask for Input**.

"Hey Siri, tell Clover." "What happened?" "Smiled at the cat."

> Saved: Smiled at the cat

## Stickers

An NFC sticker is a thin chip that a phone can read. Hold your phone to a sticker by the changing table, and Clover logs the diaper.

- **Buy** round 25 mm stickers of the type NTAG213. They cost about ten cents each in a pack. For a metal surface, get the ones made for metal.
- **Start with five:** Feed, Sleep, Bottle, Wet and Dirty. One tap on Feed or Sleep starts it, and the next tap ends it.
- **Label them.** [This sheet](images/stickers.svg) has labels for these, for Feed left, Feed right, End feed, Asleep and Awake, and blank ones to write on. On a computer, download it, open it in a browser, and print it at 100 % on sticker paper, US Letter or A4. Cut along the stitches, and put each label on top of its sticker.
- **Hold the phone to it** with the screen on: an iPhone's top edge, or the back of an Android phone, near the middle or the camera.

[<img src="images/stickers.svg" width="560" alt="A sheet of round labels, each with a sign in its own color: Feed, Sleep, Bottle, Wet, Dirty, Feed left, Feed right, End feed, Asleep, Awake, and blank ones">](images/stickers.svg)

### On an iPhone

You need an iPhone XS, XR or later, and a shortcut for each sticker, from [the steps above](#hey-siri-wet-diaper). Run each shortcut once by hand, so that the iPhone asks for its permissions.

**iOS 27 or later**

1. In **Shortcuts**, open the shortcut, tap **Edit**, then **Automation**, and choose **NFC**.
2. Tap **Scan**, hold the iPhone to the sticker, and name it.
3. Tap the **i**, then **Privacy**, and turn on **Allow Running When Locked**.

**iOS 26 or earlier**

1. In **Shortcuts**, open the tab **Automation** and tap **+**. If it asks, tap **Create Personal Automation**. Choose **NFC**.
2. Tap **Scan**, hold the iPhone to the sticker, and name it. Choose **Run Immediately**, then **Next**.
3. Choose the shortcut.

The iPhone recognizes a sticker by its number, so you don't have to write anything to it. Do these steps on each parent's iPhone.

### On an Android phone

One shortcut in the free, open-source app [HTTP Shortcuts](https://http-shortcuts.rmy.ch) works for all the stickers. It's on F-Droid and on Google Play.

1. In the Clover app, create a key as [for Siri](#hey-siri-wet-diaper), but tap **Log by touching a sticker: NFC stickers** and **Set up NFC stickers**. On the next page, tap **Android phone** and copy the first command. It's this one, with your key in place of `YOUR KEY`:

   ```sh
   curl http://clover.local/api/v2/log -H "Authorization: YOUR KEY" -d '{"what": "{{what}}", "source": "nfc"}'
   ```

2. In **HTTP Shortcuts**, tap **+**, then **Import from cURL command**. Paste it, and tap **Import**.
3. Name it `clover`, in small letters. Under **Response Handling**, choose **Toast Popup** as the **Display Type**, so that Clover's answer shows for a moment. Save.
4. Write the stickers with a free app such as **NFC Tools**: **Write**, **Add a record**, **Custom URL / URI**. Type `http-shortcuts://clover?what=wet`, choose **Write**, and hold the phone to the sticker. For the others, the word at the end is one from [the table](#more-shortcuts), such as `feed`, `sleep` or `bottle`.
5. Unlock the phone and tap a sticker. The first time, Android 17 asks whether the app may reach devices on your network. Allow it.

If it fails with 401, the key is wrong. If it fails with 403, the key isn't allowed to log this.

The stickers don't contain your key. Another Android phone needs steps 1 to 3, and the same stickers also work with an iPhone.

## Home Assistant

[Home Assistant](https://www.home-assistant.io) is free software that runs a smart home on a small computer in your house. It finds Clover automatically. Then it shows the room, the last feed and sleep, controls the flowers, and has buttons for feeds, diapers and sleep. Its voice assistant answers "When did Wren last eat?" without more setup.

[Clover in Home Assistant](home-assistant.md) has all the steps, four automations to copy, and how to add Clover to Apple Home, Google Home and Alexa.

## On a computer

Type these into the **Terminal** app on a Mac or a Linux computer, with your key in place of `YOUR KEY`. To ask about the room:

```sh
curl "http://clover.local/api/v2/say?about=room" -H "Authorization: YOUR KEY"
```

> 72 degrees, fresh air.

To log a wet diaper:

```sh
curl http://clover.local/api/v2/log -H "Authorization: YOUR KEY" -d '{"what": "wet"}'
```

For numbers instead of a sentence:

```sh
curl http://clover.local/api/v2/now -H "Authorization: YOUR KEY"
```

This is part of the answer. `age` is the number of seconds since the measurement. If `value` is `null`, there's no current reading.

```json
{"utc": 1798000100, "room": {
  "temperatureC": {"value": 22.2, "quality": "good", "age": 1},
  "humidityPercent": {"value": 45, "quality": "good", "age": 1},
  "co2Ppm": {"value": 600, "quality": "good", "age": 1}}}
```

Ask every 30 seconds at most. Clover answers one request at a time, and the phones need it too. [The API](api.md) describes everything else.

### A backup every night

The Clover app can download a backup. This script does the same every night, so that you have a recent one if Clover ever breaks.

The first time, a parent approves the computer like another phone. A key can't do this, because it can't read the log.

1. Install [Python](https://www.python.org/downloads/) 3.10 or later if you don't have it, and [download this repository](https://docs.github.com/en/repositories/working-with-files/using-files/downloading-source-code-archives).
2. In that folder, run this. The backups go into the folder `Clover backups`. On Windows, type `py` in place of `python3`.

   ```sh
   python3 tools/backup.py ~/"Clover backups"
   ```

3. It shows two words. On your phone, Clover shows **Nightly backup asks for access**. If the two words are the same, choose **Approve as Robin**, with your own name, marked "Your other phone".
4. It saves the first backup. Then it shows a command that makes this computer save one every evening at 8 pm. Choose another time if the computer is off then.
   - **Mac or Linux:** run `crontab -e`, add the command at the end, and save. On a Mac, keep both folders out of Desktop, Documents and Downloads, because macOS blocks scheduled programs there.
   - **Windows:** run the command as it is.

Each file has the date in its name, such as `clover-2026-12-23.jsonl`, and contains everything. The folder keeps the last 30. Check now and then that the newest one is from last night. The Clover app can restore them, also on a new Clover.

**Keep these files private.** They contain everything your family logged, and they aren't encrypted. The computer now has the same access as a parent's phone. To end it, open **Nightly backup** under **People and phones** and remove it.

## A key for each thing

Phones join Clover. Everything else uses a key, which can only do what you select.

- **It can** log the types you select, and end one that's running. **Latest entries** includes the last feed, diaper and sleep, the medicine of the last 24 hours and the totals for today. **Room data** includes the air and the light, and **Lights** the flowers.
- **It can't** read the rest of the log, change entries from others, add phones, change settings, or update or reset Clover.
- **To end its access,** open it under **Siri, stickers, smart home** in Settings and tap **Remove access**. It stops working at once, and its entries are kept. Create a separate key for each thing, so that you can remove one without the others.
- **Use Clover only at home.** It uses plain HTTP, without encryption. Someone on your Wi-Fi could read the traffic, including keys, or pretend to be Clover. Use a home network you trust, give visitors the guest Wi-Fi, and don't let your router open Clover to the internet.
- **If `clover.local` can't be found,** use Clover's IP address, such as `192.168.1.40`. Your router shows it in its list of devices, and can keep it from changing.

## What was tested

Every address, word, answer, command and automation on this page and in [Clover in Home Assistant](home-assistant.md) runs in Clover's own tests, against the real Clover software on a computer, and with the real Home Assistant there. Nobody has yet tapped through these steps on an iPhone or an Android phone, used real stickers, spoken to Siri or to Assist, or passed Clover on to Apple Home, Google Home or Alexa. The names of buttons and menus come from the makers' own guides, from December 2026. If your screen says something else, please tell us which step it was.
