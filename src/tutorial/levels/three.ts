import type { Demo, Level, Lit, Talk } from '../model.ts';
import { CORNERS, CROSS, EDGES, OLL_GROUPS, PAIRS_MAKE, PAIRS_READY, PLL, PLL_COMMON, PLL_CORNERS, PLL_REST, SEAT, type Alg } from '../speed.ts';
import { number } from './kit.ts';

const list = (algs: readonly Alg[]) => algs.map(a => ({ name: a.name, moves: a.moves }));
/** 楼顶只看黄色；前两层都有颜色 */
const YELLOW: Lit = { upto: 3, plus: c => c.kind === 'center', only: c => c.c[1] > 0.5 && c.kind !== 'center', colour: 0 };
const YELLOW_EDGE: Lit = 4;
const PAIR: Lit = 3;
const demo = (a: Alg, say: readonly string[], done: string, lit?: Lit): Demo => ({ title: a.name, moves: a.moves, say, done, lit });
const card = (a: Alg, lit?: Lit): Demo => ({ title: a.name, moves: a.moves, say: [], done: '做好了。', lit });

export const L7: Level = {
  n: 7, name: '会举一反三', stage: '基础', age: '9-10 岁', idea: '不背新东西，先想它像哪一种学过的', pass: '三阶平均 60 秒以内；镜面、斜转、四阶里自己选两种，能独立还原', puzzles: ['mirror', 'skewb', 'cube4'],
  lessons: number(7, [
    {
      title: '镜面：颜色换成高矮', puzzle: 'mirror',
      talks: [
        { text: '镜面魔方只有一种颜色，可是每一层厚薄不一样。它的转法和三阶一模一样。' },
        { text: '家也有厚薄。一楼最薄，楼顶最厚。先记住这两面。', point: c => c.kind === 'center' && Math.abs(c.c[1]) > 0.5 },
      ],
      demos: [
        { title: '妈妈回一楼', moves: 'U | F2', lit: 1, say: ['一楼的妈妈最薄。先转楼上，让她对准和她一样厚的家。', '前面翻两下。'], done: '摸一摸，这一面是平的，就是放对了。' },
        { title: '高矮不对，就是放错了', from: '', moves: "R | R'", say: ['转一下，边缘高高低低。', '转回来，又平了。平，就是对。'], done: '以前看颜色一不一样，现在看平不平。', watch: true },
      ],
      tasks: [{ kind: 'solve', ask: '还差最后两个妈妈', from: 0, to: 1, last: 2, count: 1, tip: '对准以后，侧面会是平的' }],
      ask: ['镜面的“对”和三阶的“对”，哪里不一样？', '三阶看颜色一样，镜面看这一面平不平。步骤是一样的。'],
      real: '真的镜面魔方，闭上眼睛摸，找出最厚的一面和最薄的一面。',
    },
    {
      title: '镜面：前两层', puzzle: 'mirror',
      talks: [{ text: '宝宝还是唱上楼歌，爸爸还是往左送、往右送。找家的时候，比一比厚薄。', lit: 3 }],
      demos: [
        { title: '宝宝回一楼', moves: 'U | @up', lit: 2, say: ['先滑到家的正上方。', '唱上楼歌。放好以后，一楼的边是平的。'], done: '和三阶一样。' },
        { title: '爸爸上二楼', moves: '@dadR', lit: 3, say: ['正面和家一样厚，对上了。往右送。'], done: '二楼也平了。' },
      ],
      tasks: [{ kind: 'solve', ask: '还差一个宝宝', to: 2, last: 1, count: 1, tip: '比一比，它和哪个空位一样大' }, { kind: 'solve', ask: '还差一个爸爸', to: 3, last: 1, count: 2, tip: '正面先对平，再决定往左还是往右' }],
      ask: ['怎么知道爸爸要往左还是往右？', '看他露在楼顶的那一截有多厚，和左边的家一样厚就往左。'],
      real: '真的镜面做到前两层，再转一圈摸一摸，侧面应该全是平的。',
    },
    {
      title: '镜面：楼顶', puzzle: 'mirror',
      talks: [{ text: '楼顶还是四首歌：开花歌、小鱼歌、换座歌、转身歌。凸出来的，就相当于黄色没朝上。' }],
      demos: [
        { title: '开花歌', moves: '@flower', lit: 4, say: ['有两条边已经和楼顶一样平，排成一条线，横着放。唱开花歌。'], done: '楼顶的十字平了。' },
        { title: '小鱼歌和换座歌', moves: '@fish | U | @swap', say: ['对上的边放在后边和右边，唱小鱼歌。', '楼上转一下。', '坐对的角放在右手前面，唱换座歌。'], done: '变回了一个正方体。' },
      ],
      tasks: [{ kind: 'solve', ask: '前两层已经好了，把楼顶做完', from: 4, to: 7, count: 1, tip: '开花，小鱼，换座，转身' }],
      ask: ['为什么不用学新公式？', '镜面里面就是一个三阶，只是外面的块有厚有薄。'],
      real: '还有很多魔方也是三阶变的，比如移棱、风火轮。看到新的，先想它里面是不是三阶。',
    },
    {
      title: '斜转：一次转半个魔方', puzzle: 'skewb',
      talks: [
        { text: '斜转魔方绕着角转，一转就是半个魔方。它有六个中心、八个角。' },
        { text: '中心会搬家！这和三阶不一样。', point: c => c.kind === 'center' },
      ],
      demos: [
        { title: '转一下，看看动了多少', from: '', moves: "F | F'", say: ['绕着右前上角转一下，半个魔方都动了：四个角，三个中心。', '转回来。'], done: '每次都是半个魔方。' },
        { title: '定好底面', moves: "z'", lit: 0, say: ['找一个白色的角当参照，把整个魔方转到白色朝下。以后都拿它来比。'], done: '底面定好了。' },
      ],
      tasks: [{ kind: 'find', ask: '点一块中心', yes: c => c.kind === 'center', no: '中心在面的正中间，是菱形的，只有一种颜色' }, { kind: 'solve', ask: '只转整个魔方，让有颜色的角白色朝下', to: 0, count: 2, tip: '有颜色的就是参照的角', loose: '白色朝下就对了，角在前面还是后面都可以' }],
      ask: ['斜转的中心和三阶的中心有什么不同？', '三阶的中心是家，不搬走。斜转的中心会搬家，所以拿一个角当参照。'],
      real: '拿真的斜转，先慢慢转，体会哪半边在动。转歪了会卡住，先对齐再转。',
    },
    {
      title: '斜转：拼好底层', puzzle: 'skewb',
      talks: [{ text: '底层是白色中心和四个白色角。角的侧面颜色也要两两一样。', lit: 1 }],
      demos: [
        { title: '一下就到', moves: 'r', lit: 1, say: ['看哪半边转过来，白色正好补上。转这一下。'], done: '底层好了。' },
        { title: '让开，进去，合上', moves: "F | r | F' | r'", lit: 1, say: ['直接转会弄坏别的角，先让开。', '把要放的角转进来。', '合上。', '最后转回来。'], done: '底层没有坏，角也放进去了。' },
      ],
      tasks: [{ kind: 'solve', ask: '还差最后一块', to: 1, last: 1, count: 2, tip: '先试一下，看白色能不能一步补上' }, { kind: 'solve', ask: '自己拼好底层', from: 1, to: 1, count: 1, tip: '侧面颜色要两两一样' }],
      ask: ['“让开、进去、合上”在哪里学过？', '金字塔一楼的三句，汉堡魔方的三句，都是这个想法。'],
      real: '真的斜转每天拼三次底层，不用背，靠看。',
    },
    {
      title: '斜转：一个公式走到底', puzzle: 'skewb',
      talks: [{ text: '底层好了以后，只用一个四步公式。每做一次，先看清楚，再决定怎么拿。' }],
      demos: [
        { title: '顶层的角', moves: '@sledge', lit: 2, say: ['四步公式做一次：右前上、右后上，再各转回来。'], done: '四个角的颜色都对了。' },
        { title: '做三次，只换中心', moves: '@sledge*3', say: ['角都好了，只剩中心。连做三次，角回到原位，中心换了。', '', ''], done: '六面都好了。' },
      ],
      tasks: [{ kind: 'solve', ask: '让顶层四个角对上', from: 2, to: 2, count: 2, tip: '先转一转整个魔方，换个方向再做公式' }, { kind: 'solve', ask: '换好剩下的中心', from: 3, to: 3, max: 30, count: 1, tip: '已经对的中心先放好，再做公式' }],
      ask: ['为什么一个公式就够了？', '它每次只动几块。换个方向拿、多做几次，就能走到每一种样子。'],
      real: '真的斜转从头到尾做一次，数一数用了几次四步公式。',
    },
    {
      title: '四阶：先拼中心', puzzle: 'cube4',
      talks: [
        { text: '四阶每面中间有四小块，它们会搬家。所以四阶没有固定的家，要自己拼一个。', point: c => c.kind === 'center' },
        { text: '办法是把它变成三阶：先拼六个中心，再把两小块的边合成一条，最后当三阶做。' },
      ],
      demos: [
        { title: '两块拼成一条，再送上去', moves: 'F | Rw', end: 'x2', lit: 0, say: ['两块白色已经排成一条，先转前面，让它竖在右边。', '右边两层一起上楼，和楼顶的另一条合起来。'], done: '白色中心拼好了。' },
        { title: '黄色在对面', moves: "Rw | U2 | Rw'", lit: 1, say: ['白色在下面，已经好了。右边两层上楼，会把它带走一半，先别怕。', '楼上转两下，把黄色换过去。', '右边两层回来，白色也回来了。'], done: '黄色好了，白色没有坏。' },
      ],
      tasks: [{ kind: 'solve', ask: '拼好白色中心', to: 0, last: 1, count: 1, tip: '先排成一条，再合起来', loose: '四小块白色在同一面，在上面或者下面都可以' }, { kind: 'solve', ask: '白色在下面，再拼好对面的黄色', from: 1, to: 1, count: 1, tip: '借上去，转一下，再还回来' }],
      ask: ['为什么先拼相对的两面？', '白色和黄色拼好以后，转侧面不会再碰到它们。'],
      real: '真的四阶，今天只拼白色和黄色两个中心，拼好打乱再来，做五次。',
    },
    {
      title: '四阶：四个侧面的中心', puzzle: 'cube4',
      talks: [
        { text: '颜色的顺序很重要。黄色在上，绿色在前，右边就是橙色，背后是蓝色，左边是红色。', lit: 2 },
        { text: '方法是“借、转、还”：借走上面两层的一条，转一下，再还回来。', lit: 2 },
      ],
      demos: [{ title: '借、转、还', moves: '@lend', lit: 2, say: ['借：上面两层一起转。转：前面转一下。还：上面两层转回来。'], done: '两面的中心都好了，上下的中心没有动。' }],
      tasks: [{ kind: 'solve', ask: '还差最后几小块', to: 2, last: 1, count: 2, tip: '先把同色的排成一条，再借、转、还' }, { kind: 'solve', ask: '自己拼好四个侧面', from: 2, to: 2, count: 1, tip: '拼第二面以前，先想好它该是什么颜色' }],
      ask: ['中心顺序拼错了会怎样？', '最后几个角永远放不对，只能重新拼中心。'],
      real: '真的四阶拼完六个中心，照着上面的顺序检查一圈。',
    },
    {
      title: '四阶：把两小块合成一条边', puzzle: 'cube4',
      talks: [{ text: '每条边有两小块，颜色一样的要挨在一起。一共十二对。' }],
      demos: [{ title: '合棱公式', moves: '@pair', say: ['两小块同色的边，一块在左前，一块在右前。上面两层转开，换一换，再转回来。'], done: '两小块挨在一起，成了一对。' }],
      tasks: [{ kind: 'solve', ask: '还差最后几对', to: 3, last: 1, count: 2, tip: '先把搭档带到右前边', loose: '每条边的两小块颜色一样，位置可以不同' }],
      ask: ['合棱的时候，中心会坏吗？', '中间会乱一下，公式做完就回来了。'],
      real: '真的四阶合棱，合好一对就放到上面或者下面收起来。',
    },
    {
      title: '四阶：当三阶做', puzzle: 'cube4',
      talks: [{ text: '中心拼好了，边也合好了。现在它就是一个大三阶：小花、十字、宝宝、爸爸。只转最外面一层。' }],
      demos: [{ title: '和三阶一样', moves: 'U | @up | U | @dadR', lit: 7, say: ['宝宝滑到家的正上方。', '上楼歌。', '爸爸对好正面的颜色。', '往右送。'], done: '前两层好了，和三阶一模一样。' }],
      tasks: [{ kind: 'quiz', ask: '四阶当三阶做的时候，能转里面两层吗', options: ['能', '不能，会弄坏中心和边'], answer: 1, why: '中心和边都合好了，只转最外面一层，它们就不会散开。' }, { kind: 'solve', ask: '还差最后两个爸爸', to: 7, last: 2, count: 1, tip: '和三阶一样，对颜色，看头顶' }],
      ask: ['四阶可以分成哪三大步？', '拼中心，合边，当三阶做。'],
      real: '真的四阶做到前两层，记一下用了多久。',
    },
    {
      title: '四阶：三阶没有的两种情况', puzzle: 'cube4',
      talks: [{ text: '四阶偶尔会出现三阶不可能的样子。不是你做错了，用两条特殊公式就行。照着念，不用背。' }],
      demos: [
        { title: '只有一条边翻不过来', moves: '@parity1', say: ['楼顶只有一条边是反的，放在前面。慢慢照着转，中途不要停。'], done: '这条边翻过来了。' },
        { title: '只有两条边要换', moves: '@parity2', say: ['别的都好了，只剩面对面的两条边要换。'], done: '四阶还原了。' },
      ],
      tasks: [{ kind: 'cases', ask: '看清楚是哪一种，再照着公式转', list: [{ name: '只有一条边是反的', moves: '@parity1' }, { name: '两条边要换', moves: '@parity2' }], count: 2, tip: '楼顶有反的边，是第一种；颜色都朝上，是第二种' }],
      ask: ['这两种情况，三阶会遇到吗？', '不会。四阶一条边有两小块，两小块可以反着合，所以才会出现。'],
      real: '把两条公式抄在卡片上，和真的四阶放在一起。',
    },
    {
      title: '三阶提到 60 秒', puzzle: 'cube3',
      talks: [
        { text: '先别学新公式。做一次三阶，记下每一步用了多久，找出最慢的一步。' },
        { text: '通常慢在找，不在转。眼睛先找下一块，手慢慢转，中间不要停。' },
      ],
      demos: [],
      tasks: [
        { kind: 'song', ask: '不看提示，把往右送连贯地转完', moves: '@dadR', count: 2, tip: 'U R U′ R′ U′ F′ U F' },
        { kind: 'song', ask: '再来，往左送', moves: '@dadL', count: 2, tip: 'U′ L′ U L U F U′ F′' },
        { kind: 'timer', ask: '拿真魔方做五次', goal: 60, five: true },
      ],
      ask: ['你最慢的是哪一步？', '说出来，这个星期就先练它。'],
      real: '每天做五次计时，再拿十分钟只练最慢的那一步。',
    },
  ]),
  exam: { ask: '还原镜面和斜转，再用真魔方做五次三阶，平均 60 秒以内。选了四阶的，用真的四阶给大人做一遍', puzzle: 'mirror', tasks: [{ kind: 'solve', ask: '还原镜面', from: 0, to: 7, count: 1 }, { kind: 'solve', on: 'skewb', ask: '还原斜转', from: 0, to: 3, max: 60, count: 1 }, { kind: 'timer', ask: '拿真的三阶做五次', goal: 60, five: true }] },
};

