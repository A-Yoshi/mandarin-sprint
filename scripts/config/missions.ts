/**
 * Mission vocabulary. Each mission unlocks on `unlockDay`; its words are
 * pulled forward in the teaching order so they are all learned by then.
 * Dialogues are written in phase 8. Words missing from CC-CEDICT are reported
 * and skipped by the build.
 */
export interface MissionConfig {
  id: string;
  title: string;
  unlockDay: number;
  words: string[];
}

export const MISSIONS: MissionConfig[] = [
  {
    id: 'm01-introductions',
    title: 'Introduce yourself',
    unlockDay: 8,
    words: [
      '你好',
      '我',
      '你',
      '叫',
      '什么',
      '名字',
      '是',
      '学生',
      '认识',
      '高兴',
      '哪',
      '国',
      '人',
    ],
  },
  {
    id: 'm02-classes',
    title: 'Talk about your classes',
    unlockDay: 10,
    words: ['学习', '大学', '课', '专业', '喜欢', '老师', '中文', '难', '有意思', '今天', '明天'],
  },
  {
    id: 'm03-ordering-food',
    title: 'Order food',
    unlockDay: 12,
    words: ['要', '吃', '喝', '菜', '米饭', '水', '茶', '多少', '钱', '块', '请', '谢谢', '碗'],
  },
  {
    id: 'm04-bubble-tea',
    title: 'Buy bubble tea',
    unlockDay: 14,
    words: ['奶茶', '咖啡', '杯', '大', '小', '冰', '热', '糖', '少', '不要'],
  },
  {
    id: 'm05-directions',
    title: 'Ask for directions',
    unlockDay: 16,
    words: [
      '在',
      '哪儿',
      '怎么',
      '走',
      '左',
      '右',
      '前面',
      '后面',
      '远',
      '近',
      '地铁',
      '站',
      '附近',
    ],
  },
  {
    id: 'm06-shopping',
    title: 'Go shopping',
    unlockDay: 18,
    words: ['买', '卖', '贵', '便宜', '这个', '那个', '衣服', '件', '可以', '试', '太'],
  },
  {
    id: 'm07-plans',
    title: 'Make plans with a friend',
    unlockDay: 20,
    words: ['时候', '几点', '周末', '一起', '看', '电影', '有空', '见', '晚上', '时间'],
  },
  {
    id: 'm08-travel',
    title: 'Take a taxi or train',
    unlockDay: 22,
    words: ['去', '坐', '出租车', '火车', '票', '机场', '到', '长', '分钟', '小时'],
  },
  {
    id: 'm09-doctor',
    title: 'At the doctor',
    unlockDay: 24,
    words: ['医生', '医院', '病', '舒服', '头', '疼', '发烧', '药', '感冒', '休息'],
  },
  {
    id: 'm10-classmate',
    title: 'Chat with a classmate',
    unlockDay: 26,
    words: ['朋友', '家', '住', '宿舍', '考试', '作业', '忙', '累', '觉得', '怎么样'],
  },
  {
    id: 'm11-keep-in-touch',
    title: 'Swap contacts',
    unlockDay: 28,
    words: ['手机', '号码', '微信', '加', '发', '打电话', '等', '一下', '回'],
  },
  {
    // Phase 12: fillers and quick reactions. Every word is already taught by
    // day 30, so nothing is pulled forward and the teaching order is unchanged.
    id: 'm12-sound-natural',
    title: 'Sound natural',
    unlockDay: 30,
    words: ['那个', '就是', '然后', '真的', '假', '还', '行', '对', '不好意思', '慢', '没关系'],
  },
];
