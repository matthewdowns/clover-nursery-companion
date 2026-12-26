[Clover](../../README.md) / [v2](README.md) / [Connect other apps and devices](connect.md) / Home Assistant

# Clover in Home Assistant

[Home Assistant](https://www.home-assistant.io) is free software that runs a smart home on a small computer in your house. It finds Clover automatically and connects to it on your home network.

You can then ask a speaker in the kitchen when Wren last ate, log a wet diaper with a wireless button, and run the humidifier while the air is dry.

## What you get

What appears depends on what you select for Home Assistant's [key](connect.md#a-key-for-each-thing), and on what your Clover was built with.

| Selected for the key | In Home Assistant |
| --- | --- |
| **Room data** | Temperature, humidity, carbon dioxide, air index and light |
| **Latest entries** | Asleep or awake, and since when. The time of the last feed and the last diaper, and the side of a breastfeed |
| **Lights** | The left and the right flower, with color, brightness and three effects: Steady, Night light and Slow fade |
| **Breastfeed** | Buttons: Start feed left, Start feed right, End feed, Start or end feed |
| **Bottle** | Button: Log bottle |
| **Diaper** | Buttons: Log wet diaper, Log dirty diaper |
| **Sleep** | Buttons: Start sleep, End sleep, Start or end sleep |
| Any type | The action [Clover: Log](#two-actions), for types without a button |

- **Start or end feed** starts a feed on the next side, or ends the feed that's running. **Start or end sleep** works the same way.
- **Start feed left** switches sides if a feed is running on the right.
- **Log bottle** logs the same amount as last time.
- **A button pressed twice within a minute** logs once. Wet and dirty within a minute are one diaper with both.
- There are no counts, averages or scores. A missing or old value is shown as Unknown.

## Install

You need Home Assistant 2026.10 or later, and Clover v2 on the same home network.

**Home Assistant 2026.11 or later**

1. Copy the address of this repository from your browser.
2. In Home Assistant, open **Settings**, then **Marketplace**. In the upper right corner, choose **Add from link**, paste the address and choose **Add**. The first time, it asks you to connect a free GitHub account.
3. Open **Clover** in the list and choose **Install**. If it needs a restart, Home Assistant says so.

**Home Assistant 2026.10, with [HACS](https://www.hacs.xyz)**

1. Open **HACS**. In the menu with the three dots, choose **Custom repositories**, paste the address of this repository, choose **Integration** and then **Add**.
2. Open **Clover** in the list, choose **Download**, and restart Home Assistant.

**Without either,** copy the folder `custom_components/clover` from this repository into the folder `custom_components` beside Home Assistant's `configuration.yaml`, and restart.

## Connect

1. In the Clover app, open **More**, then **Settings**, then **Siri, stickers, smart home**. Tap **Smart home: Home Assistant**. This selects what most families use, and you can change it. Tap **Create key**, then **Copy key**.
2. In Home Assistant, open **Settings**, then **Devices & services**. **Clover** is under **Discovered**. Choose **Add** and paste the key. With Home Assistant's phone app, you can do both steps on one phone.

If Clover isn't listed, choose **Add integration**, search for Clover, and enter both:

- **Address:** `clover.local`, or its IP address
- **Key:** 32 letters and numbers. Spaces are ignored.

To change later what Home Assistant can do, open its key in the app, under **Siri, stickers, smart home** in Settings, and change the selection. Home Assistant updates within 30 seconds.

## Ask Assist

Assist is Home Assistant's own voice assistant, on a speaker, in its phone app and in the browser. It understands these as soon as Clover is connected:

| Say | Assist answers |
| --- | --- |
| "When did Wren last eat?" | Last feed 1:30 pm, left side, 40 minutes ago. It lasted 14 minutes. |
| "When was Wren last changed?" | Last diaper 1:45 pm, wet, 25 minutes ago. |
| "Is Wren asleep?" | Asleep for 20 minutes, since 1:50 pm. |
| "What medicine has Wren had?" | Last medicine: vitamin D, 11:10 am, 3 hours ago. |
| "How was the day?" | Today: 3 feeds, 6 ounces by bottle, 2 diapers. Longest sleep 1 hour 10 minutes. |
| "How's the nursery?" | 72 degrees, fresh air. |
| "The baby woke up" | Sleep ended after 20 minutes. |
| "Wet diaper" | Saved. Wet diaper, 2:10 pm. |
| "Feed right" | Feed started, right side, 2:10 pm. |
| "Log a bottle" | Saved. Bottle, 3 ounces, 2:10 pm. Same amount as last time. |
| "Clover note smiled at the cat" | Saved: smiled at the cat |

"Dirty diaper", "Stop the feed" and "The baby fell asleep" work too. With a second child, add the name: "Wet diaper for Robin" or "Robin fell asleep".

Home Assistant answers these without an AI model, even if you use one for other questions. What you say can still reach two services. One is the cloud service for speech, if you chose one. The other is that AI model, if you go on with the same conversation.

## Four automations

For each one: open **Settings**, then **Automations & scenes**. Choose **Create automation**, then **Create new automation**. In the menu with the three dots, choose **Edit in YAML**. Replace the text there with one of these, change the names to yours, and save.

**A button by the changing table.** Use any wireless button that works with Home Assistant, here `event.changing_table_button`. Press once for a wet diaper, twice for a dirty one.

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
      entity_id: "button.clover_log_{{ trigger.id }}_diaper"
```

If nothing happens, press the button and open its page in Home Assistant. It shows the name of this press. Add that name to the list.

An [NFC sticker](connect.md#stickers) can do the same: write it in Home Assistant's phone app, under **Settings**, then **Tags**, and use that tag as the trigger. On an iPhone, a notification appears first, and you tap it.

**The day in one message.** Every evening at 8 pm, one phone gets a summary of the day, here `notify.robins_phone`.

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

**A humidifier when the air is dry.** It needs a smart plug, here `switch.humidifier`, and a humidifier that starts when it gets power. One with a knob does. One with a touch button often doesn't. It starts below 35 % and stops above 45 %. It also stops when there's no reading.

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

**The hallway stays dim while the baby sleeps.** If someone turns on the hallway lamp, here `light.hallway`, it's set to 10 %. It also dims when the baby falls asleep.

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

**Clover: Ask** returns an answer as a sentence, for a message or a speaker, as in the second automation above. `about` is `feed`, `diaper`, `sleep`, `medicine`, `day` or `room`. The answer is in `answer`. With a `child`'s name, it's about that child, and otherwise about all of them.

**Clover: Log** logs any type that the key allows, with all its details. This one is a bottle that ended just now:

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
| `details` | Details for this type, such as `what: both` for a diaper. The [table of kinds](api.md#kinds) lists them all. |
| `at` | When it started. The default is now. |
| `duration` | How long it lasted. Without `at`, the entry ends now. |
| `note` | A note for the entry |
| `child` | `2` for the second child. The default is the first. |

Both take `config_entry_id` if you have two Clovers.

## Apple Home, Google Home and Alexa

Home Assistant can add Clover to these.

**Apple Home** is free, and the data stays at home. In Home Assistant, open **Settings**, then **Devices & services**. Choose **Add integration**, then **HomeKit Bridge**, and pick lights, sensors, binary sensors and buttons. A code appears under **Notifications**. In the Home app on the iPhone, tap **+**, then **Add Accessory**, and scan it. You get the flowers, the temperature, humidity and light, and the buttons as switches. Sleep is shown as an occupancy sensor. In the bridge's options, leave out carbon dioxide. Apple Home would show it as a warning, and [Clover isn't an alarm](README.md).

**Google Home and Alexa** use their own clouds. The easiest way is Home Assistant Link, a paid service that was called Home Assistant Cloud before: open **Settings**, then **Home Assistant Link**, connect one of them, and choose what it may see. Both get the flowers, the temperature and the buttons, which appear as scenes: "Alexa, turn on Wet diaper". Google Home also gets humidity and carbon dioxide.

## Good to know

- **Updates.** Home Assistant asks Clover every 30 seconds, and right after you press a button. An entry from a phone can take that long to appear.
- **At night,** Clover keeps the flowers dim, so they can be darker than you set them.
- **With twins,** Asleep means that at least one of them is asleep. The buttons are for the first child. Assist and both actions work for each child.
- **A forgotten timer,** such as a feed that started 3 hours ago, has to be ended before you can start a new one. Clover says when it started, and you add the end time in the app.
- **Clover isn't a baby monitor or an alarm.** Don't rely on an automation for safety.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| Clover isn't under Discovered | Choose **Add integration** and enter its address. Some routers keep devices from finding each other. |
| "Can't connect to Clover at this address" | Open the same address in a browser on the same network. If that works, try the IP address. |
| "Invalid key" | Copy only the key, without any words around it, or create a new one. |
| Home Assistant asks you to sign in to Clover again | The key was removed, or Clover was reset. Create a new key and paste it. Everything else stays the same. |
| Everything is Unavailable | Clover is unplugged, restarting or off the Wi-Fi. It reconnects automatically, also at another address. |
| One value is Unknown | There's no current reading. After a restart, the air sensor takes up to a minute. |
| Assist doesn't understand "When did Wren last eat?" | Select **Latest entries** for the key in the Clover app. |

If you ask for help, add the file from **Download diagnostics**, in the menu with the three dots on Clover's page. It has no key, no names and nothing from the log.

## Remove it

1. In Home Assistant, open **Settings**, then **Devices & services**, then **Clover**. In the menu with the three dots, choose **Delete**.
2. In the Clover app, open **Siri, stickers, smart home** in Settings again, tap the key and tap **Remove access**.
3. In the Marketplace or in HACS, open Clover and uninstall it.

The entries that Home Assistant logged stay in Clover.
