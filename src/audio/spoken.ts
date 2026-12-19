/**
 * Single characters with more than one reading, mapped to a character that
 * sounds the same and has only one. A speech voice reading a lone 只 or 长
 * may pick its other reading (zhī, zhǎng); 纸 and 常 can only be zhǐ and
 * cháng, so the learner hears the reading shown on screen. Only a whole
 * utterance is swapped: in a sentence the voice has context.
 */
export const SPOKEN_AS: Readonly<Record<string, string>> = {
  还: '孩', // hái
  干: '赣', // gàn
  得: '的', // de
  地: '的', // de
  行: '形', // xíng
  只: '纸', // zhǐ
  几: '挤', // jǐ
  难: '男', // nán
  为: '位', // wèi
  间: '尖', // jiān
  教: '交', // jiāo
  重: '众', // zhòng
  子: '紫', // zǐ
  长: '常', // cháng
  喂: '围', // wéi
  场: '敞', // chǎng
  差: '岔', // chà
  累: '类', // lèi
  查: '茶', // chá
  种: '肿', // zhǒng
  倒: '到', // dào
  片: '骗', // piàn
  假: '甲', // jiǎ
  数: '树', // shù
  背: '被', // bèi
  节: '杰', // jié
  强: '墙', // qiáng
};

/** The text to hand the voice for what's shown. */
export const spokenText = (text: string): string => SPOKEN_AS[text.trim()] ?? text;
