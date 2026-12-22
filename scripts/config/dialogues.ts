/**
 * Mission dialogues and reading passages, written for this course (phase 8).
 *
 * Rules the build enforces:
 * - Every word must be in the word list and taught by the unlock day.
 * - A line that exactly matches a real Tatoeba sentence is credited to its
 *   author; every other line is "generated": shown as unreviewed in the app
 *   and listed in docs/REVIEW_GENERATED.md with pinyin and English.
 * - ＿ marks a slot the learner fills in (their own name).
 *
 * In a dialogue the learner plays B. English is written for the context.
 */

export interface LineConfig {
  who: 'A' | 'B';
  zh: string;
  en: string;
}

export interface DialogueConfig {
  missionId: string;
  /** Who A is, for the UI ("a waiter"). The learner is B. */
  partner: string;
  lines: LineConfig[];
}

const A = (zh: string, en: string): LineConfig => ({ who: 'A', zh, en });
const B = (zh: string, en: string): LineConfig => ({ who: 'B', zh, en });

export const DIALOGUES: DialogueConfig[] = [
  {
    missionId: 'm01-introductions',
    partner: 'someone you’ve just met',
    lines: [
      A('你好！', 'Hello!'),
      B('你好！', 'Hello!'),
      A('你叫什么名字？', 'What’s your name?'),
      B('我叫＿。', 'My name is ___.'),
      A('很高兴认识你！', 'Nice to meet you!'),
      B('我也很高兴认识你。', 'Nice to meet you too.'),
      A('你是学生吗？', 'Are you a student?'),
      B('是，我是学生。你呢？', 'Yes, I’m a student. And you?'),
      A('我不是学生，我工作了。', 'I’m not a student. I work now.'),
    ],
  },
  {
    missionId: 'm02-classes',
    partner: 'a new friend',
    lines: [
      A('你学习什么专业？', 'What’s your major?'),
      B('我学习中文。', 'I study Chinese.'),
      A('中文难吗？', 'Is Chinese hard?'),
      B('有点难，但是很有意思。', 'A bit hard, but very interesting.'),
      A('你今天有课吗？', 'Do you have class today?'),
      B('今天没有，明天有。', 'Not today. Tomorrow I do.'),
      A('你喜欢你的老师吗？', 'Do you like your teachers?'),
      B('喜欢，我的老师都很好。', 'Yes, my teachers are all great.'),
    ],
  },
  {
    missionId: 'm03-ordering-food',
    partner: 'a waiter',
    lines: [
      A('你好！几个人？', 'Hi! How many of you?'),
      B('两个人。', 'Two.'),
      A('请坐。你们要吃什么？', 'Please sit down. What would you like to eat?'),
      B('米饭多少钱一碗？', 'How much is a bowl of rice?'),
      A('两块一碗。', 'Two kuai a bowl.'),
      B('好，我们要两碗米饭和一个菜。', 'OK, we’d like two bowls of rice and one dish.'),
      A('喝什么？', 'Anything to drink?'),
      B('有茶吗？', 'Do you have tea?'),
      A('有，茶不要钱。', 'Yes, tea is free.'),
      B('太好了，谢谢！', 'Great, thanks!'),
    ],
  },
  {
    missionId: 'm04-bubble-tea',
    partner: 'someone at a bubble tea counter',
    lines: [
      A('你好，要喝什么？', 'Hi, what would you like to drink?'),
      B('我要一杯奶茶。', 'A milk tea, please.'),
      A('大杯还是小杯？', 'Large or small?'),
      B('大杯。', 'Large.'),
      A('要冰的还是热的？', 'Iced or hot?'),
      B('冰的，少冰。', 'Iced, with less ice.'),
      A('糖呢？', 'And sugar?'),
      B('半糖。', 'Half sugar.'),
      A('好的。还要别的吗？', 'OK. Anything else?'),
      B('不要了，谢谢。', 'No, that’s all, thanks.'),
    ],
  },
  {
    missionId: 'm05-directions',
    partner: 'someone on the street',
    lines: [
      B('你好，地铁站在哪儿？', 'Hi, where’s the subway station?'),
      A('地铁站？就在附近。', 'The subway station? It’s nearby.'),
      B('怎么走？', 'How do I get there?'),
      A('先向前走，然后向左走。', 'Go straight ahead first, then turn left.'),
      B('远吗？', 'Is it far?'),
      A('不远，很近。', 'Not far, it’s close.'),
      B('是在那边吗？', 'Is it over there?'),
      A('对，就在那边，学校后面。', 'Yes, right over there, behind the school.'),
      B('谢谢！', 'Thanks!'),
    ],
  },
  {
    missionId: 'm06-shopping',
    partner: 'a shop assistant',
    lines: [
      A('欢迎！你想买什么？', 'Welcome! What would you like to buy?'),
      B('我想看看衣服。', 'I’d like to look at some clothes.'),
      B('这件多少钱？', 'How much is this one?'),
      A('六十块。', 'Sixty kuai.'),
      B('太贵了！便宜一点，可以吗？', 'That’s too expensive! Could you make it a bit cheaper?'),
      A('五十块吧。', 'Fifty, then.'),
      B('可以试试吗？', 'Can I try it on?'),
      A('当然可以。', 'Of course.'),
      B('很漂亮！我要这件。', 'It’s lovely! I’ll take this one.'),
    ],
  },
  {
    missionId: 'm07-plans',
    partner: 'a friend',
    lines: [
      A('你这个周末有空吗？', 'Are you free this weekend?'),
      B('有空。怎么了？', 'Yes. What’s up?'),
      A('我们一起去看电影吧！', 'Let’s go and see a movie together!'),
      B('好啊！几点？', 'Sure! What time?'),
      A('星期六晚上八点，怎么样？', 'Saturday at eight in the evening, how about that?'),
      B('行。我们在哪儿见？', 'OK. Where shall we meet?'),
      A('在地铁站见吧。', 'Let’s meet at the subway station.'),
      B('好，星期六见！', 'OK, see you on Saturday!'),
    ],
  },
  {
    missionId: 'm08-travel',
    partner: 'a taxi driver',
    lines: [
      A('你好，去哪儿？', 'Hi, where to?'),
      B('去机场。', 'To the airport.'),
      B('到机场要多长时间？', 'How long does it take to get to the airport?'),
      A('一个多小时。', 'A little over an hour.'),
      B('我十点的飞机，没问题吧？', 'My flight is at ten. That’s OK, right?'),
      A('没问题。', 'No problem.'),
      A('到了。', 'Here we are.'),
      B('多少钱？', 'How much is it?'),
      A('八十块。', 'Eighty kuai.'),
      B('好，谢谢！', 'OK, thanks!'),
    ],
  },
  {
    missionId: 'm09-doctor',
    partner: 'a doctor',
    lines: [
      A('你怎么了？', 'What’s wrong?'),
      B('我不舒服，头疼。', 'I don’t feel well. I have a headache.'),
      A('发烧吗？', 'Do you have a fever?'),
      B('有一点。', 'A little.'),
      A('多久了？', 'How long has it been?'),
      B('两天了。', 'Two days.'),
      A(
        '你感冒了。多喝水，多休息。',
        'You have a cold. Drink plenty of water and get lots of rest.',
      ),
      A('这个药一天吃三次。', 'Take this medicine three times a day.'),
      B('好的，谢谢医生。', 'OK, thank you, doctor.'),
    ],
  },
  {
    missionId: 'm10-classmate',
    partner: 'a classmate',
    lines: [
      A('你住在哪儿？', 'Where do you live?'),
      B('我住在学校宿舍。你呢？', 'I live in the school dorm. And you?'),
      A('我跟朋友住在学校附近。', 'I live near the school with a friend.'),
      A('你最近忙吗？', 'Have you been busy lately?'),
      B('很忙，作业太多了。', 'Very. There’s too much homework.'),
      A('下个星期有考试，你准备好了吗？', 'There’s an exam next week. Are you ready?'),
      B('还没有。我觉得有点难。', 'Not yet. I think it’s a bit hard.'),
      A('明天我们一起学习，怎么样？', 'Let’s study together tomorrow. How about it?'),
      B('好啊，太好了！', 'Sure, great!'),
    ],
  },
  {
    missionId: 'm11-keep-in-touch',
    partner: 'a new friend',
    lines: [
      A('你有微信吗？', 'Do you have WeChat?'),
      B('有。我加你吧。', 'Yes. Let me add you.'),
      B('你的手机号码是多少？', 'What’s your phone number?'),
      A('我发给你。', 'I’ll send it to you.'),
      A('等一下……好了。', 'One moment… done.'),
      B('收到了，谢谢！', 'Got it, thanks!'),
      A('有事给我打电话。', 'Call me if anything comes up.'),
      B('好，我回家以后给你发微信。', 'OK, I’ll message you on WeChat when I get home.'),
      A('好，再见！', 'OK, bye!'),
      B('再见！', 'Bye!'),
    ],
  },
  {
    // Fillers (那个, 就是), reactions (是吗, 真的假的, 还行吧, 对对对) and the
    // "slow down, please" line.
    missionId: 'm12-sound-natural',
    partner: 'a friend',
    lines: [
      A('你昨天去哪儿了？', 'Where did you go yesterday?'),
      B('那个……我去看一个朋友了。', 'Um… I went to see a friend.'),
      A('是吗？你们做什么了？', 'Oh really? What did you do?'),
      B('我们去喝咖啡，然后看了一个电影。', 'We got coffee, and then watched a movie.'),
      A('那个电影我看了三次！', 'I’ve seen that movie three times!'),
      B('真的假的？', 'Seriously?'),
      A('真的！你觉得怎么样？', 'Really! What did you think?'),
      B('还行吧，就是有点长。', 'It was OK, just a bit long.'),
      A('对对对，是有点长。', 'Right, right, it is a bit long.'),
      B('你明天有事吗？', 'Are you busy tomorrow?'),
      A('明天下午我要上课，晚上没事。', 'Tomorrow afternoon I have class; the evening is free.'),
      B(
        '不好意思，你说得太快了。能说慢一点吗？',
        'Sorry, you’re talking too fast. Could you say it more slowly?',
      ),
      A('没关系。明天晚上我没事。', 'No problem. Tomorrow evening I’m free.'),
      B('太好了！我们一起吃饭吧。', 'Great! Let’s have dinner together.'),
      A('好啊，明天见！', 'Sure, see you tomorrow!'),
    ],
  },
];

