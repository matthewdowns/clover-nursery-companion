[Clover](../README.md) / [Guides](README.md) / Personalization

# Make a family build

One board serves **one child**. Everyone who connects sees the same name, letters and author labels. Changing the profile relabels existing records. It does not make a separate journal.

## Create a private copy

Install Python 3.10 or newer. From the repository root, copy [profile.example.json](../profile.example.json) to `profile.local.json`. Edit only the copy with a UTF-8 text editor. Keep all eight fields and supply a non-empty string for each.

| Field | Where it appears | Maximum characters |
| --- | --- | ---: |
| `child` | Today, celebrations, Firsts and the printed cover | 24 |
| `author1`, `author2` | Memory bylines and the two-author medal | 20 each |
| `sender` | Letter notifications and mailbox | 24 |
| `signature` | Sign-off on letters | 60 |
| `envelope` | Address on the sealed envelope | 22 |
| `dedication` | Main message on the parchment | 300 |
| `closing` | Final line on the parchment | 60 |

Use letters, digits, spaces, periods, apostrophes and hyphens for names. Keep the two authors in the same order when updating. Memories store numeric author IDs.

## Generate and upload

```sh
python NurseryCompanionWeb/generate_dashboard_gzip.py --profile profile.local.json
```

Use `py` on Windows or `python3` on macOS or Linux if needed. This command reuses the bundled stylesheet. You only need Tailwind when [changing the dashboard itself](development.md).

Open **build/NurseryCompanionWeb/NurseryCompanionWeb.ino** in Arduino IDE. [Upload with the same board settings](getting-started.md#2-upload-the-sketch). Repeat this process after a profile change. If you upload the original sketch, the sample name returns.

Set the birthday separately in **Settings → Style**, under the child's story. Use **Read the dedication** to preview the envelope again. The first-visit flag lives in each browser.

## Keep family details private

Git ignores `profile.local.json` and `build/`. The generated headers and compiled firmware contain the profile. Do not share them or add them to a public fork. Leave the example and committed headers generic. Keep an independent private copy of the profile, birthday, and letters. See [what the device backup includes](data.md).