const top: Talk = { text: '以后叫法要换成专业的：角块、棱块、顶层。记号里 Rw 是右边两层一起转，M 是中间一层。' };
export const L8: Level = {
  n: 8, name: '会提速', stage: '进阶', age: '10 岁以上', idea: '少想、少停、少转', pass: '三阶平均 30 秒以内', puzzles: ['fast3'],
  lessons: number(8, [
    {
      title: '手指怎么拨', puzzle: 'fast3',
      talks: [
        { text: '用手指拨，不用整只手去拧。右手食指拨顶层，右手腕转右边。' },
        { text: 'R：手腕往上。U：右手食指往左拨。R′：手腕往下。U′：左手食指往右拨。' },
        top,
      ],
      demos: [
        { title: '上楼歌连着转', from: '', moves: '@up*6', say: ['R 用手腕，U 用右手食指，R′ 手腕，U′ 用左手食指。连着做六遍，会回到原样。', '', '', '', '', ''], done: '六遍，二十四下，不停顿。', watch: true },
        { title: '小鱼公式', moves: "R U R' U R U2 R'", lit: YELLOW, say: ['U2 用食指和中指连拨两下。'], done: '手不离开魔方，一口气做完。' },
      ],
      tasks: [{ kind: 'song', ask: '不看提示，转完上楼歌', moves: '@up*2', count: 2, tip: 'R U R′ U′ 做两遍' }],
      ask: ['转得快，是手用力吗？', '不是。力气要小，靠手指轻轻拨，下一根手指先准备好。'],
      real: '真魔方上楼歌连做六遍，计时。先练到不卡，再练到 6 秒以内。',
    },
    {
      title: '动手之前，先想好底面十字', puzzle: 'cube3',
      talks: [
        { text: '不做小花了，四个白棱块直接放到底面。比赛有 15 秒可以先看，就用来想十字。' },
        { text: '十字一般八步以内能做完。先想好第一块和第二块，再动手。', lit: 1 },
      ],
      demos: [
        { title: '两块一起想', moves: "F' | R", lit: 1, say: ['先想前面这块：F′ 就回到底面。', '再想右边这块：R 也回到底面。动手之前两步都想好。'], done: '两步，两块都好了。' },
        { title: '先让开，再放', moves: "D' | F | D", lit: 1, say: ['底面先转开，让出位置。', '前面这块下来。', '底面转回去。'], done: '底面可以先转，最后再对颜色。' },
      ],
      tasks: [{ kind: 'cases', ask: '先看清楚，在心里转一遍，再动手', lit: 1, list: ["F' R", "R F2", "D' F D", "R' F' R", "D R2 D' F2"].map((m, i) => ({ name: `第 ${i + 1} 种`, moves: m })), count: 4, tip: '看着白棱块，想它会走到哪里' }],
      ask: ['为什么十字放在底面做？', '不用翻魔方，做完十字，眼睛正好能看到上面的角和棱。'],
      real: '真魔方打乱后看 15 秒，闭上眼睛做十字，睁眼看对了几块。',
    },
    {
      title: '已经成对的，直接送进去', puzzle: 'fast3',
      talks: [
        { text: '以前先放宝宝，再放爸爸。现在一个宝宝和一个爸爸配成一对，一起送，四次就做完前两层。', lit: PAIR },
        { text: '成对有两种样子。第一种：角和棱紧挨着，颜色一样。', todo: "U R U' R'", lit: PAIR },
        { text: '第二种：隔开一格，侧面的颜色不一样，头顶的颜色也不一样。', todo: "R U R'", lit: PAIR },
      ],
      demos: [
        demo(PAIRS_READY[0], ['角在空位上面，棱在它斜后面，隔开一格。三步：接、滑、放。'], '一对一起到家。', PAIR),
        demo(PAIRS_READY[1], ['照镜子的样子，从前面接。'], '到家。', PAIR),
        demo(PAIRS_READY[2], ['角和棱紧挨着。先让开一格，再从右边放进去。'], '到家。', PAIR),
        demo(PAIRS_READY[3], ['照镜子，从前面放。'], '到家。', PAIR),
      ],
      tasks: [{ kind: 'cases', ask: '看清是哪一种，把这一对送进去', lit: PAIR, turnTop: true, list: list(PAIRS_READY), count: 4, tip: '先转顶层，让角到空位的正上方' }],
      ask: ['怎么决定从右边进还是从前面进？', '看角的白色朝哪边。白色朝右，从右边接；朝前，从前面接。先让开的两种正好反过来。'],
      real: '真魔方做好十字，只练这四种，不会的先跳过，用老办法放。',
    },
    {
      title: '还没成对的，先配好', puzzle: 'fast3',
      talks: [{ text: '不用背四十一种。只记一件事：先借空位把角和棱变成上一课的样子，再送进去。', lit: PAIR }],
      demos: [
        demo(PAIRS_MAKE[0], ['角和棱挨得太近，颜色不对。借空位把它们分开一格。', '变成了隔开一格的样子，三步送进去。'], '到家。', PAIR),
        demo(PAIRS_MAKE[1], ['白色朝上。先把角接下去再放回来，白色就转到旁边了。', '三步送进去。'], '到家。', PAIR),
        demo(PAIRS_MAKE[2], ['棱已经在空位里，角在上面。先把棱请出来，配好。', '三步送进去。'], '到家。', PAIR),
        demo(PAIRS_MAKE[3], ['两个离得远。先让角转个身，和棱隔开一格。', '从前面三步送进去。'], '到家。', PAIR),
        demo(PAIRS_MAKE[4], ['角已经在家，棱还在顶层。先把角请出来，和棱挨在一起。', '从前面放进去。'], '到家。', PAIR),
      ],
      tasks: [{ kind: 'cases', ask: '先配好，再送进去', lit: PAIR, list: list(PAIRS_MAKE), count: 3, tip: '目标是变成隔开一格，或者紧挨着' }],
      ask: ['每一种都要背下来吗？', '不用。看懂怎么配对，手会慢慢记住。'],
      real: '真魔方每天慢慢做十次前两层，一边做一边说：先配对，再送。',
    },
    {
      title: '四对连起来，中间不停', puzzle: 'fast3',
      talks: [
        { text: '送第一对的时候，眼睛已经在找第二对。手慢一点，换来中间不停。', lit: PAIR },
        { text: '少转整个魔方。左边、右边、前面、后面的空位都试着直接送。', lit: PAIR },
      ],
      demos: [{ title: '连着送两对', moves: "U R U' R' | y | R U R'", lit: PAIR, say: ['第一对紧挨着，直接送进去。送的时候就看下一对在哪里。', '转过来，下一个空位到右手前面。', '第二对隔开一格，三步送进去。'], done: '前两层好了，中间没有停。' }],
      tasks: [{ kind: 'cases', ask: '连着送两对', lit: PAIR, list: [{ name: '两对', moves: "U R U' R' | y | R U R'" }, { name: '两对', moves: "R U R' | y | U R U' R'" }, { name: '两对', moves: "F' U' F | y | R U R'" }], count: 2, tip: '第一对送完以前，先找好第二对' }],
      ask: ['为什么慢慢转反而更快？', '停下来找一秒，比慢转多花的时间更长。'],
      real: '用节拍器，一拍转一下，从头到尾不停拍。能跟上再调快。',
    },
    {
      title: '顶层变黄：先十字', puzzle: 'fast3',
      talks: [{ text: '开花歌的升级版。一个弯不用做两遍，换成前面两层一起转。', lit: YELLOW_EDGE }],
      demos: [
        demo(CROSS[0], ['线横着放。'], '黄色十字。', YELLOW_EDGE),
        demo(CROSS[1], ['弯放在前边和右边。第一步和最后一步是前面两层一起转。'], '一次就好。', YELLOW_EDGE),
        demo(CROSS[2], ['一个点，先做第一条。', '接着做第二条，不用停。'], '两条连起来。', YELLOW_EDGE),
      ],
      tasks: [{ kind: 'cases', ask: '摆好方向，一次做完', lit: YELLOW_EDGE, turnTop: true, list: list(CROSS), count: 4, tip: '线横着；弯在前边和右边' }],
      ask: ['三种样子，一眼怎么分？', '数黄色的棱：没有是点，两条挨着是弯，两条面对面是线。'],
      real: '真魔方把第二条单独练二十遍，注意两层一起转的手势。',
    },
    {
      title: '顶层变黄：角落七条', puzzle: 'fast3',
      talks: [{ text: '十字好了，剩下角。一共七种，每种一条公式，做完整个顶面都是黄色。', lit: YELLOW }, { text: '先学两条小鱼，它们最常见。再每天加一条。', lit: YELLOW }],
      demos: [
        demo(CORNERS[0], ['只有左前角是黄色朝上，右前角的黄色朝着你。'], '顶面全黄。', YELLOW),
        demo(CORNERS[1], ['只有右后角是黄色朝上，左前角的黄色朝着你。和小鱼一正好反着做。'], '顶面全黄。', YELLOW),
        demo(CORNERS[2], ['四个角都没朝上：两个朝着你，两个朝后。'], '顶面全黄。', YELLOW),
        demo(CORNERS[3], ['四个角都没朝上：左边两个朝左，右边一个朝前一个朝后。'], '顶面全黄。', YELLOW),
        demo(CORNERS[4], ['后面两个角都朝后，像一对大灯。'], '顶面全黄。', YELLOW),
        demo(CORNERS[5], ['左边两个没朝上，一个朝前一个朝后。'], '顶面全黄。', YELLOW),
        demo(CORNERS[6], ['没朝上的两个斜对着，右前的朝着你，左后的朝左。'], '顶面全黄。', YELLOW),
      ],
      tasks: [
        { kind: 'quiz', ask: '这是哪一种', todo: CORNERS[4].moves, lit: YELLOW, options: ['小鱼一', '一对大灯', '蝴蝶结'], answer: 1, why: '后面两个角的黄色都朝后，像一对大灯。' },
        { kind: 'cases', ask: '认出是哪一种，再做公式', lit: YELLOW, turnTop: true, list: list(CORNERS), count: 4, tip: '先数黄色朝上的角有几个，再转到和讲解一样的方向' },
      ],
      ask: ['先学哪两条？为什么？', '两条小鱼。最常见，而且正着反着做，记一条等于记两条。'],
      real: '七张卡片，正面画顶面，背面写公式。每天抽一遍。',
    },
    {
      title: '顶层归位：角落两条', puzzle: 'fast3',
      talks: [{ text: '顶面全黄了，现在看侧面。先让四个角坐对。找一面，两个角的颜色一样，叫“大灯”。' }],
      demos: [
        demo(SEAT[0], ['有一面是大灯，放在左边。只换右边两个角。'], '角坐对了。'),
        demo(SEAT[1], ['四面都没有大灯，说明要换的两个角斜对着。怎么放都行。'], '角坐对了。'),
      ],
      tasks: [{ kind: 'cases', ask: '先找大灯，再选公式', turnTop: true, list: list(SEAT), count: 3, tip: '有大灯放左边，用第一条；没有大灯，用第二条' }],
      ask: ['什么叫大灯？', '同一面上，左右两个角的颜色一样。'],
      real: '真魔方做到这里先停一下，指出大灯在哪一面，再动手。',
    },
    {
      title: '顶层归位：棱块四条', puzzle: 'fast3',
      talks: [{ text: '只剩四条棱。如果有一面已经全好，就是三条棱在换；一面都没好，就是两两在换。' }],
      demos: [
        demo(EDGES[0], ['好的一面放在后面。三条棱要顺着换。'], '还原了。'),
        demo(EDGES[1], ['好的一面放在后面。三条棱要倒着换。'], '还原了。'),
        demo(EDGES[2], ['一面都没好，面对面的互相换。M2 是中间一层转两下。'], '还原了。'),
        demo(EDGES[3], ['一面都没好，挨着的互相换。'], '还原了。'),
      ],
      tasks: [
        { kind: 'quiz', ask: '有一面已经全好，这一面放哪里', todo: EDGES[1].moves, options: ['前面', '后面', '左边'], answer: 1, why: '放在后面，另外三条棱在前面和左右，看得清往哪边换。' },
        { kind: 'cases', ask: '看清怎么换，再选公式', turnTop: true, list: list(EDGES), count: 4, tip: '前面的棱要去哪一边，决定用哪一条' },
      ],
      ask: ['第一条和第二条怎么分？', '好的一面放后面，看前面那条棱的颜色属于右边还是左边。'],
      real: '真魔方四条各练十遍。到这里，顶层一共十六条公式，全部学完。',
    },
    {
      title: '每天怎么练', puzzle: 'cube3',
      talks: [
        { text: '一天二十分钟，分三段。五分钟慢转：不停、不看公式。' },
        { text: '十分钟练一样东西：今天的公式，或者最慢的一步。' },
        { text: '五分钟计时：做五次，记平均。不和别人比，和上星期的自己比。' },
      ],
      demos: [],
      tasks: [{ kind: 'timer', ask: '拿真魔方做五次', goal: 30, five: true }],
      ask: ['成绩几天不动，怎么办？', '正常。换一样练，比如只练前两层，过几天再计时。'],
      real: '准备一个本子，每天写三样：平均成绩、最慢的一步、明天练什么。',
    },
  ]),
  exam: { ask: '拿真魔方做五次，平均 30 秒以内', puzzle: 'cube3', tasks: [{ kind: 'timer', ask: '拿真魔方做五次', goal: 30, five: true }] },
};

