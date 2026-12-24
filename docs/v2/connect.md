[Clover](../../README.md) / [v2](README.md) / Your other things

# Clover and your other things

Clover works by itself. With a few minutes for each, it also works with Siri, a ten-cent sticker or your smart home. Take what helps you and leave the rest. The baby on this page is called Wren.

| What you'd like | What it takes |
| --- | --- |
| Say ["Hey Siri, wet diaper"](#hey-siri-wet-diaper), and ask ["When did Wren last eat?"](#ask-clover) | An iPhone |
| [Tap a sticker](#stickers) by the changing table | An iPhone or an Android phone, and NFC stickers for about ten cents each |
| Press a wireless button, ask a speaker in the kitchen, or run the humidifier while the air is dry | [Home Assistant](#home-assistant), free software that runs a smart home |
| Have a [copy of the log](#a-copy-every-night) every night, or a script of your own | [A computer](#on-a-computer) |

Clover talks to all of them on your home network, without a cloud or an account.

## "Hey Siri, wet diaper"

**First, a key,** in Clover's app on the iPhone that will use it:

1. Open **Settings**, then **People and phones**, and tap **Let something else log for you**.
2. Tap **Siri**. That ticks what it needs.
3. Tap **Make a key**. The page that comes has the steps below, with a button to copy each thing you paste. Leave it open until the shortcut works, because Clover shows a key only once.

**Then the shortcut,** in the app Shortcuts that comes with the iPhone:

1. Tap **+**. Tap **New Shortcut** at the top, then **Rename**, and type `Wet diaper`. That's what you'll say.
2. Tap **Add Action**, search for **Get Contents of URL** and tap it. As its URL, type `http://clover.local/api/v2/log`.
3. Tap **Show More** and fill in:
   - **Method:** `POST`
   - **Headers:** add one. On the left type `Authorization`, and on the right paste your key.
   - **Request Body:** `JSON`. Add a **Text** field with `what` on the left and `wet` on the right.
4. Search for **Show Content** at the bottom, and tap it. Siri will read it aloud.
5. Tap the play button. The iPhone asks whether Shortcuts may find devices on your network, and whether this shortcut may connect to Clover. Allow both, always.

Clover answers:

> Got it. A wet diaper for Wren, at 2:10.

It's in the log. From now on, say "Hey Siri, wet diaper" to your iPhone, HomePod or Apple Watch.

- If you ask twice, it's written down once.
- If something isn't right, Clover's answer says what to do.
- If Siri wants you to unlock the iPhone first, open the shortcut, tap the **i**, then **Privacy**, and turn on **Allow Running When Locked**.
- Away from home the shortcut can't connect, and nothing is written.

### More to say

Touch and hold **Wet diaper**, tap **Duplicate**, and give the copy a name. Then open it, change `wet`, and tap the play button once. Your key is in it already.

| Shortcut | Instead of `wet` | What it does |
| --- | --- | --- |
| Dirty diaper | `dirty` | |
| Wet and dirty | `both` | |
| Bottle | `bottle` | As large as the last one |
| Feed | `feed` | Begins on the side whose turn it is, and ends the feed the next time. If Wren drinks from bottles, it's a bottle |
| Feed left, Feed right | `left`, `right` | Begins on this side, or changes to it |
| Stop feed | `stop` | |
| Sleep | `sleep` | Asleep, and awake the next time |
| Asleep, Awake | `asleep`, `awake` | |
| Pump | `pump` | Begins, and ends the next time. The key needs **Pump** |
| Bath, Tummy time | `bath`, `tummy` | The key needs **Bath** and **Tummy time** |

- **A bottle of another size:** under `what`, add a **Number** field with `oz` on the left, or `ml`, and the amount on the right.
- **A second child:** add a **Text** field with `child` on the left and the name on the right. Without it, Clover takes the first. With twins, make one shortcut for each, such as `Wet diaper for Lark`. Clover always says the name, so you'll know.
- **Without a word,** when your voice would wake someone: a shortcut can also be a button on the Home Screen. Open it, tap the **i**, then **Add to Home Screen**. The Action button on the side of an iPhone 15 Pro or later can run one too. You choose it in the iPhone's **Settings**.
- **The other parent's iPhone:** open a shortcut, tap the share button and send it to them. There, put a key of their own in it, so that what they log is from them. Yours is inside, so send it to nobody else.
- **Medicine** isn't on the list. A dose needs eyes, so log it in Clover.

### Ask Clover

Duplicate **Wet diaper** once more and name the copy `When did Wren last eat`. In **Get Contents of URL**, change the method to `GET` and the URL to `http://clover.local/api/v2/say?about=feed`.

> Wren ate 40 minutes ago, at 1:30. The left side, for 14 minutes.

The last word of the URL is what you ask about:

| Shortcut | Word |
| --- | --- |
| When did Wren last eat | `feed` |
| When was Wren last changed | `diaper` |
| Is Wren asleep | `sleep` |
| What medicine did Wren have | `medicine` |
| How was the day | `day` |
| How is the nursery | `room`. The key needs **The room** |

### Tell Clover

For a note, Siri asks back. Duplicate **Wet diaper** and name the copy `Tell Clover`.

1. Add the action **Ask for Input**, type a question into it, such as `What happened?`, and drag it to the top.
2. In **Get Contents of URL**, change `wet` to `note`, and add a **Text** field with `text` on the left. On the right, tap **Select Variable** above the keyboard, then the blue answer under **Ask for Input**.

"Hey Siri, tell Clover." "What happened?" "Smiled at the cat."

> Written down: Smiled at the cat

## Stickers

An NFC sticker is a paper-thin chip that a phone can feel. Tap it with your phone, and the diaper is written down before you've washed your hands.

- **Buy** round 25 mm stickers of the type NTAG213. They cost about ten cents each in a pack. For a metal surface, get the ones made for metal.
- **Begin with five:** Feed, Sleep, Bottle, Wet and Dirty. One tap on Feed or Sleep begins it, and the next one ends it.
- **Label them.** [This sheet](images/stickers.svg) has labels for these, for Feed left, Feed right, Stop feed, Asleep and Awake, and blank ones to write on. On a computer, download it, open it in a browser, and print it at 100 % on sticker paper, US Letter or A4. Cut along the stitches, and put each label on top of its sticker.
- **Hold the phone to it** with the screen on: an iPhone's top edge, or the back of an Android phone, near the middle or the camera.

[<img src="images/stickers.svg" width="560" alt="A sheet of round labels, each with hills under its own sky: Feed, Sleep, Bottle, Wet, Dirty, Feed left, Feed right, Stop feed, Asleep, Awake, and blank ones">](images/stickers.svg)

### On an iPhone

You need an iPhone XS, XR or later, and a shortcut for each sticker, from [the part above](#hey-siri-wet-diaper). Run each one by hand once, so that the iPhone has asked all its questions.

**iOS 27 or later**

1. In **Shortcuts**, open the shortcut, tap **Edit**, then **Automation**, and choose **NFC**.
2. Tap **Scan**, hold the iPhone to the sticker, and name it.
3. Tap the **i**, then **Privacy**, and turn on **Allow Running When Locked**.

**iOS 26 or earlier**

1. In **Shortcuts**, open the tab **Automation** and tap **+**. If it asks, tap **Create Personal Automation**. Choose **NFC**.
2. Tap **Scan**, hold the iPhone to the sticker, and name it. Choose **Run Immediately**, then **Next**.
3. Choose the shortcut.

The iPhone knows a sticker by its number, so nothing has to be written on it. Each parent's iPhone learns the stickers for itself.

### On an Android phone

One shortcut in the free, open-source app [HTTP Shortcuts](https://http-shortcuts.rmy.ch) does for all the stickers. It's on F-Droid and on Google Play.

1. In Clover's app, make a key as [for Siri](#hey-siri-wet-diaper), but tap **Stickers**. On the page that comes, choose **Android phone** and copy the first command. It's this one, with your key in place of `YOUR KEY`:

   ```sh
   curl http://clover.local/api/v2/log -H "Authorization: YOUR KEY" -d '{"what": "{{what}}", "source": "nfc"}'
   ```

2. In **HTTP Shortcuts**, tap **+**, then **Import from cURL command**. Paste it, and tap **Import**.
3. Name it `clover`, in small letters. Under **Response Handling**, choose **Toast Popup** as the **Display Type**, so that Clover's answer shows for a moment. Save.
4. Write the stickers with a free app such as **NFC Tools**: **Write**, **Add a record**, **Custom URL / URI**. Type `http-shortcuts://clover?what=wet`, choose **Write**, and hold the phone to the sticker. For the others, the word at the end is one from [the table](#more-to-say), such as `feed`, `sleep` or `bottle`.
5. Unlock the phone and tap a sticker. The first time, Android 17 asks whether the app may reach devices on your network. Allow it.

If it fails with 401, the key isn't right. If it fails with 403, this isn't ticked for the key.

There's no key on the stickers. Another Android phone needs steps 1 to 3, and the same stickers work with an iPhone too.

## Home Assistant

[Home Assistant](https://www.home-assistant.io) is free software that runs a smart home on a small computer in your house. It finds Clover by itself. Then it shows the room, the last feed and who's asleep, works the flowers, and has buttons for feeds, diapers and sleep. Its own voice assistant answers "When did Wren last eat?" with nothing to set up.

[Clover in Home Assistant](home-assistant.md) has each step, four automations to copy, and the way on to Apple Home, Google Home and Alexa.

## On a computer

Type these into the app **Terminal** on a Mac or a Linux computer, with your key in place of `YOUR KEY`. To ask how the room is:

```sh
curl "http://clover.local/api/v2/say?about=room" -H "Authorization: YOUR KEY"
```

> 72 degrees, and the air is fresh.

To write something down:

```sh
curl http://clover.local/api/v2/log -H "Authorization: YOUR KEY" -d '{"what": "wet"}'
```

For numbers instead of a sentence:

```sh
curl http://clover.local/api/v2/now -H "Authorization: YOUR KEY"
```

This is a part of the answer. `age` is how many seconds ago it was measured. A `value` can be `null`: then Clover doesn't know it right now.

```json
{"utc": 1798000100, "room": {
  "temperatureC": {"value": 22.2, "quality": "good", "age": 1},
  "humidityPercent": {"value": 45, "quality": "good", "age": 1},
  "co2Ppm": {"value": 600, "quality": "good", "age": 1}}}
```

Ask every 30 seconds at most. Clover answers one after another, and the phones come first. Everything else that it can do is in [the API](api.md).

### A copy every night

Clover's app can save a copy of everything. This does the same without you, so that last night's copy is on your computer if Clover ever breaks.

It takes a parent: the first time, you let the computer in like another phone. A key can't do this, because it can't read the log.

1. Install [Python](https://www.python.org/downloads/) 3.10 or later if you don't have it, and [download this repository](https://docs.github.com/en/repositories/working-with-files/using-files/downloading-source-code-archives).
2. In that folder, run this. `Clover copies` is where the copies go. On Windows, type `py` in place of `python3`.

   ```sh
   python3 tools/backup.py ~/"Clover copies"
   ```

3. It shows two words. On your phone, Clover says that Nightly copy would like to join. If it shows the same two words, let it in as another phone of yours.
4. It saves the first copy, and then shows a line that makes this computer do it every evening at eight. Choose another hour if the computer is off then.
   - **Mac or Linux:** run `crontab -e`, add the line at the end, and save. On a Mac, keep both folders out of Desktop, Documents and Downloads: macOS doesn't let timed programs in there.
   - **Windows:** run the line as it is.

Each file has the day in its name, such as `clover-2026-12-23.jsonl`, and holds everything. The folder keeps the last 30. Look in now and then: the newest one is from last night. Clover's app can read them back in, also on a new Clover.

**Look after these files.** They hold all that your family wrote, and they aren't locked. The computer counts as a parent's phone now. To end that, take **Nightly copy** off under **People and phones**.

## A key for each thing

Phones join Clover. Everything else gets a key, which does only what you tick.

- **It can** log the kinds that are ticked, and end one that's running. **Care** is for the last feed, diaper and sleep, the medicine of the last 24 hours and the sum of today. **The room** is for the air and the light, and **The lights** for the flowers.
- **It can't** read the rest of the log, change what someone else wrote, let anyone in, change settings, or update or erase Clover.
- **To take it back,** open it under **People and phones**. It stops working at once, and what it logged stays. That's why each thing has its own.
- **Keep Clover at home.** It speaks plain HTTP, without the padlock you see on other websites. Someone on your Wi-Fi who knows how could read what passes by, keys too, or give themselves out as Clover. So use it on a home network you trust, give visitors the guest Wi-Fi, and don't let your router open Clover to the internet.
- **If `clover.local` can't be found,** use Clover's address in numbers, such as `192.168.1.40`. Your router has it in its list of devices, and can keep it from changing.

## What was tried

Every address, word, answer, command and automation on this page and in [Clover in Home Assistant](home-assistant.md) runs in Clover's own tests, against the real Clover software on a computer, and with the real Home Assistant there. Nobody has yet tapped through these steps on an iPhone or an Android phone, used real stickers, spoken to Siri or to Assist, or passed Clover on to Apple Home, Google Home or Alexa. The names of buttons and menus come from the makers' own guides, from December 2026. If your screen says something else, please tell us which step it was.
