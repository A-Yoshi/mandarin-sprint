/**
 * Words dropped from the frequency list: subtitle artifacts, names,
 * vulgar or very informal items, and fillers that are not worth a card.
 * Grown by reviewing the generated docs/WORD_LIST.md.
 */
export const EXCLUDE = new Set<string>([
  // Hesitation sounds and fillers from subtitles
  '嗯',
  '呃',
  '哦',
  '噢',
  '喔',
  '嘿',
  '哈',
  '哈哈',
  '嘛',
  '咦',
  '哎',
  '哎呀',
  '唉',
  '嗨',
  '呀',
  '哇',
  '耶',
  '啦',
  '呵呵',
  '嘘',
  '喂喂',
  '咳',
  '哼',
  '嗷',
  '嘻嘻',
  '呜',
  '嗯哼',
  '哟',
  // Vulgar / insults common in film subtitles
  '他妈的',
  '妈的',
  '混蛋',
  '该死',
  '见鬼',
  '狗屎',
  '婊子',
  '去死',
  '杂种',
  '王八蛋',
  '靠',
  '屁',
  // Subtitle names / titles
  '先生们',
  '女士们',
  '长官',
  '殿下',
  '陛下',
  '阁下',
  '上帝',
  '耶稣',
]);

/** Parts of speech (PKU tags) that are names or noise. */
export const EXCLUDE_POS = new Set(['nr', 'nrf', 'nrg', 'ns', 'nt', 'nz', 'e', 'o', 'x', 'w']);