export interface QuestionConfig {
  q: string;
  /** The first option is the right one; the app shuffles them. */
  options: [string, string, string];
}

export interface PassageConfig {
  id: string;
  title: string;
  unlockDay: number;
  lines: { zh: string; en: string }[];
  questions: QuestionConfig[];
}

const L = (zh: string, en: string) => ({ zh, en });

export const PASSAGES: PassageConfig[] = [
  {
    id: 'p01-new-friend',
    title: 'A new friend',
    unlockDay: 11,
    lines: [
      L('我有一个新朋友。', 'I have a new friend.'),
      L('他在大学学习中文。', 'He studies Chinese at university.'),
      L('他说中文很难，但是很有意思。', 'He says Chinese is hard, but very interesting.'),
      L('我们有时间就一起吃东西、喝茶。', 'When we have time, we eat and drink tea together.'),
      L('他很喜欢喝茶，我也喜欢。', 'He really likes tea, and so do I.'),
    ],
    questions: [
      { q: 'What does the friend study?', options: ['Chinese', 'Medicine', 'English'] },
      { q: 'What do they drink together?', options: ['Tea', 'Coffee', 'Milk tea'] },
    ],
  },
  {
    id: 'p02-milk-tea',
    title: 'Milk tea',
    unlockDay: 14,
    lines: [
      L('我很喜欢喝奶茶。', 'I really like milk tea.'),
      L('我一天喝两杯！', 'I drink two cups a day!'),
      L(
        '我的朋友说奶茶有很多糖，不好。',
        'My friend says milk tea has a lot of sugar and isn’t good for you.',
      ),
      L('所以我现在要半糖，少冰。', 'So now I order half sugar and less ice.'),
      L('我觉得半糖的也很好喝。', 'I think half sugar tastes good too.'),
    ],
    questions: [
      { q: 'How many cups does the writer drink a day?', options: ['Two', 'One', 'Three'] },
      {
        q: 'What does the friend say?',
        options: ['It has a lot of sugar', 'It’s too expensive', 'It’s too cold'],
      },
    ],
  },
  {
    id: 'p03-little-brother',
    title: 'My little brother',
    unlockDay: 17,
    lines: [
      L('我有一个弟弟，他六岁。', 'I have a little brother. He’s six.'),
      L('他很爱笑。', 'He laughs a lot.'),
      L('他喜欢狗，可是我们家没有狗。', 'He likes dogs, but we don’t have a dog.'),
      L(
        '我妈妈说狗太大了，房子太小了。',
        'My mom says dogs are too big and the house is too small.',
      ),
      L('弟弟听了很不高兴。', 'My brother was very unhappy to hear that.'),
    ],
    questions: [
      { q: 'How old is the brother?', options: ['Six', 'Two', 'Ten'] },
      {
        q: 'Why don’t they have a dog?',
        options: ['The house is too small', 'Mom is afraid of dogs', 'Dogs are expensive'],
      },
    ],
  },
  {
    id: 'p04-weekend',
    title: 'This weekend',
    unlockDay: 19,
    lines: [
      L('这个周末我有空。', 'I’m free this weekend.'),
      L('星期六我想跟朋友一起去看电影。', 'On Saturday I want to see a movie with a friend.'),
      L('星期天我打算在家休息。', 'On Sunday I plan to rest at home.'),
      L('我还要给妈妈打电话。', 'I also need to call my mom.'),
      L('周末真好！', 'Weekends are great!'),
    ],
    questions: [
      {
        q: 'What will the writer do on Saturday?',
        options: ['See a movie with a friend', 'Rest at home', 'Call mom'],
      },
      { q: 'Who will the writer call?', options: ['Mom', 'A teacher', 'A classmate'] },
    ],
  },
  {
    id: 'p05-commute',
    title: 'Getting to work',
    unlockDay: 21,
    lines: [
      L('我在一家公司上班。', 'I work at a company.'),
      L('公司离我家很远。', 'The company is far from my home.'),
      L(
        '我早上坐地铁去上班，要一个多小时。',
        'In the morning I take the subway to work. It takes over an hour.',
      ),
      L(
        '有时候我开车，可是路上车太多了。',
        'Sometimes I drive, but there are too many cars on the road.',
      ),
      L('所以我觉得坐地铁最快。', 'So I think the subway is fastest.'),
    ],
    questions: [
      {
        q: 'How does the writer usually get to work?',
        options: ['By subway', 'By car', 'On foot'],
      },
      { q: 'How long does it take?', options: ['Over an hour', 'Half an hour', 'Ten minutes'] },
    ],
  },
  {
    id: 'p06-a-cold',
    title: 'A cold',
    unlockDay: 23,
    lines: [
      L('昨天我感冒了。', 'Yesterday I caught a cold.'),
      L('头疼，还有一点发烧。', 'I had a headache and a slight fever.'),
      L('我没去上班，在家里休息。', 'I didn’t go to work; I rested at home.'),
      L('妈妈给我做了饭。', 'My mom made food for me.'),
      L('我喝了很多水，睡了一天。', 'I drank lots of water and slept all day.'),
      L('今天我觉得好多了。', 'Today I feel much better.'),
    ],
    questions: [
      {
        q: 'How did the writer feel yesterday?',
        options: ['Headache and a slight fever', 'A sore leg', 'Very hungry'],
      },
      { q: 'Who made food?', options: ['Mom', 'A friend', 'The writer'] },
    ],
  },
  {
    id: 'p07-classmate',
    title: 'My classmate',
    unlockDay: 26,
    lines: [
      L('我有一个同学，她是我的好朋友。', 'I have a classmate who is a good friend of mine.'),
      L('我们住在一个宿舍。', 'We live in the same dorm.'),
      L(
        '她学习非常认真，作业总是写得很好。',
        'She studies very seriously, and her homework is always well done.',
      ),
      L('考试以前，我们经常一起学习。', 'Before exams, we often study together.'),
      L('她说：“学习要努力，也要休息。”', 'She says: “Study hard, but rest too.”'),
    ],
    questions: [
      { q: 'Where do they live?', options: ['In the same dorm', 'Near the school', 'At home'] },
      {
        q: 'What does the classmate say?',
        options: ['Study hard, but rest too', 'Exams are easy', 'Homework isn’t important'],
      },
    ],
  },
  {
    id: 'p08-birthday',
    title: 'A birthday dinner',
    unlockDay: 29,
    lines: [
      L('今天是我姐姐的生日。', 'Today is my older sister’s birthday.'),
      L('晚上我们一家人在家吃晚饭。', 'In the evening our whole family has dinner at home.'),
      L(
        '妈妈做了很多菜，有鱼，有鸡，还有面。',
        'Mom made lots of dishes: fish, chicken and noodles.',
      ),
      L('我给姐姐买了一个礼物。', 'I bought my sister a present.'),
      L('她说：“谢谢！我非常喜欢！”', 'She said: “Thank you! I love it!”'),
      L('我们吃得很开心。', 'We had a lovely meal.'),
    ],
    questions: [
      { q: 'Whose birthday is it?', options: ['The older sister’s', 'Mom’s', 'The writer’s'] },
      { q: 'Where do they have dinner?', options: ['At home', 'At a restaurant', 'At school'] },
    ],
  },
];
