[Clover](../README.md) / [Guides](README.md) / Development

# Develop and test Clover

For a name, color or lid change, make a [family build](personalization.md). A stock firmware upload needs no frontend tooling.

## Source map

| Path | Responsibility |
| --- | --- |
| [NurseryCompanionWeb.ino](../NurseryCompanionWeb/NurseryCompanionWeb.ino) | HTTP routes, Wi-Fi, sensors, clock and device lifecycle |
| [Timeline.h](../NurseryCompanionWeb/Timeline.h) · [CareBackup.h](../NurseryCompanionWeb/CareBackup.h) · [CareCsv.h](../NurseryCompanionWeb/CareCsv.h) | Rolling records, restore and export |
| [ClimateArchive.h](../NurseryCompanionWeb/ClimateArchive.h) · [Flowers.h](../NurseryCompanionWeb/Flowers.h) | Room trends and lighting engine |
| [FamilyJournal.h](../NurseryCompanionWeb/FamilyJournal.h) · [Garden.h](../NurseryCompanionWeb/Garden.h) | Firsts, letters and earned dates |
| [Keepsakes.h](../NurseryCompanionWeb/Keepsakes.h) | Hearts and growth as fixed records |
| [dashboard/](../NurseryCompanionWeb/dashboard/) | HTML, CSS and JavaScript for stories, lights, garden, keepsakes and book |
| [generate_dashboard_gzip.py](../NurseryCompanionWeb/generate_dashboard_gzip.py) · [dashboard_theme.py](../NurseryCompanionWeb/dashboard_theme.py) · [dashboard_extras.py](../NurseryCompanionWeb/dashboard_extras.py) · [palette.json](../NurseryCompanionWeb/dashboard/palette.json) | Embedded page, family profiles, color themes and extras |
| [tools/clover.py](../tools/clover.py) | Cross-platform setup, build, upload, case and pin commands |
| [hardware/](../hardware/) | Case generator, Blender render script and print files |
| [tests/](../tests/) | Browser, customization, lighting and keepsake storage checks |

## Rebuild the dashboard

Edit the dashboard sources. From the repository root, run the [generator](../NurseryCompanionWeb/generate_dashboard_gzip.py) with Python 3.10+ and the Tailwind CSS 4.1.18 CLI on your PATH. You can also supply a path to the standalone CLI.

```sh
python NurseryCompanionWeb/generate_dashboard_gzip.py --tailwind tailwindcss
```

Use `py` on Windows or `python3` on macOS or Linux if `python` is missing. Commit the three generated headers with the source edits. When you add or change a brand color, the green family that themes recolor, list it in `palette.json`. Leave illustration colors out of the list. `Dashboard.h` holds the readable generic page for review and tests. The board stores only `DashboardGzip.h`, the matching compressed page. `DashboardIcon.h` holds the home-screen icon and app manifest, drawn by `dashboard_icon.py` in the page's own colors. Without the Tailwind option the generator reuses the existing stylesheet. Use `--profile`, `--theme` and `--extras` only for a private output under `build/`.

## Test locally

The browser tests use simulated data. Install Node.js and Playwright, then run the checks from the project root.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/journal.cjs
node tests/firsts.cjs
node tests/garden.cjs
node tests/stories.cjs
node tests/lights.cjs
node tests/caregiver.cjs
node tests/bottles.cjs
node tests/keepsakes.cjs
python tests/profile.py
python tests/theme.py
python tests/extras.py
```

The same checks run on Linux, macOS and Windows for every push. Set `CHROMIUM_PATH` to a local Chromium or Edge executable if necessary. The profile, theme and extras tests build in a temporary folder. Three host tests run firmware code on your computer: the lighting engine for fades, cue priority, timer state, quiet hours, zero brightness and clock wraparound, the keepsake store for replacement, rollover, removal, power cuts and damaged files, and the care log for retries, edits, segment rollover, the notes budget, backup and restore, and recovery after a power cut.

```sh
c++ -std=c++14 tests/flowers.cpp -o flowers-test
./flowers-test
c++ -std=c++17 -Itests/mock -INurseryCompanionWeb tests/keepsakes.cpp -o keepsakes-test
./keepsakes-test
c++ -std=c++17 -Itests/mock -INurseryCompanionWeb tests/timeline.cpp -o timeline-test
./timeline-test
```

On Windows, use the `c++` from MinGW-w64 or LLVM. Git ignores the executable. For a board build, install the Arduino dependencies once, then compile the generic sketch. Neither command flashes a board.

```sh
python tools/clover.py setup
python tools/clover.py build
```

## Contributing

Describe the device and browser, what you expected, and how to reproduce the issue. Use invented sample records. Omit serial output showing hotspot credentials, network names, real profiles, exported books and backups. For interface changes include a phone-sized preview and check reduced motion. For enclosure changes run the [geometry checks](../hardware/README.md#regenerate) and distinguish rendered previews from physical test prints.

[API reference](api.md) · [MIT license](../LICENSE) · [Third-party notices](../THIRD_PARTY_NOTICES.md)
