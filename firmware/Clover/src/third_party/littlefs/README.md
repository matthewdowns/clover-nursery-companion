# littlefs

The file system for family records and room history. A power cut never damages what was already saved.

- Source: https://github.com/littlefs-project/littlefs.
- Commit: `6cb4e86540eca0d9ba62500a298385c9d863c8be` (littlefs 2.11).
- Licence: BSD 3-Clause, in [LICENSE.md](LICENSE.md). Also listed in the repository's THIRD_PARTY_NOTICES.md.

The source files are copied unchanged. Update them only by copying a newer release in whole.

`build_opt.h`, beside the sketch, turns off littlefs's own messages: it would call a new, blank board corrupted. That file holds compiler options, whatever its name says, and can't have comments.