const arrive = '顶层归位，还原了。';
export const L9: Level = {
  n: 9, name: '精通', stage: '精通', age: '10 岁以上', idea: '知道自己慢在哪里，自己安排练习', pass: '三阶平均 20 秒以内；再往上冲 15 秒', puzzles: ['fast3', 'megaminx', 'square1'],
  lessons: number(9, [
    {
      title: '二十一条：只换棱的四条', puzzle: 'fast3',
      talks: [{ text: '以前归位要两步，学完二十一条，一步就到。这四条你已经会了，今天给它们起专业名字。' }],
      demos: PLL.slice(0, 4).map((a, i) => demo(a, [['好的一面在后面，前面的棱要去一边。', '好的一面在后面，前面的棱去另一边。', '面对面互换。', '挨着的互换。'][i]], arrive)),
      tasks: [{ kind: 'cases', ask: '认出来，一次做完', turnTop: true, list: list(PLL.slice(0, 4)), count: 4, tip: '先看有没有一面全好' }],
      ask: ['四条的名字是什么？', 'Ua、Ub、H、Z。'],
      real: '每条计时，练到 2 秒以内。',
    },
    {
      title: '二十一条：只换角的三条', puzzle: 'fast3',
      talks: [{ text: 'Aa 和 Ab 是三个角轮流换，E 是两两互换。' }],
      demos: PLL_CORNERS.map((a, i) => demo(a, [['有一个角和它旁边两条棱颜色都对，另外三个角轮流换。第一步先把整个魔方倒一下。', '也是三个角轮流换，方向相反。', '四面都没有大灯，每面中间的棱都对。'][i]], arrive)),
      tasks: [{ kind: 'cases', ask: '认出来，一次做完', turnTop: true, list: list(PLL_CORNERS), count: 3, tip: '看每一面中间的棱是不是都对' }],
      ask: ['E 和别的有什么不同？', '没有大灯，四条棱全对，四个角两两互换。'],
      real: 'Aa 和 Ab 一起学，记住它们是反着做的。',
    },
    {
      title: '二十一条：最常见的七条', puzzle: 'fast3',
      talks: [{ text: '角和棱一起换。T、Y 你已经会了，再加 Ja、Jb、Ra、Rb、F。' }, { text: '认的时候只看两面：有没有大灯，有没有两块连在一起的颜色。' }],
      demos: PLL_COMMON.map(a => card(a)),
      tasks: [{ kind: 'cases', ask: '认出来，一次做完', turnTop: true, list: list(PLL_COMMON), count: 4, tip: '有三块连在一起，多半是 J；有大灯，看 T 和 R' }],
      ask: ['Ja 和 Jb 有什么关系？', '照镜子的两条。三块连在一起的颜色在不同的一边。'],
      real: '一天一条，前一天学的第二天先复习。',
    },
    {
      title: '二十一条：剩下的七条', puzzle: 'fast3',
      talks: [{ text: '四条 G，一条 V，两条 N。G 只有一面有大灯，别的什么都不对；V 有一个角连着两块；N 每一面都是两块连着。' }],
      demos: PLL_REST.map(a => card(a)),
      tasks: [{ kind: 'cases', ask: '二十一条混在一起', turnTop: true, list: list(PLL), count: 5, tip: '先看大灯，再看连在一起的颜色' }],
      ask: ['二十一条里，你还认不出哪几条？', '把它们单独挑出来，明天只练这几条。'],
      real: '用卡片抽查，二十一条全部说出名字，再全部做对。',
    },
    {
      title: '看着这一步，想着下一步', puzzle: 'fast3',
      talks: [
        { text: '送最后一对的时候，看顶层的黄色，提前知道该用哪条公式。', lit: YELLOW },
        { text: '做变黄公式的时候，看两个角会去哪里，提前猜归位用哪一条。' },
      ],
      demos: [{ title: '三段连起来', moves: "R U R' | U' | R U2 R' U' R U' R' | R U' R U R U R U' R' U' R2", say: ['送最后一对，眼睛看顶层。', '顶层转好方向。', '变黄公式，看着后面两个角。', '归位公式，直接接上。'], done: '中间没有停。' }],
      tasks: [{ kind: 'cases', ask: '先看清全部，再一口气做完', list: [{ name: '变黄接归位', moves: "R U R' U R U2 R' | M2 U M2 U2 M2 U M2" }, { name: '变黄接归位', moves: "R U2 R' U' R U' R' | R2 U R U R' U' R' U' R' U R'" }], count: 2, tip: '第一条是小鱼，第二条看棱' }],
      ask: ['预判不出来怎么办？', '先放慢，慢到能看见下一步为止。'],
      real: '拍一段自己还原的视频，数一数停了几次，停在哪里。',
    },
    {
      title: '顶层变黄的五十七条', puzzle: 'fast3',
      talks: [{ text: '归位二十一条全会以后，再学这五十七条。按形状分成十四组，一次学一组。先学常见的：T 形、一字形、P 形、小鱼。', lit: YELLOW }],
      demos: OLL_GROUPS.flatMap(g => g.algs.map(a => ({ ...card(a, YELLOW), title: `${g.name} ${a.name}`, done: '顶面全黄。' }))),
      tasks: [{ kind: 'cases', ask: '从五十七种里随便抽', lit: YELLOW, turnTop: true, list: OLL_GROUPS.flatMap(g => g.algs.map(a => ({ name: `${g.name} ${a.name}`, moves: a.moves }))), count: 3, tip: '先认形状，再转到公式要的方向' }],
      ask: ['五十七条都要学吗？', '不一定。做到 20 秒，两步的办法也够用。想冲 15 秒再学全。'],
      real: '一组一组学，一组全会了，再开下一组。',
    },
    {
      title: '五魔方：把三阶放大到十二个面', puzzle: 'megaminx',
      talks: [
        { text: '十二个面，每面五条边。前面的本领全用得上：先底面五角星，再一圈一圈往上，最后顶面。' },
        { text: '底面五角星就是三阶的十字，多了一条边。', lit: 0 },
        { text: '角和棱也用“让开、放进去、合上”，做到只剩顶面。', lit: 4 },
      ],
      demos: [
        { title: '顶面的星', moves: '@flower', lit: 5, say: ['和三阶的开花公式一模一样。'], done: '顶面的星变黄了。' },
        { title: '星对上颜色', moves: '@fish', lit: 6, say: ['小鱼公式，U 要转两格的地方多转一格。'], done: '五条边都对上了。' },
        { title: '最后的角', moves: '@twist*2 | U | @twist*4 | U\'', say: ['转身公式，黄色朝上再换下一个。', '只转顶面。', '接着转。', '顶面转回来。'], done: '五魔方还原了。' },
      ],
      tasks: [{ kind: 'cases', ask: '做好顶面的星', lit: 5, list: [{ name: '开花公式', moves: '@flower' }, { name: '开花公式两遍', moves: '@flower*2' }], count: 2, tip: 'F R U R′ U′ F′' }, { kind: 'cases', ask: '最后两个角转身', list: [{ name: '两个角', moves: "@twist*2 | U | @twist*4 | U'" }], count: 1, tip: '黄色朝上才换下一个' }],
      ask: ['哪些是三阶就会的？', '十字、配对、开花、小鱼、转身，全都是。新的只有“每面五条边”。'],
      real: '拿真的五魔方，第一次分三天做完：第一天底面，第二天做到只剩顶面，第三天顶面。',
    },
    {
      title: 'SQ1：先变回方形，再还原', puzzle: 'square1',
      talks: [
        { text: 'SQ1 会变形。上下两层能转，右半边能翻。缝没有对齐，就翻不动。' },
        { text: '第一步不看颜色，只看形状，把上下两层都变回正方形。' },
      ],
      demos: [
        { title: '翻一下，再翻回来', from: '', moves: '/ | /', say: ['缝是直的，右半边可以翻。', '再翻一次就回来。'], done: '翻两次，和原来一样。' },
        { title: '换两个大块', moves: '@corners', say: ['形状是方的以后，用这条公式交换相邻的大块。每次转三格，正好是四分之一圈。'], done: '大块都到位了。' },
        { title: '换小块', moves: '@three', say: ['最后换三个小块。先错开一格再翻，形状就不会散。'], done: 'SQ1 还原了。' },
      ],
      tasks: [{ kind: 'quiz', ask: 'SQ1 第一步做什么', options: ['拼白色一面', '变回方形', '换小块'], answer: 1, why: '形状不对，公式都用不了。先变回方形，再管颜色。' }, { kind: 'cases', ask: '照着公式转一遍', list: [{ name: '换两个大块', moves: '@corners' }], count: 1, tip: '翻之前先看缝有没有对齐' }],
      ask: ['为什么有时候翻不动？', '有大块卡在缝上。先转上层或者下层，让缝变成一条直线。'],
      real: '真的 SQ1 不要硬掰。先练转到能翻的位置，再学公式。',
    },
    {
      title: '赛前怎么练，比赛那天怎么做', puzzle: 'cube3',
      talks: [
        { text: '赛前一周不学新公式，只练会的。每天做两组五次，当成真的比赛。' },
        { text: '比赛有 15 秒观察。看好十字就放下，手放到计时器上，灯变绿再开始。' },
        { text: '停表以前先看一眼，差一层没转好会罚两秒。' },
        { text: '紧张很正常。一次没做好，还有四次。' },
      ],
      demos: [],
      tasks: [{ kind: 'timer', ask: '当成真的比赛，做五次', goal: 20, five: true }],
      ask: ['一次做坏了，怎么办？', '五次会去掉最慢的一次。放下它，好好做下一次。'],
      real: '全国总决赛报名要三阶平均 15 秒以内。可以先参加身边的公开赛。',
    },
    {
      title: '教会一个比自己小的孩子', puzzle: 'cube3',
      talks: [
        { text: '最后一课，你来当老师。选一个比你小的孩子，从小徒弟能学会的那一级开始。' },
        { text: '一次只教一件事。先做一遍给小徒弟看，再一起跟着做，最后让小徒弟自己做。' },
        { text: '小徒弟转错了，不要抢过来。说清楚刚才动的是哪一层，让小徒弟自己转回去。' },
      ],
      demos: [],
      tasks: [{ kind: 'quiz', ask: '小徒弟三次都没转对，你先做什么', options: ['抢过来转好', '退回上一步，再做一次示范', '说多练就会'], answer: 1, why: '退回到会的地方，再走一小步，小徒弟自己做到了才算学会。' }],
      ask: ['教别人的时候，你发现自己哪里没讲清楚？', '讲不清楚的地方，就是自己还没完全懂的地方。'],
      real: '教会小徒弟上楼歌，再请小徒弟唱给你听。',
    },
  ]),
  exam: { ask: '拿真魔方做五次，平均 20 秒以内。达到以后，目标改成 15 秒', puzzle: 'cube3', tasks: [{ kind: 'timer', ask: '拿真魔方做五次', goal: 20, five: true }] },
};
