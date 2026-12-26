<div align="center">

# Clover Nursery Companion

A nursery journal that lives on a NodeMCU. Open it on your phone, share the day's care, and turn firsts into a book you can bind.

**[Get started](docs/getting-started.md) · [Wire the board](docs/wiring.md) · [Print the case](docs/enclosure.md) · [All guides](docs/README.md)**

<img src="docs/demo.png" width="25%" alt="Today with room readings and quick logging">
<img src="docs/bloom-public.png" width="25%" alt="A flower opening for a new memory">
<img src="docs/book-cover.png" width="39%" alt="Illustrated keepsake cover with Clover under the moon">

</div>

Clover serves its own mobile dashboard over Wi-Fi. Two caregivers can use the same journal without an account, an app install, or an internet connection. One board keeps one child's records.

- **Today** shows the last feed and change, a shared nursing timer, and optional room readings.
- **Journal** keeps feeds, diapers, and notes in a rolling log. Review a day or export it as CSV.
- **Book** brings Firsts and dated medals together in a printable keepsake. A little rabbit tends the garden as the day unfolds.

> **Clover v2 is in development.** It's a new device, smaller than a paperback, with two flowers that light up and an app that shows the day as a flower. It starts with a $13 board, and it works for twins. Nobody has built one yet. It needs no family build: names and colors are [set in the app](docs/v2/README.md#where-do-i-set-it). [Read about v2](docs/v2/README.md).

## Start with just the board

1. Connect a **NodeMCU 1.0 (ESP8266)** with a data-capable micro-USB cable. The sensor, lights, and enclosure are optional.
2. [Install the board support and libraries](docs/getting-started.md), then upload the [included sketch](NurseryCompanionWeb/NurseryCompanionWeb.ino) from Arduino IDE.
3. Send `?` in Serial Monitor at **115200 baud**. Join the printed hotspot and visit [192.168.4.1](http://192.168.4.1/).

> **Keep Clover on a trusted network.** Anyone who can reach the dashboard can read and change records. Use Clover for journaling and room readings only. It cannot monitor a child’s health or safety.

## Make it yours

| I want to… | Guide |
| --- | --- |
| Change the name, letters, colors, or lid art | [Make a family build](docs/personalization.md) |
| Add temperature, humidity, and gentle lights | [Wiring guide](docs/wiring.md) · [Printable schematic](docs/images/wiring.pdf) |
| Print a plain case or design a custom lid | [Fit, printing, and assembly](docs/enclosure.md) · [3MF](hardware/Clover.3mf) |
| Use the journal or bind the storybook | [Daily use](docs/dashboard.md) · [Printing the book](docs/dashboard.md#print-the-keepsake-book) |
| Move or preserve records | [Storage, backups, and reset](docs/data.md) |

[![Clover assembled and the open tray with insert positions](docs/images/enclosure.jpg)](docs/enclosure.md)

*Rendered from the included models. The tray on the right shows the inside of the same case.*

## Development

See the [developer guide](docs/development.md) for the project layout, dashboard rebuild, and tests. Integrations can use the [local HTTP API](docs/api.md). Please use synthetic data in issues, screenshots, and pull requests.

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
