[Clover](../../README.md) / v2

<div align="center">

# Clover v2

**Two flowers for the nursery wall, and an app for everyone who looks after the baby.**

[Start with one board](#start-with-one-board) · [Wire it](wiring.md) · [Print the case](../../hardware/v2/README.md) · [Connect your things](connect.md) · [All guides](#guides)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/home-night.webp">
  <img src="images/home-day.webp" width="100%" alt="Clover on a nursery wall with two lit flowers and the name Wren. Beside it, three phones on an oak shelf show the same baby's day in three looks.">
</picture>

</div>

<br>

Clover remembers the feeds, the diapers, the sleep and the firsts, so you can look at your baby. It runs on a small board in your home. There is no account, no subscription and no cloud, and it works when the internet doesn't.

You build it yourself, from parts that anyone can buy.

> [!IMPORTANT]
> **Nobody has built one yet.** v2 is designed, programmed and tested on a simulator. The phones on this page show the real app with an invented family. The pictures of Clover on a wall are renders. [The plan](plan.md) says what is left.

## One tap is enough

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/tap-night.webp">
  <img src="images/tap-day.webp" width="100%" alt="A finger taps Wet, and a line says: Wet diaper, saved, with Dirty too and Undo beside it. Then a tap starts a feed.">
</picture>

Tap *Wet* and it's saved, with the time. Color, size and a note can come later, or never. *Undo* stays next to it.

- **Every phone shows the same day.** What one parent taps appears on the other's phone.
- **It works at the park too.** The phone keeps what you log, and Clover gets it when you're home.
- **At night it's dim amber on black,** and the buttons grow where there's room. Switch GitHub to its dark theme and this page shows you.
- **It comes in three looks:** Hills, Bloom and Blocks. Each phone picks its own.

## Start with one board

A [XIAO ESP32-C5](wiring.md#base-build) for about $13 and a phone charger run the whole app. There is nothing to solder. It can stand on any shelf that your Wi-Fi reaches, out of a child's reach. Add the rest when you feel like it:

| You add | You get | Parts so far |
| --- | --- | ---: |
| **The board** | The whole app, on every phone in the home | $13 |
| **The air sensor,** on a small perfboard | CO₂, temperature and humidity, said in one sentence | $46 |
| **The lights** and a light sensor | Two flowers that dim with the room: a night light, and a glow while you feed | $76 |
| **The case** | What the picture shows | $106 |

With a charger and shipping it comes to [about $122](wiring.md#parts), or $97 if you already own a charger, wire and filament. Air quality ($16) and a clock that runs through a power cut ($8) are extras.

**Want to try the app first?** `npm ci` and `npm run demo` in [app/](../../app/README.md) make one page with an invented family, `app/build/demo.html`. It opens in any browser and needs no Clover.

## Every day has a shape

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/days-night.webp">
  <img src="images/days-day.webp" width="100%" alt="Days in the three looks: a row of mountains for each day, a calendar of small flowers, and strips of color.">
</picture>

Feeds, sleep and diapers draw each day by themselves, as mountains, a flower or a strip of color. Drag across today's picture to look back through it. In Days, open any day to read it, or search for the one you mean.

There are no scores, targets or streaks. Clover records and never judges.

## Take over without asking

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/family-night.webp">
  <img src="images/family-day.webp" width="100%" alt="Three pages: what happened while you were away, the page for the two parents with a heart to send, and the page for a helper.">
</picture>

- **While you were away** says what happened since you last looked.
- **Us** is for the two of you: a heart that lights the flowers in the other's color, a note, and *Your turn*.
- **A helper gets a page of their own.** A grandparent or a sitter sees the last feed, the last diaper, how you do things, and who to call. They never see your letters or notes, and the page closes when you said it would.

## Twins fit on one page

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/twins-night.webp">
  <img src="images/twins-day.webp" width="100%" alt="Today with two babies, Wren and Lark, each with their own row of buttons, in the three looks.">
</picture>

Each baby has their own buttons, so nobody has to switch at 3 am. If something went to the wrong one, give it to the other.

## For the doctor, and for a worried night

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/doctor-night.webp">
  <img src="images/doctor-day.webp" width="100%" alt="Medicine with the last dose and who to call, growth as the baby's own curve, and the page for a doctor's visit.">
</picture>

- **Medicine** shows what was given and when, and who to call if it was too much.
- **Growth** is your baby's own curve. There are no percentiles and no comparisons.
- **For the doctor** puts your questions and the last days on one page that you can print.

The advice in the app comes from public sources such as the American Academy of Pediatrics and the NHS, and each card names its source. **No pediatrician has read it yet.** That has to happen before v2 ships.

## Something to keep

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/book-night.webp">
  <img src="images/book-day.webp" width="100%" alt="The Book's cover, a month's page with a line to remember it by, and a month's poster.">
</picture>

Each month becomes a page and a poster, drawn from your own days. Firsts, letters and photos go with it. You can print a poster for the wall, or the whole Book.

## On the wall

<a href="../../hardware/v2/README.md"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../hardware/v2/images/exploded-dark.jpg">
  <img src="../../hardware/v2/images/exploded.jpg" width="100%" alt="The housing taken apart: the base with its board, sensors and lights, two rings with petals, the arch, and the planter with the name Wren. Computer render.">
</picture></a>

The case is smaller than a paperback: 96 × 152 × 19 mm. It hangs on two screws, and none show from the front. It prints without supports in about 13 hours, from 100 g of filament. Choose from six flowers, and put your baby's name on the planter.

## It works with what you have

Say "Hey Siri, wet diaper". Tap a ten-cent sticker by the changing table. Or add Clover to [Home Assistant](home-assistant.md), and through it to Apple Home, Google Home and Alexa. Each of them gets [a key](connect.md#a-key-for-each-thing) that can do only what you ticked. The app shows you the steps for Siri and stickers.

## It's yours

- **Everything stays in your home,** on Clover and on your phones. Clover asks an internet server for the time, and nothing else.
- **It belongs on a Wi-Fi you trust,** because nothing in it is encrypted. Someone on your Wi-Fi who knows how could read along, or pass for Clover. Someone who takes the board and a cable can read all that's on it, your Wi-Fi password too.
- **Photos never leave the phones** you put them on, unless you send them somewhere.
- **You can take it all with you:** a backup to restore, or a spreadsheet to read.
- **It's open source,** under the [MIT license](../../LICENSE). Change whatever you like.

## What it isn't

Clover is a notebook and a night light. **It isn't a medical device or a baby monitor,** and it doesn't detect smoke, gas or carbon monoxide. It never watches your baby. Keep your normal alarms, and call your doctor when you're worried.

## Guides

| I want to | Guide |
| --- | --- |
| Buy the parts and solder the board | [Wiring](wiring.md) |
| Print the case and put it together | [Housing](../../hardware/v2/README.md) |
| Use Siri, stickers or scripts | [Your other things](connect.md) |
| Bring it into a smart home | [Home Assistant](home-assistant.md) |
| Know what the app does, and why | [The app](app.md) |
| Work on the app | [app/](../../app/README.md) |
| Work on the firmware | [Firmware](firmware.md) |
| Write a program that talks to Clover | [API](api.md) |
| See what was decided, and what was ruled out | [Design](design.md) |
| Help with what is left | [The plan](plan.md) |

v2 is a new device. It shares no parts, firmware or data with v1, and nothing moves over. [v1](../../README.md) stays on `main` and still gets fixes.
