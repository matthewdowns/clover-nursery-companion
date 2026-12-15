[Clover](../README.md) / [Guides](README.md) / Development

# Develop and test Clover

For a name or dedication change, use a [private profile](personalization.md). A stock firmware upload needs no frontend tooling.

## Source map

| Path | Responsibility |
| --- | --- |
| [NurseryCompanionWeb.ino](../NurseryCompanionWeb/NurseryCompanionWeb.ino) | HTTP routes, Wi-Fi, sensors, clock and device lifecycle |
| [Timeline.h](../NurseryCompanionWeb/Timeline.h) · [CareBackup.h](../NurseryCompanionWeb/CareBackup.h) · [CareCsv.h](../NurseryCompanionWeb/CareCsv.h) | Rolling records, restore and export |
| [ClimateArchive.h](../NurseryCompanionWeb/ClimateArchive.h) · [Flowers.h](../NurseryCompanionWeb/Flowers.h) | Room trends and lighting engine |
| [FamilyJournal.h](../NurseryCompanionWeb/FamilyJournal.h) · [Garden.h](../NurseryCompanionWeb/Garden.h) | Firsts, letters and earned dates |
| [dashboard/](../NurseryCompanionWeb/dashboard/) | HTML, CSS and JavaScript for stories, lights, garden and book |
| [hardware/](../hardware/) | Case generator, Blender render script and print files |
| [tests/](../tests/) | Browser, profile and lighting regression checks |

## Rebuild the dashboard

Edit the dashboard sources. From the repository root, run the [generator](../NurseryCompanionWeb/generate_dashboard_gzip.py) with Python 3.10+ and the Tailwind CSS 4.1.18 CLI on your PATH. You can also supply a path to the standalone CLI.

```sh
python NurseryCompanionWeb/generate_dashboard_gzip.py --tailwind tailwindcss
```

Use `py` on Windows or `python3` on macOS or Linux if `python` is missing. Commit both generated headers with the source edits. `Dashboard.h` embeds the generic HTML. `DashboardGzip.h` contains the matching compressed page and hash. Without the Tailwind option the generator reuses the existing stylesheet. Use `--profile` only for a private output under `build/`.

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
python tests/profile.py
```

The same checks run on Linux, macOS and Windows for every push. Set `CHROMIUM_PATH` to a local Chromium or Edge executable if necessary. The profile test builds in a temporary folder. The lighting engine has a separate host test for fades, cue priority, timer state, quiet hours, zero brightness and clock wraparound.

```sh
c++ -std=c++14 tests/flowers.cpp -o flowers-test
./flowers-test
```

On Windows, use the `c++` from MinGW-w64 or LLVM. Git ignores the executable. For a board build, install the [Arduino dependencies](getting-started.md#1-prepare-arduino-ide) and compile in Arduino IDE or with Arduino CLI.

```sh
arduino-cli compile --fqbn esp8266:esp8266:nodemcuv2:baud=115200,eesz=4M2M,wipe=none NurseryCompanionWeb
```

## Contributing

Describe the device and browser, what you expected, and how to reproduce the issue. Use invented sample records. Omit serial output showing hotspot credentials, network names, real profiles, exported books and backups. For interface changes include a phone-sized preview and check reduced motion. For enclosure changes run the [geometry checks](../hardware/README.md#regenerate) and distinguish rendered previews from physical test prints.

[API reference](api.md) · [MIT license](../LICENSE) · [Third-party notices](../THIRD_PARTY_NOTICES.md)
