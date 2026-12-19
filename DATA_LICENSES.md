# Data licenses

The MIT license in `LICENSE` covers this project's **code** only.

The generated language data in `public/data/` is built from third-party
datasets and stays under the licenses of those sources. Full attribution is
in `public/data/ATTRIBUTION.md` (the in-app "Credits & licenses" page arrives
with the stats/settings work).

| Source                                        | Used for                                         | License                                                      | Status                                        |
| --------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------ | --------------------------------------------- |
| CC-CEDICT                                     | Definitions, pinyin                              | CC BY-SA 4.0                                                 | To verify at the source (host blocked so far) |
| Make Me a Hanzi `dictionary.txt`              | Character components, radicals, hints            | LGPL-3.0-or-later (+ Unicode notice for Unihan-derived data) | Verified                                      |
| Make Me a Hanzi `graphics.txt`                | Stroke graphics                                  | Arphic Public License                                        | Verified                                      |
| hanzi-writer-data                             | Stroke animation and quizzes                     | Arphic Public License                                        | Verified                                      |
| complete-hsk-vocabulary (HSK 3.0 levels only) | Level tags                                       | MIT                                                          | Verified (only levels are used)               |
| Tatoeba                                       | Example sentences                                | CC BY 2.0 FR (some CC0)                                      | To verify at the source (host blocked so far) |
| SUBTLEX-CH (Cai & Brysbaert, 2010)            | Frequency ranks only; raw file not redistributed | Research use, citation required                              | To verify at the source (host blocked so far) |

**Share-alike:** files in `public/data/` derived from CC-CEDICT are
distributed under CC BY-SA 4.0.

Exact files and the attribution text are listed in `docs/DATA_SOURCES.md`.

**Fonts** (self-hosted through Fontsource, SIL Open Font License 1.1): Inter,
Newsreader and Noto Serif SC.
