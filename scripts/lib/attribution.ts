/** ATTRIBUTION.md for public/data and the in-app credits page. */
import type { ManifestEntry } from '../fetch';

export function buildAttribution(manifest: ManifestEntry[]): string {
  const src = (id: string) => manifest.find((m) => m.id === id);
  const pin = (id: string) => {
    const m = src(id);
    if (!m) return '';
    return m.commit
      ? ` (commit \`${m.commit.slice(0, 7)}\`)`
      : ` (downloaded ${m.fetchedAt.slice(0, 10)})`;
  };
  return `# Data attribution

The language data in this folder is built from the sources below. The app's
code is MIT-licensed; this data keeps the licenses of its sources.

## Dictionary: CC-CEDICT${pin('cedict')}

Pinyin, definitions and measure words come from **CC-CEDICT**
(https://www.mdbg.net/chinese/dictionary?page=cc-cedict), published by MDBG and
licensed under **CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/).
The word data derived from it (words.json, the glosses in characters.json
and sentences.json, and the syllable list and per-tone sample characters in
pinyin.json) is shared under the same license, CC BY-SA 4.0.

## Word frequencies: SUBTLEX-CH${pin('subtlex-words')}

Word and character frequency ranks are computed from **SUBTLEX-CH**. The raw
frequency files are not redistributed.

> Cai, Q., & Brysbaert, M. (2010). SUBTLEX-CH: Chinese Word and Character
> Frequencies Based on Film Subtitles. *PLoS ONE, 5*(6), e10729.
> https://doi.org/10.1371/journal.pone.0010729

## HSK 3.0 levels: complete-hsk-vocabulary${pin('hsk')}

HSK levels come from **complete-hsk-vocabulary** by Yanis Zafirópulos
(https://github.com/drkameleon/complete-hsk-vocabulary), MIT License.

## Characters: Make Me a Hanzi${pin('makemeahanzi')}

Character components, radicals and etymology hints come from **Make Me a Hanzi**
by Shaunak Kishore (https://github.com/skishore/makemeahanzi), \`dictionary.txt\`,
licensed under the **GNU LGPL** version 3 or later. It contains data derived from
the Unicode Unihan database (© Unicode, Inc., used under the Unicode license) and
from CJKlib.

## Stroke order: Hanzi Writer Data

Stroke data comes from **hanzi-writer-data** by David Chanin
(https://github.com/chanind/hanzi-writer-data), derived from Make Me a Hanzi's
\`graphics.txt\` and the Arphic PL KaitiM GB and UKai fonts, and licensed under the
**Arphic Public License** (© 1999 Arphic Technology Co., Ltd.).

## Example sentences: Tatoeba${pin('tatoeba-cmn')}

Example sentences and their English translations come from **Tatoeba**
(https://tatoeba.org), licensed under **CC BY 2.0 FR**
(https://creativecommons.org/licenses/by/2.0/fr/). Each sentence in
sentences.json records its Tatoeba sentence ID and author, and the ID and
author of its English translation. A sentence's page is
https://tatoeba.org/en/sentences/show/<id>. Tatoeba audio is not used.
`;
}
