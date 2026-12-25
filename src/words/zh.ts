/** 所有说给孩子听的话都在这里。改话术不用改程序。 */
export interface Line { text: string }
const t = (text: string): Line => ({ text });

export interface LessonWords {
  name: string;
  look: Line; follow: Line; link: Line; solo: Line;
  /** 家长页：陪玩时可以问的话 */
  ask: readonly string[];
  /** 家长页：放下屏幕怎么玩 */
  offline: string;
  /** 家长页：今天练了什么 */
  did(n: number): string;
}

export const LINES: Readonly<Record<string, LessonWords>> = {
  block: {
    name: '一整块',
    look: t('后面是谁？转过来'),
    follow: t('点旁边，转过来'),
    link: t('转一转，再转一转'),
    solo: t('找一找，它在哪里'),
    ask: ['后面还藏着谁？', '上面那只是谁？', '你是怎么把它找出来的？'],
    offline: '找一个纸盒，每一面贴一张小动物。你说名字，孩子把它转到前面。',
    did: n => `自己把藏起来的小动物找出来了 ${n} 次`,
  },
  tower: {
    name: '双层塔',
    look: t('点楼上，转一转'),
    follow: t('你来点楼上'),
    link: t('转一转，再转一转'),
    solo: t('头找身体，自己来'),
    ask: ['楼下动了吗？', '这个头是谁的？', '还要再转几下？'],
    offline: '两个积木叠起来，上面贴头，下面贴身体，就是一个真的双层塔。',
    did: n => `自己把头和身体对齐了 ${n} 次`,
  },
  pie: {
    name: '四块饼',
    look: t('楼上翻一翻'),
    follow: t('亮的那边，翻一翻'),
    link: t('楼上翻，旁边翻'),
    solo: t('把大图拼回来'),
    ask: ['哪一块跑到后面去了？', '翻一下，有几块在动？', '翻回来会怎么样？'],
    offline: '把一张画剪成四块，翻过去几块，请孩子翻回来拼好。',
    did: n => `自己把大图拼回来了 ${n} 次`,
  },
  burger: {
    name: '小汉堡',
    look: t('这一边，翻一翻'),
    follow: t('亮的这边，翻一翻'),
    link: t('楼上转，旁边翻'),
    solo: t('面包都回楼上去'),
    ask: ['面包住楼上还是楼下？', '哪几块走错门了？', '先转楼上，还是先翻旁边？'],
    offline: '用两种颜色的积木搭两层，换乱几块，请孩子把同色的放回一层。',
    did: n => `自己把小汉堡拼好了 ${n} 次`,
  },
};

export const SAY = {
  hello: t('你好，我是咔咔'),
  pick: t('今天玩哪一个？'),
  yes: ['对啦', '回家啦', '真好', '转对了'].map(t),
  /** 给大一点的孩子，说清楚做到了什么 */
  done: ['这一步对了', '做到了', '看得很准', '自己想出来的'].map(t),
  big: t('你全都会啦'),
  locked: t('先玩前面那个'),
  lockedBand: t('这条街还没开门'),
  warm: t('先玩一个会的'),
  free: t('想怎么转就怎么转'),
  mixed: t('打乱了，拼拼看'),
  course: t('从最下面一层开始'),
  real: t('拿起真魔方，照着转'),
  realDone: t('做完啦，再来一遍也行'),
  rest: t('休息一下，看看远处'),
  gallery: t('点一点，看看它们'),
  sleep: t('咔咔困了，明天再玩'),
} as const;

export const ANIMAL_NAMES: Readonly<Record<string, string>> = {
  bunny: '小兔', bear: '小熊', frog: '青蛙', cat: '小猫', chick: '小鸡', pig: '小猪',
};
export const findLine = (animal: string) => t(`${ANIMAL_NAMES[animal]}在哪里？`);
