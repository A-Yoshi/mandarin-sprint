/**
 * Tatoeba sentence fixes, from reading every sentence the build uses
 * against its English. Tatoeba is written by volunteers, so a few sentences
 * are ungrammatical, mistranslated, slang or idioms whose English would teach
 * the wrong thing. Listed in docs/DATA_REPORT.md.
 */

/** Sentences never used. */
export const EXCLUDE_SENTENCES = new Set<number>([
  10966854, // 你认识钱先生吗？ 钱 is a surname here, not money
  10966853, // 你认识高先生吗？ 高 is a surname here, not tall
  1372503, // 我本不应该做的。 本 means "should have", not the measure word
  818935, // 他本该来的。 本 means "should have", not the measure word
  334400, // 你有时间再做吧。 split as 有时 + 间, not 有 + 时间
  794188, // 很高兴再见到您。 再 + 见到, not 再见
  794189, // 很高兴再见到你。 再 + 见到, not 再见
  7781912, // 他们想到哪儿去？ 想 + 到哪儿去, not 想到
  400396, // 怎么不知道呢？ English does not match
  1636171, // 不干我的事！ English does not match
  3865800, // 我走了啊。 unnatural English
  5842644, // 我会给点你好东西。 word order
  9453449, // 这太小了。 English does not match
  3011079, // 我们不做这样。 ungrammatical
  2889783, // 你都像你的爸爸。 unnatural
  8593079, // 他是医生来的。 unnatural
  2887917, // 她自己来那儿。 English does not match
  5611624, // 我觉得这没什么好。 English does not match
  5122672, // 我知道，您也很忙。 typo in English
  1512392, // 我今天去买衣服了。 English does not match
  764499, // 水是冰的。 English does not match
  4297298, // 不关我的事。 English does not match
  812409, // 男不坏，女不爱。 idiom
  3703482, // 你是哪国家？ ungrammatical
  1750497, // 你二了。 slang
  1529537, // 做多少算多少。 idiom
  2162716, // 这还算什么！ idiom
  3699935, // 我跟她近一样高。 unnatural
  3699936, // 我和她近一样高。 unnatural
  1502329, // 你觉得那样子行吗？ English does not match
  2777886, // 他为她做了一切。 English does not match
  939538, // 有时候不知道的。 English does not match
  749407, // 问题是怎么出现的？ English does not match
  463893, // 我看了他一段时间。 English does not match
  8930165, // 我奶奶也告诉了我这样。 unnatural
  2561521, // 他提了个问题。 English does not match
  10219956, // 虽然我没在火车上睡觉。 fragment
  1402768, // 医生向病人用药。 unnatural
  13138954, // 他太太。 fragment
  3378009, // 我给你买了个礼物。 English does not match
  332560, // 不要拉我的腿！ English idiom
  13744196, // 这是今天的新闻 English does not match
  336908, // 你的行为离要求的太远了。 idiom
  419924, // 你到底答应吗？ English does not match
  3217147, // 南男北女。 idiom
  4563001, // 请问;地铁在哪儿? punctuation
  8500212, // 请用座。 wrong word
  2518631, // 现在是我一直往最坏的方面想。 ungrammatical
  12818194, // 能加你微信吗？ English does not match
  8934269, // 我想你表现我怎么做那个。 ungrammatical
  791582, // 我有一只蛋。 unnatural
  1172746, // 他像自己的母亲。 English does not match
  851549, // 她派他去工作了。 English does not match
  6850339, // 你闻吗? unnatural
  3783437, // 他为了她的钱取了她。 wrong character (取 for 娶)
  860939, // 我想由美生病了。 由 is part of a name
  9953376, // 短回答是是。 unnatural
  348263, // 我累极了。 unnatural English
  842230, // 他把出发推时到明天了。 unnatural
  13142070, // 事实上。 fragment
  13138823, // 能理解你自己。 unnatural
  6158477, // 我要一瓶小水。 ungrammatical
  8885817, // 我们都是兄弟们。 unnatural
  8930200, // 我可能知道你离开的日期吗？ unnatural
  5136713, // 我睡了个好家之后， 我精神做好。 ungrammatical
  792799, // 因为是那儿。 English does not match
  481156, // 问题是 我没什么要跟他说的。 stray space
]);

/**
 * A word's reading inside one sentence, where context changes it
 * (我得走 děi, 着急 zháo). Tatoeba id → word → marked pinyin.
 * 只 as a measure word (一只猫 zhī) is handled by rule in the build.
 */
export const SENTENCE_READINGS: Record<number, Record<string, string>> = {
  5581729: { 得: 'děi' }, // 我得卖我的房子。
  1517735: { 得: 'děi' }, // 我得找点有意思的事做。
  3698035: { 着: 'zháo' }, // 你着什么急？
  1366219: { 倒: 'dǎo' }, // 树倒在了地上。
  2138521: { 倒: 'dǎo' }, // 他倒在地上。
  9961242: { 种: 'zhòng' }, // 我不种他们的树。
  4267220: { 数: 'shǔ' }, // 我数到两百。
  11235954: { 当: 'dàng' }, // 你当你是谁啊？
  2021496: { 转: 'zhuàn' }, // 他转了转他的眼睛
  333818: { 为: 'wéi' }, // 我们选她为我们队的队长。
  8897383: { 打: 'dá' }, // 蛋是按打卖的。
  2304957: { 喂: 'wèi' }, // 我正在喂孩子。 (to feed)
  4270099: { 喂: 'wèi' }, // 他忘记喂狗了。
  8463628: { 喂: 'wèi' }, // 你喂过马了吗？
};
