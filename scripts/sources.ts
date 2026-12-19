/** Every external dataset the pipeline uses. See docs/DATA_SOURCES.md. */
export interface Source {
  id: string;
  /** Saved as data-raw/<file>. */
  file: string;
  url: string;
  license: string;
  /** GitHub repo to pin to a commit at fetch time ("owner/repo@branch"). */
  pinGithub?: string;
}

const TATOEBA = 'https://downloads.tatoeba.org/exports/per_language';
const SUBTLEX = 'https://www.ugent.be/pp/experimentele-psychologie/en/research/documents/subtlexch';

export const SOURCES: Source[] = [
  {
    id: 'cedict',
    file: 'cedict.txt.gz',
    url: 'https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz',
    license: 'CC BY-SA 4.0',
  },
  {
    id: 'subtlex-words',
    file: 'subtlex-ch-wf-pos.zip',
    url: `${SUBTLEX}/subtlexch131210.zip`,
    license: 'No license stated; cite Cai & Brysbaert (2010). Ranks only, not redistributed.',
  },
  {
    id: 'subtlex-chars',
    file: 'subtlex-ch-chr.zip',
    url: `${SUBTLEX}/subtlexchchr.zip`,
    license: 'No license stated; cite Cai & Brysbaert (2010). Ranks only, not redistributed.',
  },
  {
    id: 'hsk',
    file: 'hsk-complete.min.json',
    url: 'https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/{ref}/complete.min.json',
    license: 'MIT',
    pinGithub: 'drkameleon/complete-hsk-vocabulary@main',
  },
  {
    id: 'makemeahanzi',
    file: 'makemeahanzi-dictionary.txt',
    url: 'https://raw.githubusercontent.com/skishore/makemeahanzi/{ref}/dictionary.txt',
    license: 'LGPL-3.0-or-later (+ Unicode notice)',
    pinGithub: 'skishore/makemeahanzi@master',
  },
  {
    id: 'tatoeba-cmn',
    file: 'tatoeba-cmn-sentences-detailed.tsv.bz2',
    url: `${TATOEBA}/cmn/cmn_sentences_detailed.tsv.bz2`,
    license: 'CC BY 2.0 FR (some CC0 1.0)',
  },
  {
    id: 'tatoeba-cmn-eng-links',
    file: 'tatoeba-cmn-eng-links.tsv.bz2',
    url: `${TATOEBA}/cmn/cmn-eng_links.tsv.bz2`,
    license: 'CC BY 2.0 FR',
  },
  {
    id: 'tatoeba-eng',
    file: 'tatoeba-eng-sentences-detailed.tsv.bz2',
    url: `${TATOEBA}/eng/eng_sentences_detailed.tsv.bz2`,
    license: 'CC BY 2.0 FR (some CC0 1.0)',
  },
];
