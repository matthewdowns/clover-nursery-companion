[Clover](../../README.md) / v2

<div align="center">

# Clover v2

**Two flowers for the nursery wall, and an app for everyone who looks after the baby.**

[Try the app](https://matthewdowns.github.io/clover-nursery-companion/) · [Start with one board](#start-with-one-board) · [Building guide (PDF)](Clover-building-guide.pdf) · [Wiring](wiring.md) · [Print the case](../../hardware/v2/README.md) · [Connect other apps](connect.md) · [All guides](#guides)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/home-night.webp">
  <img src="images/home-day.webp" width="100%" alt="Clover on a nursery wall with two lit flowers and the name Wren. Beside it, three phones on an oak shelf show Today, the Journal and the Family page.">
</picture>

</div>

<br>

Clover keeps a log of feeds, diapers, sleep and milestones, and shows the air in the nursery. It runs on a small board in your home. There is no account, no subscription and no cloud, and it works without the internet.

You build it yourself, from parts that anyone can buy.

> [!IMPORTANT]
> **Nobody has built one yet.** v2 is designed, programmed and tested on a simulator. The phones on this page show the real app with sample data. The pictures of Clover on a wall are renders. [The plan](plan.md) says what is left.

## Log with one tap

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/tap-night.webp">
  <img src="images/tap-day.webp" width="100%" alt="A finger taps Log diaper and then Save wet diaper. The app says that the diaper is saved, with a button to undo.">
</picture>

Tap *Log diaper*, then *Save wet diaper*. You can add the color, the size and a note there or later. *Undo* is in the message that says it's saved.

- **All phones show the same log.** An entry from one parent appears on the other's phone.
- **It works away from home.** The phone keeps your entries and syncs them when you're back.
- **At night it's dim amber on black,** and the buttons are larger where there's room. With GitHub's dark theme, the pictures on this page show it.

## Start with one board

A [XIAO ESP32-C5](wiring.md#base-build) for about $13 and a phone charger run the whole app. There is nothing to solder. It can stand on any shelf that your Wi-Fi reaches, out of a child's reach. You can add the rest later:

| You add | You get | Parts so far |
| --- | --- | ---: |
| **The board** | The whole app, on every phone in the home | $13 |
| **The air sensor,** on a small perfboard | CO₂, temperature and humidity | $46 |
| **The lights** and a light sensor | Two flowers that dim with the room: a night light, and a glow while you feed | $76 |
| **The case** | What the picture shows | $106 |

With a charger and shipping it comes to [about $122](wiring.md#parts), or $97 if you already own a charger, wire and filament. Air quality ($16) and a clock that runs through a power cut ($8) are extras.

**Want to try the app first?** `npm ci` and `npm run demo` in [app/](../../app/README.md) make one page with sample data, `app/build/demo.html`. It opens in any browser and needs no Clover.

## See the whole day

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/days-night.webp">
  <img src="images/days-day.webp" width="100%" alt="The Journal with today's totals and entries, an earlier day, and a drawing of a day for the baby book.">
</picture>

The app draws each day from its feeds, sleep and diapers, as a flower. In the *Journal*, you can open any day or search for an entry.

There are no scores, targets or streaks.

## Share the log

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/family-night.webp">
  <img src="images/family-day.webp" width="100%" alt="Three pages: the entries since you last opened the app, the Family page with a heart to send, and the page for a helper.">
</picture>

- **While you were away** lists what others logged since you last opened the app.
- **Family** is the parents' page. You can send a heart, which lights the flowers in the other parent's color, leave a note, or hand off when it's the other parent's turn.
- **Helpers have their own page.** A grandparent or a sitter sees the last feed, the last diaper, your care notes and who to call. They don't see your letters or notes, and you choose when their access ends.

## Twins on one page

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/twins-night.webp">
  <img src="images/twins-day.webp" width="100%" alt="Today with two babies, Wren and Lark, the form for a feed that says whose it is, and the Journal.">
</picture>

Each baby has their own buttons, so you don't have to switch between them. If you log something for the wrong baby, you can move it to the other.

## Medicine, growth and doctor visits

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/doctor-night.webp">
  <img src="images/doctor-day.webp" width="100%" alt="Medicine with the last dose and who to call, the baby's weight and length measurements, and the page for a doctor's visit.">
</picture>

- **Medicine** shows what was given and when, and who to call if it was too much.
- **Growth** lists your baby's weight, length and head size, and draws them as a graph. Clover works out no percentiles and makes no comparisons.
- **For the doctor** puts your questions and the last days on one page that you can print.

The advice in the app comes from public sources such as the American Academy of Pediatrics and the NHS, and each card names its source. **No pediatrician has read it yet.** That has to happen before v2 ships.

## The baby book

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/book-night.webp">
  <img src="images/book-day.webp" width="100%" alt="The baby book's cover, a month's page with a note, and a month's poster.">
</picture>

Each month has a page and a poster, drawn from your own days. Milestones, letters and photos are in it too. You can print a poster or the whole book.

## On the wall

<a href="../../hardware/v2/README.md"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../hardware/v2/images/exploded-dark.jpg">
  <img src="../../hardware/v2/images/exploded.jpg" width="100%" alt="The housing taken apart: the base with its board, sensors and lights, two rings with petals, the arch, and the planter with the name Wren. Computer render.">
</picture></a>

The case is smaller than a paperback: 96 × 152 × 19 mm. It hangs on two screws, and none show from the front. It prints without supports in about 13 hours, from 100 g of filament. Choose from six flowers, and put your baby's name on the planter.

## Where do I set it?

Everyone installs the same program. What's about your family is set in the app, on any parent's phone, and is on all phones at once. Only a board's parts are in a file.

| | Where |
| --- | --- |
| **Names and birth dates** | The app asks at the start. Later: More, *Settings*, *Family*, then *Family details* or *People and phones* |
| **The app's color:** terracotta, rose, violet, blue or green | More, *Settings*, *Family color* |
| **The dedication of the baby book** | *Baby book*, *Cover*, *Words on the cover* |
| **Time zone** | Nowhere: the first phone tells Clover |
| **Which lights the board has** | `device.local.json`, or the install page |
| **How bright they are, and quiet hours** | More, *Settings*, *Room and lights* |
| **Name on your network,** if not `clover.local` | `device.local.json`: `hostname` |
| **A name or your own drawing on the case** | [Printed with it](../../hardware/v2/README.md#make-it-yours): `--name` and `--art` |

[`device.local.json`](firmware.md#this-boards-settings-file) is a copy of `device.example.json` that you change. Git ignores it. Most builds don't need one.

## Siri, stickers and smart home

Say "Hey Siri, wet diaper". Tap a ten-cent sticker by the changing table. Or add Clover to [Home Assistant](home-assistant.md), and through it to Apple Home, Google Home and Alexa. Each one uses [a key](connect.md#a-key-for-each-thing) that can only do what you select. The app shows the steps for Siri and stickers.

## Your data

- **Everything stays in your home,** on Clover and on your phones. Clover asks an internet server for the time, and nothing else.
- **Use it on a Wi-Fi you trust,** because nothing is encrypted. Someone on your Wi-Fi could read the traffic, or pretend to be Clover. Someone who has the board and a cable can read everything on it, including your Wi-Fi password.
- **Photos stay on the phone** where you add them, unless you send them somewhere.
- **You can download everything** as a backup or as a spreadsheet.
- **It's open source,** under the [MIT license](../../LICENSE). Change whatever you like.

## What it isn't

Clover is a log and a night light. **It isn't a medical device or a baby monitor,** and it doesn't detect smoke, gas or carbon monoxide. It doesn't monitor your baby. Keep your normal alarms, and call your doctor when you're worried.

## Guides

| I want to | Guide |
| --- | --- |
| Build one, step by step with pictures | [Building guide, PDF](Clover-building-guide.pdf) |
| Look up parts, prices, holes, wires and checks | [Wiring](wiring.md) |
| Print the case and put it together | [Housing](../../hardware/v2/README.md) |
| Use Siri, stickers or scripts | [Connect other apps and devices](connect.md) |
| Use it in a smart home | [Home Assistant](home-assistant.md) |
| Read what the app does, and why | [The app](app.md) |
| Work on the app | [app/](../../app/README.md) |
| Work on the firmware | [Firmware](firmware.md) |
| Write a program that talks to Clover | [API](api.md) |
| See what was decided, and what was ruled out | [Design](design.md) |
| Help with what is left | [The plan](plan.md) |

v2 is a new device. It shares no parts, firmware or data with v1, and nothing moves over. [v1](../../README.md) stays on `main` and still gets fixes.
