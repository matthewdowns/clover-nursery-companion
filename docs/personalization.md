[Clover](../README.md) / [Guides](README.md) / Personalization

# Make a family build

Clover ships generic: a sample child called Baby, a clover-green palette and a blank lid. A family build adds three optional layers on top, without changing Clover itself.

| Layer | File | Changes |
| --- | --- | --- |
| Profile | `profile.json` | Child's name, caregivers, letters and dedication |
| Theme | `theme.json` | Dashboard colors |
| Lid art | `art.py` | Raised artwork on the printed lid |

One board serves **one child**. Everyone who connects sees the same name, letters and author labels. Changing the profile relabels existing records. It does not make a separate journal.

## Choose where to keep it

**A family repository** is the best home for a build you will keep. Each child gets a private repository that includes Clover as a Git submodule, pinned to an exact commit. The family files sit beside it, and every generated file stays in the family repository's ignored `build/` folder.

```text
clover-nursery-companion-<name>/   private
├── clover/                         Clover, pinned to a reviewed commit
├── profile.json
├── theme.json                      optional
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

**A quick local build** needs no second repository. In a Clover clone, copy the example to `profile.local.json` and, optionally, write a `theme.local.json`. Git ignores both. Keep a copy elsewhere, because a fresh clone will not have them.

## Edit the profile

Edit the profile with a UTF-8 text editor. Keep all eight fields and supply a non-empty string for each.

| Field | Where it appears | Maximum characters |
| --- | --- | ---: |
| `child` | Today, celebrations, Firsts and the printed cover | 24 |
| `author1`, `author2` | The two people who can sign in, and the name on their entries, memories and letters | 20 each |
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

## Build and upload

The [Clover tool](../tools/clover.py) works the same on Windows, macOS and Linux. It finds the profile and theme on its own. Run it with Python 3.10 or newer, using `py` on Windows in place of `python3`. From a family repository, prefix the paths with `clover/`. From a Clover clone, run them as shown.

```sh
python3 tools/clover.py setup                  # once per computer: ESP8266 core and libraries
python3 tools/clover.py build                  # generate and compile, never flashes
python3 tools/clover.py upload --verify-only   # compare a running board with this build
python3 tools/clover.py upload                 # flash over USB, then confirm the data survived
```

`setup` needs the [Arduino CLI](https://arduino.github.io/arduino-cli/latest/installation/) or Arduino IDE 2. `upload` finds the board's USB port on its own. For a board that is not running Clover yet, add `--new-board` to skip the data checks. Pass `--port` if more than one is connected. Before and after flashing it refuses an active feeding timer, compares the care log, Firsts, letters, birthday and light settings, and checks that the board serves this build. Close any serial monitor first. Back up the journal before every upload anyway.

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

The generated headers and compiled firmware contain the profile. Do not share them or add them to a public fork. Keep family changes in the family repository and send general improvements to Clover itself. Keep an independent private copy of the profile, birthday and letters. See [what the device backup includes](data.md).
