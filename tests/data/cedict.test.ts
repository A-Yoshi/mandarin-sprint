import {
  cleanGlosses,
  isProperNoun,
  parseCedict,
  parseCedictLine,
  pickEntry,
  stripInlineRefs,
} from '../../scripts/lib/cedict';

const SAMPLE = `# CC-CEDICT
# comment
個 个 [ge4] /(classifier used before a noun that has no specific classifier)/(bound form) individual/
問題 问题 [wen4 ti2] /question; problem; issue; topic/CL:個|个[ge4]/
好 好 [hao3] /good/appropriate; proper/all right!/
好 好 [hao4] /to be fond of; to have a tendency to; to be prone to/
王 王 [Wang2] /surname Wang/
王 王 [wang2] /king or monarch/best or strongest of its type/
妳 你 [ni3] /variant of 你[ni3]/
你 你 [ni3] /you (informal, as opposed to polite 您[nin2])/
`;

describe('parseCedictLine', () => {
  it('parses a line', () => {
    expect(parseCedictLine('問題 问题 [wen4 ti2] /question; problem/CL:個|个[ge4]/')).toEqual({
      traditional: '問題',
      simplified: '问题',
      pinyin: 'wen4 ti2',
      defs: ['question; problem', 'CL:個|个[ge4]'],
    });
  });

  it('skips comments and malformed lines', () => {
    expect(parseCedictLine('# CC-CEDICT')).toBeNull();
    expect(parseCedictLine('not a line')).toBeNull();
    expect(parseCedictLine('')).toBeNull();
  });
});

describe('parseCedict', () => {
  it('groups entries by simplified headword', () => {
    const map = parseCedict(SAMPLE);
    expect(map.get('好')).toHaveLength(2);
    expect(map.get('你')).toHaveLength(2);
    expect(map.has('個')).toBe(false);
  });
});

describe('cleanGlosses', () => {
  it('extracts measure words and keeps glosses short', () => {
    expect(cleanGlosses(['question; problem; issue; topic', 'CL:個|个[ge4]'])).toEqual({
      glosses: ['question; problem'],
      measureWords: ['个'],
    });
  });

  it('handles several measure words', () => {
    expect(cleanGlosses(['teacher', 'CL:個|个[ge4],位[wei4]']).measureWords).toEqual(['个', '位']);
  });

  it('drops variant, surname and see-also noise', () => {
    expect(
      cleanGlosses(['variant of 你[ni3]', 'surname Wang', 'see 什麼|什么[shen2 me5]']).glosses,
    ).toEqual([]);
  });

  it('removes inline pinyin references and the (bound form) prefix', () => {
    expect(cleanGlosses(['(bound form) individual']).glosses).toEqual(['individual']);
    expect(stripInlineRefs('as opposed to polite 您[nin2]')).toBe('as opposed to polite 您');
    expect(stripInlineRefs('used in 自個兒|自个儿[zi4 ge3 r5]')).toBe('used in 自个儿');
  });

  it('drops long usage notes in parentheses but keeps short labels', () => {
    expect(
      cleanGlosses(['(third-person singular) (since the early 20th century, usu. male) he; him'])
        .glosses,
    ).toEqual(['(third-person singular) he; him']);
    expect(
      cleanGlosses(['(used before a verb to indicate an action in progress)']).glosses,
    ).toEqual(['(used before a verb to indicate an action in progress)']);
  });

  it('caps at three glosses and removes duplicates', () => {
    expect(cleanGlosses(['a', 'A', 'b', 'c', 'd']).glosses).toEqual(['a', 'b', 'c']);
  });
});

describe('pickEntry', () => {
  const map = parseCedict(SAMPLE);

  it('skips proper nouns and variant-only entries', () => {
    expect(isProperNoun(map.get('王')![0]!)).toBe(true);
    expect(pickEntry(map.get('王')!)?.pinyin).toBe('wang2');
    expect(pickEntry(map.get('你')!)?.defs[0]).toMatch(/^you/);
  });

  it('allows proper-noun entries only when asked and nothing else exists', () => {
    const zh = parseCedict('中國 中国 [Zhong1 guo2] /China/\n');
    expect(pickEntry(zh.get('中国')!)).toBeNull();
    expect(pickEntry(zh.get('中国')!, { allowProperNouns: true })?.defs).toEqual(['China']);
  });

  it('prefers the neutral-tone reading for particles', () => {
    const ma = parseCedict(
      '嗎 吗 [ma2] /(coll.) what?/\n嗎 吗 [ma5] /(question particle for "yes-no" questions)/\n',
    );
    const hskReadings = ['ma2', 'ma3', 'ma5'];
    expect(pickEntry(ma.get('吗')!, { hskReadings, particle: true })?.pinyin).toBe('ma5');
    expect(pickEntry(ma.get('吗')!, { hskReadings: ['ma'] })?.pinyin).toBe('ma5');
  });

  it('prefers the reading given by HSK', () => {
    expect(pickEntry(map.get('好')!, { hskReadings: ['hao4'] })?.pinyin).toBe('hao4');
    expect(pickEntry(map.get('好')!)?.pinyin).toBe('hao3');
  });

  it('an explicit everyday reading wins over HSK and sense counts', () => {
    const xing = parseCedict(
      '行 行 [hang2] /row/line/trade/profession/firm/\n行 行 [xing2] /to walk/OK/\n',
    );
    expect(pickEntry(xing.get('行')!)?.pinyin).toBe('hang2');
    expect(
      pickEntry(xing.get('行')!, { reading: 'xing2', hskReadings: ['hang2', 'xing2'] })?.pinyin,
    ).toBe('xing2');
  });

  it('skips a variant spelling of the same word even when it has more senses', () => {
    const nian = parseCedict(
      '年 年 [nian2] /year/CL:個|个[ge4]/\n秊 年 [nian2] /grain/harvest (old)/variant of 年[nian2]/\n',
    );
    expect(pickEntry(nian.get('年')!)?.traditional).toBe('年');
  });

  it('keeps an entry that is a variant of a different character', () => {
    const he = parseCedict('喝 喝 [he1] /to drink/variant of 嗬[he1]/\n喝 喝 [he4] /to shout/\n');
    expect(pickEntry(he.get('喝')!)?.pinyin).toBe('he1');
  });

  it('skips sound words when an explicit reading matches several entries', () => {
    const dang = parseCedict(
      '噹 当 [dang1] /(onom.) dong/ding dong (bell)/\n當 当 [dang1] /to be/to act as/when/\n',
    );
    expect(pickEntry(dang.get('当')!, { reading: 'dang1' })?.traditional).toBe('當');
  });
});

describe('inline measure words', () => {
  it('moves "(CL:...)" out of the gloss and into measure words', () => {
    const r = cleanGlosses(['person; people (CL:個|个[ge4],位[wei4],名[ming2])']);
    expect(r.glosses).toEqual(['person; people']);
    expect(r.measureWords).toEqual(['个', '位', '名']);
  });
});
