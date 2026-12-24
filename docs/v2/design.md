[Clover](../../README.md) / [v2](README.md) / Design

# v2 design

The rules that Clover v2 is built by, what was decided on the way, and what was ruled out.

**Contents:** [Ground rules](#ground-rules) · [Decisions](#decisions) · [Ruled out](#ruled-out)

v1 was the prototype: a NodeMCU on jumper wires inside a roomy case. v2 is the same idea built small:

- a XIAO ESP32-C5 board on a small piece of perfboard;
- parts anyone can buy, with no custom circuit board;
- one USB-C cable from an ordinary phone charger;
- a screw or clip for every part, with very little hot glue.

## Ground rules

- **The web app is the only interface.** The device has no screen, no speaker and no controls for everyday use. The one button, the Boot button already on the XIAO, is for setup and checks. The flowers show the answer for a few seconds, and only when asked.
- **No part is required.** Every sensor, the clock battery, the antenna and the lights are optional. A dead or missing part is reported in the app and never stops the device.
- **It has to be affordable.** Every function stays, at the lowest price that is still safe. [The wiring guide](wiring.md#what-each-function-costs) says what each one costs, so a family can leave out what it doesn't need.
- **No batteries except the clock's coin cell.** The device runs from an ordinary USB-C phone charger.
- **Family builds choose their lights:** LED type, count, colours and brightness cap, set the same way as the family profile.
- **Updates go over Wi-Fi.** The first install goes through the same USB-C port that powers Clover, from [a web page](firmware.md#the-install-page).
- **Clover is a companion, not a safety device.** It isn't a medical monitor, and it doesn't detect smoke, gas or carbon monoxide.

The app has [principles of its own](app.md#promise-and-principles).

## Decisions

- **Three looks:** the app has Hills, Bloom and Blocks, and each phone picks its own. Each draws the day, the weeks and the graphs its own way. Everything else has one layout, and takes its letters, colours and corners from the look.
- **Edited text stays.** Only a removed entry's text is erased, in all its versions. An edited entry keeps its history, which is what undo and "who changed this" read. To erase words for good, remove the entry and write it again.
- **Names stay.** A removed person, child or item of a family's own keeps its name, because other entries still show it. The family's shared settings, such as contacts, aren't erased either.
- **First paint and photos:** the pages' security policy lets in `blob:` images, for photos. What picks day or night before the first paint is a small script inside the page, named by its hash. Nothing else may be inline. Nothing comes from another site.
- **Setup page and trust:** a page without a token may use the Wi-Fi routes only over the hotspot, and only if Clover has no family yet or the hotspot was started by the button. Otherwise it takes a parent's phone.
- **One hold, one phone:** each hold of the button lets in one new parent at most. It shows in the list of phones, so it can't happen unseen.
- **Start over, the phone that stays:** it keeps its token and phone number, and becomes person 1. The app asks for a name and writes the new `person` entry first.
- **Start over and the air sensor:** what the VOC sensor has learned is kept. It describes the room, not the family.

## Ruled out

| Idea | Why not |
| --- | --- |
| Screen or buttons for everyday use | The web app does this better, and a wall unit can't be reached from a nursing chair. |
| Speaker or buzzer | A fault or compromise could play loud sound beside a sleeping baby. |
| microSD, SSD or a Linux board for photos | Photos and video stay on the phones. Extra storage adds cost, heat and failure points. |
| LiPo battery | Fire risk, and charging warms the temperature sensor. |
| Motion sensor or path light | Not needed. |
| Barrel-jack or wide-input power | Every common charger is USB. USB-C with fixed 5 V is simpler and can't be over-volted. |
| A custom circuit board | Anyone should be able to build one from parts they can buy. |
