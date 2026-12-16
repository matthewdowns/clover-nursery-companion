[Clover](../README.md) / [Guides](README.md) / Personalization

# Make a family build

Clover ships generic: a sample child called Baby, a clover-green palette and a blank lid. A family build adds three optional layers on top, without changing Clover itself.

| Layer | File | Changes |
| --- | --- | --- |
| Profile | `profile.json` | Child's name, caregivers, letters and dedication |
| Theme | `theme.json` | Dashboard colors |
| Extras | `extras.json` | Birth story, family words, family dates, a lullaby and dedication art |
| Lid art | `art.py` | Raised artwork on the printed lid |

One board serves **one child**. Everyone who connects sees the same name, letters and author labels. Changing the profile relabels existing records. It does not make a separate journal.

## Choose where to keep it

**A family repository** is the best home for a build you will keep. Each child gets a private repository that includes Clover as a Git submodule, pinned to an exact commit. The family files sit beside it, and every generated file stays in the family repository's ignored `build/` folder.

```text
clover-nursery-companion-<name>/   private
├── clover/                         Clover, pinned to a reviewed commit
├── profile.json
├── theme.json                      optional
├── extras.json                     optional
└── hardware/<name>/art.py          optional
```

Create it once. Use your own repository name and keep it private.

```sh
mkdir clover-nursery-companion-rowan && cd clover-nursery-companion-rowan
git init
git submodule add https://github.com/matthewdowns/clover-nursery-companion.git clover
cp clover/profile.example.json profile.json
```

Clover's own `.gitignore` ignores every JSON file to keep family data out of the public project, so don't copy it unchanged. Write one that ignores `build/`, backups, exports and Wi-Fi settings, then commit the submodule and profile.

**A quick local build** needs no second repository. In a Clover clone, copy the example to `profile.local.json` and, optionally, write a `theme.local.json` and `extras.local.json`. Git ignores all three. Keep a copy elsewhere, because a fresh clone will not have them.

## Edit the profile

Edit the profile with a UTF-8 text editor. Keep all nine fields and supply a non-empty string for each.

| Field | Where it appears | Maximum characters |
| --- | --- | ---: |
| `child` | Today, celebrations, Firsts and the printed cover | 24 |
| `author1`, `author2` | The two people who can sign in, and the name on their entries, memories and letters | 20 each |
| `nursing` | Who breastfeeds: `author1`, `author2` or `both`. When one author nurses, the other's feed form offers only bottles and formula, unless they edit a nursing entry. | — |
| `sender` | Writer of letters saved by a guest or before sign-in existed. Use one author's name to make those letters theirs. | 24 |
| `signature` | Sign-off on the sender's letters. Letters from an author whose name differs from `sender` sign with that name instead. | 60 |
| `envelope` | Address on the sealed envelope | 22 |
| `dedication` | Main message on the parchment | 300 |
| `closing` | Final line on the parchment | 60 |

Use letters, digits, spaces, periods, apostrophes and hyphens for names. Keep the two authors in the same order when updating. Memories, care entries, letters and each browser's sign-in store numeric author IDs.

## Pick colors

Without a theme, the dashboard is clover green. A theme recolors every brand color in light and dark mode together. Illustrations such as the moon, the wax seal and the dedication's twilight sky keep their own colors.

