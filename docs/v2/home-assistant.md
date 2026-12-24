[Clover](../../README.md) / [v2](README.md) / [Your other things](connect.md) / Home Assistant

# Clover in Home Assistant

[Home Assistant](https://www.home-assistant.io) is free software that runs a smart home on a small computer in your house. It finds Clover by itself, and the two talk on your home network.

Together they can tell you in the kitchen when Wren last ate, take a wet diaper from a wireless button, and run the humidifier while the air is dry.

## What you get

What you tick for Home Assistant's [key](connect.md#a-key-for-each-thing) decides what appears. What your Clover was built without isn't there either.

| Ticked for the key | In Home Assistant |
| --- | --- |
| **The room** | Temperature, humidity, carbon dioxide, air index and light |
| **Care** | Asleep or awake, and since when. The time of the last feed and the last diaper, and that feed's side, unless it was a bottle |
| **The lights** | The left and the right flower, with color, brightness and three effects: Steady, Night light and Breathing |
| **Breast feed** | Buttons: Feed left, Feed right, Stop feed, Start or stop feed |
| **Bottle** | Button: Bottle |
| **Diaper** | Buttons: Wet diaper, Dirty diaper |
| **Sleep** | Buttons: Asleep, Awake, Asleep or awake |
| Any kind | The action [Clover: Log](#two-actions), for what has no button |

- **Start or stop feed** begins on the side whose turn it is, and ends the feed the next time. **Asleep or awake** goes back and forth the same way.
- **Feed left** changes sides if a feed is running on the right.
- **Bottle** is as large as the last one.
- **Pressed twice, it's logged once.** Wet and dirty within a minute are one diaper with both.
- There are no counts, averages or scores. A value that Clover doesn't have, or that's old, says Unknown.

## Install it

You need Home Assistant 2026.10 or later, and Clover v2 on the same home network.

**Home Assistant 2026.11 or later**

1. Copy the address of this repository from your browser.
2. In Home Assistant, open **Settings**, then **Marketplace**. In the upper right corner, choose **Add from link**, paste the address and choose **Add**. The first time, it asks you to connect a free GitHub account.
3. Open **Clover** in the list and choose **Install**. If it needs a restart, Home Assistant says so.

**Home Assistant 2026.10, with [HACS](https://www.hacs.xyz)**

1. Open **HACS**. In the menu with the three dots, choose **Custom repositories**, paste the address of this repository, choose **Integration** and then **Add**.
2. Open **Clover** in the list, choose **Download**, and restart Home Assistant.

**Without either,** copy the folder `custom_components/clover` from this repository into the folder `custom_components` beside Home Assistant's `configuration.yaml`, and restart.

## Connect it

1. In Clover's app, open **Settings**, then **People and phones**, and tap **Let something else log for you**. Tap **Home Assistant**, which ticks what most families want, and change the ticks as you like. Tap **Make a key**, then **Copy the key**.
2. In Home Assistant, open **Settings**, then **Devices & services**. **Clover** is under **Discovered**. Choose **Add** and paste the key. Home Assistant's phone app can do this too, so one phone is enough for both steps.

If Clover isn't there, choose **Add integration**, search for Clover, and give both:

- **Address:** `clover.local`, or its address in numbers
- **Key:** the 32 letters and digits. Spaces don't matter.

To change later what Home Assistant may do, open its key under **People and phones** and change the ticks. Home Assistant follows within half a minute.

## Say it to Assist

Assist is Home Assistant's own voice assistant, on a speaker, in its phone app and in the browser. It knows these as soon as Clover is connected:

| Say | Assist answers |
| --- | --- |
| "When did Wren last eat?" | Wren ate 40 minutes ago, at 1:30. The left side, for 14 minutes. |
| "When was Wren last changed?" | Wren had a wet diaper 25 minutes ago, at 1:45. |
| "Is Wren asleep?" | Wren has been asleep since 1:50, so 20 minutes. |
| "What medicine has Wren had?" | Wren had vitamin D 3 hours ago, at 11:10. |
| "How was the day?" | Today Wren ate 3 times, 6 ounces of it by bottle, and had 2 diapers. The longest sleep was an hour and 10 minutes. |
| "How's the nursery?" | 72 degrees, and the air is fresh. |
| "The baby woke up" | Wren's awake, after 20 minutes of sleep. |
| "Wet diaper" | Got it. A wet diaper for Wren, at 2:10. |
| "Feed right" | Wren's eating on the right side, since 2:10. |
| "Log a bottle" | Got it. A bottle for Wren, 3 ounces like last time, at 2:10. |
| "Clover note smiled at the cat" | Written down: smiled at the cat |

"Dirty diaper", "Stop the feed" and "The baby fell asleep" work too. With a second child, add the name: "Wet diaper for Robin" or "Robin fell asleep".

Home Assistant answers these itself and asks no AI model, even if you use one for everything else. Two things can still hear them: a cloud that you've chosen for listening and speaking, and that AI model, if you go on talking to it in the same conversation.

## Four automations

For each one: open **Settings**, then **Automations & scenes**. Choose **Create automation**, then **Create new automation**. In the menu with the three dots, choose **Edit in YAML**. Paste the text over what's there, change the names to yours, and save.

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

A ten-cent [NFC sticker](connect.md#stickers) can do the same: write it in Home Assistant's phone app, under **Settings**, then **Tags**, and use that tag as the trigger. On an iPhone, a notification appears first, and you tap it.

**The day in one message.** Every evening at eight, one phone gets what you'd ask at the end of a day, here `notify.robins_phone`.

```yaml
alias: The day in one message
triggers:
  - trigger: time
    at: "20:00:00"
actions:
  - action: clover.ask
    data:
      about: day
    response_variable: clover
  - action: notify.send_message
    target:
      entity_id: notify.robins_phone
    data:
      message: "{{ clover.answer }}"
```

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

## Two actions

**Clover: Ask** gives Clover's answer in plain words, for a message or a speaker, as in the second automation above. `about` is `feed`, `diaper`, `sleep`, `medicine`, `day` or `room`. The answer is in `answer`. With a `child`'s name it's about that one, and otherwise about each.

**Clover: Log** writes down any kind that's ticked, with everything that belongs to it. This one is a bottle that ended just now:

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

Both take `config_entry_id` if you have two Clovers.

## Apple Home, Google Home and Alexa

Home Assistant can pass Clover on to them.

**Apple Home** is free and stays at home. In Home Assistant, open **Settings**, then **Devices & services**. Choose **Add integration**, then **HomeKit Bridge**, and pick lights, sensors, binary sensors and buttons. A code appears under **Notifications**. In the Home app on the iPhone, tap **+**, then **Add Accessory**, and scan it. You get the flowers, the temperature, humidity and light, and the buttons as switches. Asleep or awake shows as a sensor for someone in the room. In the bridge's options, leave carbon dioxide out: Apple Home would turn it into a warning, and [Clover isn't an alarm](README.md).

**Google Home and Alexa** go through their clouds. The easy way is Home Assistant Link, a paid service that was called Home Assistant Cloud before: open **Settings**, then **Home Assistant Link**, connect one of them, and choose what it may see. Both get the flowers, the temperature and the buttons, which appear as scenes: "Alexa, turn on Wet diaper". Google Home also gets humidity and carbon dioxide.

## Good to know

- **How fresh it is.** Home Assistant asks Clover every 30 seconds, and at once after a button. What a phone logs can take that long to appear.
- **At night** Clover keeps the flowers low, so one can be darker than you asked.
- **With twins,** Asleep means that at least one of them is. The buttons are for the first child. Assist and both actions can pick the other one.
- **A timer that someone forgot,** such as a feed that began three hours ago, isn't taken for a new one. Clover says when it began, and leaves its end to you.
- **Clover isn't a baby monitor or an alarm.** Automations are for comfort.

## When something's wrong

| What you see | What to do |
| --- | --- |
| Clover isn't under Discovered | Choose **Add integration** and type its address. Some routers keep devices from finding each other. |
| "Clover didn't answer at this address" | Open the same address in a browser on the same network. If that works, try the address in numbers. |
| "Clover doesn't know this key" | Copy it again without a word before or behind it, or make a new one. |
| Home Assistant asks you to sign in to Clover again | The key was removed, or Clover was started over. Make a new key and paste it. Everything else stays as it was. |
| Everything is Unavailable | Clover is unplugged, restarting or off the Wi-Fi. It comes back by itself, also at another address. |
| One value is Unknown | Clover doesn't have it right now. After a restart, the air sensor takes up to a minute. |
| Assist doesn't understand "When did Wren last eat?" | Tick **Care** for the key in Clover's app. |

If you ask for help, add the file from **Download diagnostics**, in the menu with the three dots on Clover's page. It has no key, no names and nothing from the log.

## Take it out again

1. In Home Assistant, open **Settings**, then **Devices & services**, then **Clover**. In the menu with the three dots, choose **Delete**.
2. In Clover's app, open the key under **People and phones** and take it back.
3. In the Marketplace or in HACS, open Clover and uninstall it.

What Home Assistant logged stays in Clover.
