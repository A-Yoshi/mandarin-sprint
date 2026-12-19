# Data sources

Checked at the source and approved on 2026-12-16. SUBTLEX-CH is used for ranks only, as recommended.
`npm run data:fetch` will download only the files below into `data-raw/`
(not committed) and record SHA-256 checksums so the build is reproducible.

| #   | Source                                                 | Exact file(s)                                                                                                                                                                                                                   | License (verified)                                                                           | What we ship                                                                                 |
| --- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 1   | **CC-CEDICT** (MDBG)                                   | `https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz` (rolling release; the file header has the date, which we record)                                                                                   | **CC BY-SA 4.0**. Attribution required; derived data must be shared under the same license   | Cleaned pinyin + short glosses for the chosen words, under CC BY-SA 4.0                      |
| 2   | **SUBTLEX-CH** (Cai & Brysbaert, Ghent University)     | `https://www.ugent.be/pp/experimentele-psychologie/en/research/documents/subtlexch/subtlexch131210.zip` (words with part of speech; its pinyin and English columns are not used), `…/subtlexchchr.zip` (characters)             | **No license stated.** The page asks users to cite the paper; it only addresses research use | Only frequency **ranks** used to order words. Raw file not redistributed. Paper cited        |
| 3   | **HSK 3.0 list**: `drkameleon/complete-hsk-vocabulary` | `https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/main/complete.min.json` (pinned to a commit hash at fetch time)                                                                                           | **MIT**                                                                                      | Only the `new-1`…`new-7` level tags. Its bundled CC-CEDICT definitions are not used          |
| 4   | **Make Me a Hanzi**                                    | `https://raw.githubusercontent.com/skishore/makemeahanzi/master/dictionary.txt` (pinned to a commit)                                                                                                                            | **LGPL-3.0-or-later**, plus the Unicode notice for Unihan-derived data                       | Components, radical, decomposition and etymology hints for our ~1,500 characters             |
| 5   | **hanzi-writer-data**                                  | npm package `hanzi-writer-data` (exact version pinned in package-lock)                                                                                                                                                          | **Arphic Public License** (from Make Me a Hanzi's `graphics.txt`)                            | Per-character stroke JSON, loaded on demand                                                  |
| 6   | **Tatoeba**                                            | `https://downloads.tatoeba.org/exports/per_language/cmn/cmn_sentences_detailed.tsv.bz2`, `…/per_language/cmn/cmn-eng_links.tsv.bz2`, `…/per_language/eng/eng_sentences_detailed.tsv.bz2` (weekly exports; the date is recorded) | **CC BY 2.0 FR** (part also CC0 1.0). Audio licenses vary per file: **not used**             | Selected Mandarin sentences + English translations, each with Tatoeba sentence ID and author |

## Attribution text to ship (in `public/data/ATTRIBUTION.md` and the Credits page)

- Dictionary data from **CC-CEDICT** (https://www.mdbg.net/chinese/dictionary?page=cc-cedict),
  licensed CC BY-SA 4.0. Our derived dictionary data is also CC BY-SA 4.0.
- Word frequencies from **SUBTLEX-CH**: Cai, Q., & Brysbaert, M. (2010). SUBTLEX-CH:
  Chinese Word and Character Frequencies Based on Film Subtitles. _PLoS ONE, 5_(6), e10729.
- HSK 3.0 levels from **complete-hsk-vocabulary** by Yanis Zafirópulos (MIT).
- Character data from **Make Me a Hanzi** by Shaunak Kishore (LGPL-3.0-or-later; contains
  data derived from Unicode Unihan, © Unicode, Inc., and CJKlib).
- Stroke data from **Hanzi Writer Data** by David Chanin, derived from Make Me a Hanzi and
  Arphic fonts, under the Arphic Public License.
- Example sentences from **Tatoeba** (https://tatoeba.org), CC BY 2.0 FR. Each sentence links
  to its Tatoeba page and credits its author.

## Decisions

1. **SUBTLEX-CH** is used only to rank words, the raw file is not shipped, and the paper is
   cited (approved 2026-12-16).
2. **Share-alike:** because glosses come from CC-CEDICT, `public/data/words.json` is CC BY-SA 4.0.

The exact URLs, commit pins and SHA-256 checksums of each build are in `public/data/meta.json`.