The simplest theme names one hue in degrees on the [OKLCH](https://oklch.com) color wheel. Clover's primary green is 150. Try 20 for rose, 250 for blue or 300 for violet.

```json
{"hue": 250}
```

The shift keeps each color's perceived lightness, so text contrast stays the same. To choose exact colors, map any color listed in [palette.json](../NurseryCompanionWeb/dashboard/palette.json) to a replacement. You can combine both. Exact colors win.

```json
{"hue": 300, "colors": {"#005a26": "#5c337c"}}
```

## Add family extras

Extras make the build yours in ways a template can't. Every part is optional. A file with only `dates` is fine.

```json
{
  "birth": {
    "title": "The night you arrived",
    "story": "It snowed all evening…",
    "facts": [["Born", "3:12 AM"], ["Weight", "7 lb 4 oz"]]
  },
  "words": {
    "nursing": ["Your grandmother's rocking chair, and [[child]] in it."],
    "first": ["A page for the fridge door, by @"]
  },
  "dates": [{"date": "06-14", "title": "Our anniversary"}, {"date": "2021-09-03", "title": "The day we met"}],
  "lullaby": [["E5", 1], ["D5", 1], ["C5", 2], ["rest", 1]],
  "art": "dedication.svg"
}
```

| Part | What it does | Limits |
| --- | --- | --- |
| `birth` | A card at the top of the book and a page after the printed cover. `facts` are label and value pairs. | Title 60, story 1500, up to 8 facts of 24 and 40 characters |
| `words` | Joins the lines celebrations draw from. Groups are `nursing`, `milk`, `formula`, `wet`, `dirty` and `both` (captions, where `#` becomes the amount), `first` (titles, where `@` becomes the author) and `garden` (the evening reflection). | 40 lines per group, 200 characters each |
| `dates` | Shows the title on Today on that day each year. With a year, it counts them: "Our anniversary · 7 years". | 24 dates, titles of 40 characters |
| `lullaby` | Notes such as `"E5"` or `"F#4"` with a length in beats, or `"rest"`. It plays when a letter or chapter opens and when the dedication's seal breaks, if the chime is on. | 48 notes, 0.25 to 4 beats each |
| `art` | An SVG fragment that replaces the rabbit silhouette and two flowers in front of the dedication's rising moon. Draw in a `-160 -130 320 260` box, where the moon has radius 84 at the centre and the hill begins near y 31. The path is relative to `extras.json`. | Shapes, paths, groups and gradients only. No scripts, events or outside links. |

Words can name the family with `[[child]]`, `[[author1]]` and `[[author2]]`. Keep `<` out of all text. The build stops with a message when something doesn't fit.

## Build and upload

The [Clover tool](../tools/clover.py) works the same on Windows, macOS and Linux. It finds the profile, theme and extras on its own. Run it with Python 3.10 or newer, using `py` on Windows in place of `python3`. From a family repository, prefix the paths with `clover/`. From a Clover clone, run them as shown.

```sh
python3 tools/clover.py setup                  # once per computer: ESP8266 core and libraries
python3 tools/clover.py build                  # generate and compile, never flashes
python3 tools/clover.py upload --verify-only   # compare a running board with this build
python3 tools/clover.py upload                 # flash over USB, then confirm the data survived
python3 tools/clover.py upload --wifi          # the same over home Wi-Fi, for a mounted board
```

`setup` needs the [Arduino CLI](https://arduino.github.io/arduino-cli/latest/installation/) or Arduino IDE 2. `upload` finds the board's USB port on its own. For a board that is not running Clover yet, add `--new-board` to skip the data checks. Pass `--port` if more than one is connected. Before and after flashing it refuses an active feeding timer, compares the care log, Firsts, letters, birthday and light settings, and checks that the board serves this build. Close any serial monitor first. Back up the journal before every upload anyway.

`upload --wifi` sends the firmware to the board on your home Wi-Fi, with the same checks before and after. The board must already run a build made by `clover.py` on this computer. Each build includes a random update key that `clover.py` creates on first use and keeps in your user settings folder: `~/Library/Application Support/Clover` on macOS, `%APPDATA%\Clover` on Windows and `~/.config/Clover` on Linux, named after the family repository. The key never leaves your computer. The board sends a one-time challenge, and `clover.py` answers it with a signature over the firmware's checksum and size. The board refuses a wrong answer before writing anything, refuses while it runs its own hotspot or a feeding timer, and keeps its current firmware if the transfer fails or the checksum differs. To update from another computer, copy the key file there. If the key is lost, update once over USB to build in a new one. Arduino IDE builds have no key, so they turn wireless updates off.

To use Arduino IDE instead, run `build --sketch-only` and open `build/NurseryCompanionWeb/NurseryCompanionWeb.ino`. [Upload with the same board settings](getting-started.md#2-upload-the-sketch).

Set the birthday separately in **Settings → Style**, under the child's story. Use **Read the dedication** to preview the envelope again. The first-visit flag lives in each browser.

## Decorate the lid

Draw raised artwork for the lid in a short Python file, `art.py`, and keep it in the family repository. The [enclosure guide](../hardware/README.md#design-a-lid) describes the drawing helpers and the lid layout. Generate the printable kit and its renders with

```sh
python3 clover/tools/clover.py case hardware/<name>/art.py
```

The tool creates a Python environment for the CAD packages in `build/cad` and finds Blender 5.2 for the renders. Pass `--no-render` to skip them.

## Update Clover

In a family repository, move to a newer reviewed Clover commit or release tag. The command stages the new pin and never commits, pushes or uploads.

```sh
python3 clover/tools/clover.py pin <full-commit-hash-or-vX.Y.Z>
git diff --cached --submodule
python3 clover/tools/clover.py build
git commit -m "Update Clover"
```

After switching branches or commits, run `git submodule update --init` to restore the recorded revision. Builds stop if Clover has local changes or differs from the pin. Before moving to an older Clover, check that its data format is compatible.

## Keep family details private

The generated headers and compiled firmware contain the profile. Do not share them or add them to a public fork. Keep family changes in the family repository and send general improvements to Clover itself. Keep an independent private copy of the profile, extras, birthday and letters. See [what the device backup includes](data.md).
