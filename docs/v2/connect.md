[Clover](../../README.md) / [v2 design](README.md) / Your other things

# Clover and your other things

Clover works by itself. This page connects it to what else you have: your phone's voice, a ten-cent sticker, a smart home or a small script. Take what helps you and leave the rest. Some steps are still waiting for a real phone or a real home: [What was tried](#what-was-tried) says which.

| What you'd like | What it takes | |
| --- | --- | --- |
| Say "Hey Siri, wet diaper" | An iPhone | [Siri and Shortcuts](#siri-and-shortcuts-on-an-iphone) |
| Tap a sticker by the changing table | An iPhone or Android phone, and NFC stickers for about ten cents each | [NFC stickers](#nfc-stickers) |
| Run a humidifier when the air is dry, keep the hallway dim while the baby sleeps, see the room in Apple Home, Google Home or Alexa | [Home Assistant](https://www.home-assistant.io), free software that runs a smart home on a small computer in your house | [Home Assistant](#home-assistant) |
| Read the room in a script, or keep a copy of the log on your computer every night | A computer | [Scripts](#scripts) |

Clover has no cloud and no account. All of this happens on your home network, unless you pass it on yourself, as Google Home and Alexa need.

## A key for each thing

Phones join Clover. Everything else gets a key: 32 letters and digits that open only what you ticked.

1. In Clover's app, open **Settings**, then **People and phones**, and make a key.
2. Name it after the thing that will use it, such as Siri.
3. Tick what it may do.
4. Copy the key. Clover shows it once. If it gets lost, make another one and remove the first.

Do this on the phone that will use the key. Then you can paste it, and don't have to type it.

| For | Tick |
| --- | --- |
| Wet, dirty, bottle and asleep, by voice or sticker | Diaper, Bottle and Sleep |
| Awake, feed left, feed right, stop feed, and "When did she last eat?" | Also Breast feed and **Care** |
| Reading the room in a script | **The room** |
| Home Assistant | What you'd like to see and do there. [The list](#what-you-get) says what each one brings. |

**What a key can do**

- With a kind ticked, such as Sleep: log it, and end one that's running.
- With **The room**: read the air, the light and their history.
- With **Care**: read the last feed, diaper and sleep, what's running now, and the medicine given in the last 24 hours. Notes and names stay out.
- With **The lights**: work the two flowers.

**What a key can't do:** read the rest of the log, change what someone else wrote, let anyone in, change settings, or update or erase Clover.

**To take a key away,** open the same page and remove it. It stops working at once, and what it logged stays. With one key for each thing, you can take one away and keep the others.

**Keep Clover at home.** It speaks plain HTTP, without the padlock you see on other websites. Someone on your Wi-Fi who knows how could read what passes by, keys too. So use it on a home network you trust, give visitors the guest Wi-Fi, and don't let your router open Clover to the internet.

**Clover's address** is `clover.local` on this page. If a phone or computer can't find that name, use the address in numbers, such as `192.168.1.40`. Your router has it in its list of devices, and can keep it from changing.

## Siri and Shortcuts on an iPhone

The app **Shortcuts** comes with the iPhone. You build "Wet diaper" once. The others are copies of it with a few words changed.

Each shortcut works by voice, also from your HomePod and Apple Watch. It can also be a button on the Home Screen, or run when you [tap a sticker](#nfc-stickers).

### "Hey Siri, wet diaper"

Make a key with Diaper, Bottle and Sleep ticked, and copy it. Then, on the iPhone:

1. Open **Shortcuts** and tap **+**. Tap **New Shortcut** at the top, then **Rename**, and type `Wet diaper`. This is what you'll say.
2. Tap **Add Action**, search for **Get Contents of URL** and tap it. As its URL, type `http://clover.local/api/v2/hello`. This asks Clover for the time.
3. Search for **Get Dictionary Value** and add it. It says "Get Value for Key in Contents of URL". Tap **Key** and type `utc`.
4. Add another **Get Contents of URL**. If its URL has something in it, clear it. Then type `http://clover.local/api/v2/changes`.
5. Tap **Show More** in that action:
   - **Method:** `POST`
   - **Headers:** add two. `Authorization` is the word `Bearer`, a space and your key. `X-Clover` is `1`.
   - **Request Body:** **JSON**, with the fields below.
6. Search for **Text** and add it. Put the variable **Contents of URL** in it: tap **Select Variable** above the keyboard, then the one under the last action.
7. Add **If**. Make it say: If **Text** **contains** `saved`.
8. Drag a **Show Content** under **If** and type `Wet diaper, saved.` Drag another one under **Otherwise** and type `Nothing new was saved.` Siri reads this aloud.
9. Tap the play button. The iPhone asks whether Shortcuts may find devices on your network, and whether this shortcut may connect to Clover. Allow both, always.
10. Look in Clover: the diaper is there. From now on, say "Hey Siri, wet diaper".

These are the fields. A field inside another one is further to the right: tap **Array** or **Dictionary** to go inside, then **Add new field** or **Add new item**. Where it says `[Dictionary Value]`, put in that variable, from above the keyboard.

```text
changes            Array
  Item 1           Dictionary
    op             Text         create
    entry          Dictionary
      id           Text         5e1f01[Dictionary Value]
      at           Number       [Dictionary Value]
      kind         Text         diaper
      source       Text         shortcut
      d            Dictionary
        what       Text         wet
```

- **Small letters only.** If the iPhone makes a first letter big, change it back.
- **`id`** keeps Clover from writing the same thing down twice. It's `5e1f01` with the time right behind it, without a space.
- **Away from home** the shortcut says that it can't connect, and nothing is saved.

### Dirty, bottle, asleep

Touch and hold **Wet diaper**, tap **Duplicate**, and rename the copy. Then open it and change these fields, and the words in **Show Content**. The key is already in it.

| Shortcut | `kind` | Inside `d` | Beside `kind` |
| --- | --- | --- | --- |
| Dirty diaper | `diaper` | `what` (Text): `dirty` | |
| Wet and dirty | `diaper` | `what` (Text): `both` | |
| Bottle | `bottle` | `ml` (Number): `90` | |
| Asleep | `sleep` | Nothing. Take `d` out. | `running` (Boolean): `true` |

For a bottle in ounces, `ml` is 59.1 for 2 oz, 88.7 for 3 oz, 118.3 for 4 oz, 147.9 for 5 oz and 177.4 for 6 oz. If today's bottle was another size, change it in Clover afterwards.

With twins, the shortcut writes for the first child. For the second, add `child` beside `kind`, as an **Array** with one **Number** in it: `2`.

### Awake, stop feed, feed left, feed right

These first look at what's running now. The key also needs **Care**, and Breast feed.

**Awake.** Duplicate **Wet diaper**, name the copy `Awake`, and change it:

1. In the first action, change the end of the URL from `hello` to `now`. Tap **Show More** and add the header `Authorization` as before: `Bearer`, a space and your key.
2. After **Get Dictionary Value**, add **Set Variable** and name it `Time`.
3. Add another **Get Dictionary Value** with the key `last.sleep.id`. Tap what comes after "in", then **Select Variable**, and tap **Contents of URL** under the first action.
4. Add another **Set Variable** and name it `Running`.
5. In the second **Get Contents of URL**, take the old fields out and put these in:

   ```text
   changes            Array
     Item 1           Dictionary
       op             Text         stop
       id             Text         [Running]
       end            Number       [Time]
   ```

6. Change the words in **Show Content**.

**Stop feed.** Duplicate **Awake** and change `last.sleep.id` to `last.feed.id`.

**Feed left.** Duplicate **Stop feed** and change the fields to these. The first item changes sides if a feed is running. The second begins one if none is. Clover takes the one that fits.

```text
changes            Array
  Item 1           Dictionary
    op             Text         switch
    id             Text         [Running]
    side           Text         left
    at             Number       [Time]
  Item 2           Dictionary
    op             Text         create
    entry          Dictionary
      id           Text         5e1f01[Time]
      at           Number       [Time]
      kind         Text         breast
      running      Boolean      true
      source       Text         shortcut
      d            Dictionary
        sides      Array
          Item 1   Dictionary
            side   Text         left
            at     Number       [Time]
```

**Feed right.** Duplicate **Feed left** and write `right` in both places.

Tapping or asking twice does no harm: the second time it says that nothing new was saved.

### "When did she last eat?"

This one answers. Its key needs **Care**. Name the shortcut as you'd ask it.

1. **Get Contents of URL** with `http://clover.local/api/v2/now`. Under **Show More**, add the header `Authorization`: `Bearer`, a space and your key.
2. **Get Dictionary Value** with the key `last.feed.at`, in Contents of URL. This is when the last feed began, in seconds.
3. **Set Variable** `Fed`.
4. **If** `Fed` **has any value**. The next four go under it:
   - **Get Dictionary Value** with the key `utc`, in the first action's Contents of URL. This is Clover's time now.
   - **Calculate** Dictionary Value − `Fed`.
   - **Adjust Date:** Subtract Calculation Result **seconds** from **Current Date**.
   - **Show Content:** `The last feed began at`, then the variable **Adjusted Date**. Tap the variable and set **Date Format** to **None** and **Time Format** to **Short**. Or set **Date Format** to **How Long Ago/Until**, and take out the word "at".
5. Under **Otherwise**, **Show Content:** `No feed is written down yet.`

For the last diaper, use `last.diaper.at`. For the last time asleep, use `last.sleep.at`.

## NFC stickers

An NFC sticker is a paper-thin chip that a phone can feel. Tap it with your phone, and the diaper is written down before you've washed your hands.

- **Buy** round 25 mm stickers of the type NTAG213. They cost about ten cents each in a pack. For a metal surface, get the ones made for metal.
- **Label them.** [This sheet](images/stickers.svg) has Feed left, Feed right, Stop feed, Bottle, Wet, Dirty, Asleep and Awake, three of each, and twelve blank ones to write on. On a computer, download it, open it in a browser, and print it at 100 % on sticker paper, US Letter or A4. Cut along the stitches, and put each label on top of its sticker.
- **Hold the phone to it** with the screen on: an iPhone's top edge, or the back of an Android phone, near the middle or the camera.

[<img src="images/stickers.svg" width="560" alt="A sheet of round labels, each with hills under its own sky: Feed left, Feed right, Stop feed, Bottle, Wet, Dirty, Asleep, Awake, and blank ones">](images/stickers.svg)

### On an iPhone

You need an iPhone XS, XR or later, and the shortcuts from [the part above](#siri-and-shortcuts-on-an-iphone). Run each one by hand first, so that the iPhone has asked all its questions.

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

The free, open-source app [HTTP Shortcuts](https://http-shortcuts.rmy.ch) does the work. It's on F-Droid and on Google Play. One script is enough for all the stickers.

1. Make a key with Diaper, Bottle, Sleep, Breast feed and **Care** ticked, and copy it.
2. In **HTTP Shortcuts**, tap **+**, then **Scripting Shortcut**. Name it `clover`, in small letters.
3. Open **Scripting** and paste this. Put your key in the first line, and save.

   ```js
   const key = "YOUR KEY"
   const what = getVariable("what")

   function clover(path, body) {
     const options = { headers: { Authorization: "Bearer " + key } }
     if (body) {
       options.method = "POST"
       options.headers["X-Clover"] = "1"
       options.headers["Content-Type"] = "application/json"
       options.body = JSON.stringify(body)
     }
     const answer = sendHttpRequest("http://clover.local/api/v2/" + path, options)
     if (answer.status == "success") return JSON.parse(answer.response.body)
     if (answer.status == "httpError") showDialog(JSON.parse(answer.response.body).error.say, "Not saved")
     else showDialog("Clover didn't answer. Is the phone on your home Wi-Fi?", "Not saved")
     abort()
   }

   const { utc: at, last } = clover("now")
   const lastFeed = last.feed ? last.feed.id : ""
   const lastSleep = last.sleep ? last.sleep.id : ""
   const create = (entry) => ({ op: "create", entry: { id: "a0d801" + at, at, source: "nfc", ...entry } })
   const breast = (side) => [
     { op: "switch", id: lastFeed, side, at },
     create({ kind: "breast", running: true, d: { sides: [{ side, at }] } }),
   ]
   const things = {
     left: ["Feed left", breast("left")],
     right: ["Feed right", breast("right")],
     stop: ["Stop feed", [{ op: "stop", id: lastFeed, end: at }]],
     bottle: ["Bottle", [create({ kind: "bottle", d: { ml: 90 } })]],
     wet: ["Wet", [create({ kind: "diaper", d: { what: "wet" } })]],
     dirty: ["Dirty", [create({ kind: "diaper", d: { what: "dirty" } })]],
     asleep: ["Asleep", [create({ kind: "sleep", running: true })]],
     awake: ["Awake", [{ op: "stop", id: lastSleep, end: at }]],
   }

   const [name, changes] = things[what]
   const { results } = clover("changes", { changes })
   const saved = results.some((one) => one.result == "saved")
   showToast(saved ? name + ", saved" : "Nothing new was saved")
   vibrate(saved ? "short" : "3 pulses")
   ```

4. Write the stickers with a free app such as **NFC Tools**: **Write**, **Add a record**, **Custom URL / URI**. Type the sticker's address, choose **Write**, and hold the phone to the sticker.

   | Sticker | Address |
   | --- | --- |
   | Feed left | `http-shortcuts://clover?what=left` |
   | Feed right | `http-shortcuts://clover?what=right` |
   | Stop feed | `http-shortcuts://clover?what=stop` |
   | Bottle | `http-shortcuts://clover?what=bottle` |
   | Wet | `http-shortcuts://clover?what=wet` |
   | Dirty | `http-shortcuts://clover?what=dirty` |
   | Asleep | `http-shortcuts://clover?what=asleep` |
   | Awake | `http-shortcuts://clover?what=awake` |

5. Unlock the phone and tap a sticker. The first time, Android 17 asks whether the app may reach devices on your network. Allow it.

A bottle is 90 ml. Change that number in the script if yours is usually another size.

There's no key on the stickers. They work with any Android phone that has a shortcut named `clover`, so the other parent does steps 1 to 3. The same stickers work with an iPhone too, which pays no attention to what's written on them.

### If you have Home Assistant

Then you don't need any of the above. In Home Assistant's phone app, open **Settings**, then **Tags**, and write a sticker. Make an automation with that tag as its trigger, and let it press one of [Clover's buttons](#what-you-get), such as **Feed left**. On an iPhone, a notification appears first, and you tap it.

## Home Assistant

[Home Assistant](https://www.home-assistant.io) runs a smart home without a cloud. It finds Clover by itself, and both stay on your home network.

### What you get

What you ticked for the key decides what appears. The rest isn't there, and neither is what your Clover was built without.

| Ticked for the key | In Home Assistant |
| --- | --- |
| **The room** | Temperature, humidity, carbon dioxide, air index and light |
| **Care** | Asleep or awake, and since when. The time of the last feed and the last diaper, and the side of the last breast feed |
| **The lights** | The left and the right flower, with color, brightness and three effects: Steady, Night light and Breathing |
| Breast feed and **Care** | Buttons: Feed left, Feed right, Stop feed |
| Diaper | Buttons: Wet diaper, Dirty diaper |
| Sleep and **Care** | Buttons: Asleep, Awake |
| Any kind | The action [Clover: Log](#log-anything-else) for everything else that's ticked |

- **Feed left** changes sides if a feed is running on the right, and begins one if none is running.
- **Wet diaper** and **Dirty diaper** within ten seconds are one diaper with both.
- There are no counts, averages or scores. A value that Clover doesn't have, or that's old, says Unknown.

### Install it

You need Home Assistant 2026.10 or later, and Clover v2 on the same home network.

**Home Assistant 2026.11 or later**

1. Copy the address of this repository from your browser.
2. In Home Assistant, open **Settings**, then **Marketplace**. In the upper right corner, choose **Add from link**, paste the address and choose **Add**. The first time, it asks you to connect a free GitHub account.
3. Open **Clover** in the list and choose **Install**.

**Home Assistant 2026.10, with [HACS](https://www.hacs.xyz)**

1. Open **HACS**. In the menu with the three dots, choose **Custom repositories**, paste the address of this repository, choose **Integration** and then **Add**.
2. Open **Clover** in the list, choose **Download**, and restart Home Assistant.

**Without either,** copy the folder `custom_components/clover` from this repository into the folder `custom_components` beside Home Assistant's `configuration.yaml`, and restart.

### Pair it

1. In Clover's app, [make a key](#a-key-for-each-thing) named Home Assistant, and copy it.
2. In Home Assistant, open **Settings**, then **Devices & services**. **Clover** is under **Discovered**. Choose **Add** and paste the key. This works in Home Assistant's phone app too, so one phone can do both steps.

If Clover isn't there, choose **Add integration**, search for Clover, and give both:

- **Address:** `clover.local`, or its address in numbers
- **Key:** the 32 letters and digits. Spaces don't matter.

To change later what Home Assistant may do, change the ticks in Clover's app. Home Assistant follows within half a minute.

### Three automations

For each one: open **Settings**, then **Automations & scenes**. Choose **Create automation**, then **Create new automation**. In the menu with the three dots, choose **Edit in YAML**. Paste the text over what's there, change the names to yours, and save.

**A humidifier when the air is dry.** It needs a smart plug, here `switch.humidifier`, and a humidifier that starts by itself when it gets power. One with a knob does. One with a touch button often doesn't. It starts below 35 % and stops above 45 %. It also stops when Clover can't tell.

```yaml
alias: Humidifier when the nursery is dry
triggers:
  - trigger: state
    entity_id: sensor.clover_humidity
actions:
  - choose:
      - conditions:
          - condition: numeric_state
            entity_id: sensor.clover_humidity
            below: 35
        sequence:
          - action: switch.turn_on
            target:
              entity_id: switch.humidifier
      - conditions:
          - condition: or
            conditions:
              - condition: numeric_state
                entity_id: sensor.clover_humidity
                above: 45
              - condition: state
                entity_id: sensor.clover_humidity
                state:
                  - unknown
                  - unavailable
        sequence:
          - action: switch.turn_off
            target:
              entity_id: switch.humidifier
```

**A button by the changing table.** Any wireless button that Home Assistant knows will do, here `event.changing_table_button`. Press once for a wet diaper, twice for a dirty one.

```yaml
alias: Diaper button by the changing table
triggers:
  - trigger: event.received
    id: wet
    target:
      entity_id: event.changing_table_button
    options:
      event_type:
        - press
        - single_press
        - multi_press_1
  - trigger: event.received
    id: dirty
    target:
      entity_id: event.changing_table_button
    options:
      event_type:
        - double_press
        - multi_press_2
actions:
  - action: button.press
    target:
      entity_id: "button.clover_{{ trigger.id }}_diaper"
```

If nothing happens, press the button and look at its page in Home Assistant. It says what it calls a press. Put that word in the list.

**The hallway stays dim while the baby sleeps.** Whoever switches on the hallway lamp, here `light.hallway`, gets 10 %. It also dims when the baby falls asleep.

```yaml
alias: Dim hallway while the baby sleeps
triggers:
  - trigger: state
    entity_id: light.hallway
    to: "on"
  - trigger: state
    entity_id: binary_sensor.clover_sleep
    to: "on"
conditions:
  - condition: state
    entity_id: binary_sensor.clover_sleep
    state: "on"
  - condition: state
    entity_id: light.hallway
    state: "on"
actions:
  - action: light.turn_on
    target:
      entity_id: light.hallway
    data:
      brightness_pct: 10
```

### Log anything else

The action **Clover: Log** writes down any kind that's ticked. Use it in automations and dashboards. This one is a bottle that ended just now:

```yaml
action: clover.log
data:
  kind: bottle
  duration: "00:15:00"
  details:
    ml: 90
    contents: formula
  note: Took it all
```

| Field | What it is |
| --- | --- |
| `kind` | `breast`, `bottle`, `tube`, `solids`, `pump`, `diaper`, `sleep`, `medicine`, `temperature`, `bath`, `tummy`, `note` or `custom` |
| `details` | What belongs to the kind, such as `what: both` for a diaper. The [table of kinds](api.md#kinds) has them all. |
| `at` | When it was, or when it began. Left out, it's now. |
| `duration` | How long it took. Without `at`, it ended just now. |
| `note` | A few words |
| `child` | `2` for the second child. Left out, it's the first. |
| `config_entry_id` | Which Clover, if you have two |

### Apple Home, Google Home and Alexa

Home Assistant can pass Clover on to them.

**Apple Home** is free and stays at home. In Home Assistant, open **Settings**, then **Devices & services**. Choose **Add integration**, then **HomeKit Bridge**, and pick lights, sensors, binary sensors and buttons. A code appears under **Notifications**. In the Home app on the iPhone, tap **+**, then **Add Accessory**, and scan it. You get the flowers, the temperature, humidity and light, and the buttons as switches. Asleep or awake shows as a sensor for someone in the room. In the bridge's options, leave carbon dioxide out: Apple Home would turn it into a warning, and [Clover isn't an alarm](README.md).

**Google Home and Alexa** go through their clouds. The easy way is Home Assistant Link, a paid service: open **Settings**, then **Home Assistant Link**, connect one of them, and choose what it may see. Both get the flowers, the temperature and the buttons, which appear as scenes: "Alexa, turn on Wet diaper". Google Home also gets humidity and carbon dioxide.

### Good to know

- **How fresh it is.** Home Assistant asks Clover every 30 seconds, and at once after a button. What a phone logs can take that long to appear.
- **At night** Clover keeps the flowers low, so one can be darker than you asked.
- **With twins,** Asleep means that at least one of them is. The buttons are for the first child. **Clover: Log** can name the other one.
- **A timer that someone forgot,** such as a feed that has run for two hours, isn't touched. Home Assistant says that another one is running. End it in Clover's app first.
- **Clover isn't a baby monitor or an alarm.** Automations are for comfort.

### When something's wrong

| What you see | What to do |
| --- | --- |
| Clover isn't under Discovered | Choose **Add integration** and type its address. Some routers keep devices from finding each other. |
| "Clover didn't answer at this address" | Open the same address in a browser on the same network. If that works, try the address in numbers. |
| "Clover doesn't know this key" | Copy it again without a word before or behind it, or make a new one. |
| Home Assistant asks you to sign in to Clover again | The key was removed, or Clover was started over. Make a new key and paste it. Everything else stays as it was. |
| Everything is Unavailable | Clover is unplugged, restarting or off the Wi-Fi. It comes back by itself, also at another address. |
| One value is Unknown | Clover doesn't have it right now. After a restart, the air sensor takes up to a minute. |
| A button says that the key may not log this | Tick it for the key in Clover's app. |

If you ask for help, add the file from **Download diagnostics**, in the menu with the three dots on Clover's page. It has no key, no names and nothing from the log.

### Take it out again

1. In Home Assistant, open **Settings**, then **Devices & services**, then **Clover**. In the menu with the three dots, choose **Delete**.
2. In Clover's app, remove the key.
3. In the Marketplace or in HACS, open Clover and uninstall it.

What Home Assistant logged stays in Clover.

## Scripts

You type these into the app **Terminal** on a Mac or a Linux computer. The nightly copy works on Windows too. Everything else that Clover answers is in [the API](api.md).

### Read the room

The key needs **The room**.

```sh
curl -s -H "Authorization: Bearer YOUR KEY" http://clover.local/api/v2/now
```

Clover answers in one long line. This is a part of it:

```json
{"utc": 1798000100, "room": {
  "temperatureC": {"value": 21.5, "quality": "good", "age": 1},
  "humidityPercent": {"value": 45, "quality": "good", "age": 1},
  "co2Ppm": {"value": 600, "quality": "good", "age": 1}}}
```

`age` is how many seconds ago it was measured. A `value` can be `null`: then Clover doesn't know it right now.

Ask every 30 seconds at most. Clover answers one after another, and the phones come first.

### Write something down

The key needs Diaper. Save this as `wet-diaper.sh`, and run it with `sh wet-diaper.sh`.

```sh
now=$(date +%s)
curl -s http://clover.local/api/v2/changes \
  -H "Authorization: Bearer YOUR KEY" \
  -H "X-Clover: 1" \
  -H "Content-Type: application/json" \
  -d '{"changes": [{"op": "create", "entry": {
        "id": "5c0001'$now'", "at": '$now', "kind": "diaper", "d": {"what": "wet"}}}]}'
```

The answer has `"result": "saved"` in it. `id` is 16 digits from 0 to 9 and a to f. Send the same one twice, and Clover keeps one.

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

**Look after these files.** They hold all that your family wrote, and they aren't locked. The computer counts as a parent's phone now. To end that, remove **Nightly copy** under **People and phones**.

## What was tried

Every address, field, script and automation on this page runs in Clover's own tests, against the real Clover software on a computer. The automations run in the real Home Assistant there. Nobody has yet tapped through these steps on an iPhone or an Android phone, used real stickers, asked a HomePod or an Apple Watch, passed Clover on to Apple Home, Google Home or Alexa, or tried it in a Home Assistant that a family lives with. The names of buttons and menus come from the makers' own guides, from December 2026. If your screen says something else, please tell us which step it was.
