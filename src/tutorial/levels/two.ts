import { daisyOnly } from '../methods.ts';
import type { Level } from '../model.ts';
import { number } from './kit.ts';

export const L4: Level = {
  n: 4, name: '会一层一层想', stage: '入门', age: '6-7 岁', idea: '先做好一层，再做上面一层，做好的不弄坏', pass: '汉堡魔方打乱后，自己一层一层做好', puzzles: ['brick', 'burger3'],
  lessons: number(4, [
    {
      title: '三层楼：哪一层走错了', puzzle: 'brick',
      talks: [{ text: '这栋楼有三层。楼上会翻，楼下会翻，旁边一排也会翻。' }],
      demos: [
        { title: '楼上走错了', moves: 'U', say: ['下面两层颜色一样，只有楼上不一样。翻楼上。'], done: '一整面都是一种颜色。' },
        { title: '楼下走错了', moves: 'D', say: ['这次是楼下不一样。翻楼下。'], done: '好了。' },
        { title: '旁边走错了', moves: 'R', say: ['右边这一排都不一样。翻旁边。'], done: '好了。' },
      ],
      tasks: [{ kind: 'cases', ask: '只翻一下，让它变好', list: [{ name: '楼上', moves: 'U' }, { name: '楼下', moves: 'D' }, { name: '旁边', moves: 'R' }], count: 4, tip: '颜色不一样的是一层，还是一排' }],
      ask: ['中间那一层自己会翻吗？', '不会单独翻。它的左边不动，所以拿它当标准来看。'],
      real: '拿真的 1×2×3，你翻一下，请孩子说出是哪一层，再翻回来。',
    },
    {
      title: '想好两步，再动手', puzzle: 'brick',
      talks: [{ text: '先在心里翻一翻，想好第一步和第二步，再动手。' }],
      demos: [
        { title: '先楼上，再旁边', moves: 'U | R', say: ['先看哪一下能让乱的地方变少。这里是翻楼上。', '剩下旁边一排不一样，翻旁边。'], done: '两步就好了。' },
        { title: '先旁边，再楼下', moves: 'R | D', say: ['先翻旁边，乱的地方只剩楼下。', '再翻楼下。'], done: '好了。' },
      ],
      tasks: [
        { kind: 'cases', ask: '两步做好。先说出两步，再动手', list: ['U R', 'R U', 'D R', 'R D', 'U D'].map(m => ({ name: '两步', moves: m })), count: 3, tip: '翻一下以后，看乱的地方是不是变少了' },
        { kind: 'cases', ask: '这一题要三步', list: ['U R U', 'R U R', 'R D R', 'D R U'].map(m => ({ name: '三步', moves: m })), count: 1, tip: '先找能让一层变整齐的那一下' },
      ],
      ask: ['先想好再动手，有什么好处？', '不会越转越乱，走错了也知道怎么退回来。'],
      real: '玩“两步猜猜”：你当着孩子的面翻两下，请孩子闭眼想一想，再翻回来。',
    },
    {
      title: '六个面，怎么拿', puzzle: 'burger3',
      talks: [
        { text: '拿魔方时，一面朝着自己，这是前面。上面是楼上，下面是一楼。' },
        { text: '右手管右边，左手管左边。转之前先把魔方拿稳，不要把它转歪。' },
      ],
      demos: [
        { title: '右边上楼，右边下楼', from: '', moves: "R | R'", say: ['右边往上转，叫“右边上楼”。', '右边往下转，叫“右边下楼”。'], done: '上去又下来，和原来一样。' },
        { title: '楼上滑过去，滑回来', from: '', moves: "U | U'", say: ['楼上往左边滑，叫“滑过去”。', '再滑回来。'], done: '和原来一样。' },
        { title: '前面顺着转，倒着转', from: '', moves: "F | F'", say: ['前面跟钟表一样转，叫“顺着转”。', '反过来就是“倒着转”。'], done: '和原来一样。' },
      ],
      tasks: [{ kind: 'call', ask: '听一句，转一下', ids: ['U', "U'", 'R', "R'", 'F', "F'"], count: 6 }],
      ask: ['右边上楼，是往哪里转？', '右边这一面朝着你的地方往上走。'],
      real: '拿真魔方，你说一句，孩子转一下。说快一点，再说慢一点。',
    },
    {
      title: '家、妈妈和宝宝', puzzle: 'burger3',
      talks: [
        { text: '每一面正中间的那块是家。家不会搬走。', point: c => c.kind === 'center' },
        { text: '边上的块是妈妈，能看到两个面。', point: c => c.kind === 'edge' },
        { text: '角上的块是宝宝，能看到三个面。', point: c => c.kind === 'corner' },
      ],
      demos: [{ title: '转一转，看谁不动', from: '', moves: "R | R'", say: ['右边上楼。正中间的家没有搬走，妈妈和宝宝都换了地方。', '转回来。'], done: '不管怎么转，家都在每一面的中间。' }],
      tasks: [
        { kind: 'find', ask: '点一块家', yes: c => c.kind === 'center', no: '家在一面的正中间，只能看到一个面' },
        { kind: 'find', ask: '点一块妈妈', yes: c => c.kind === 'edge', no: '妈妈在边上，能看到两个面' },
        { kind: 'find', ask: '点一块宝宝', yes: c => c.kind === 'corner', no: '宝宝在角上，能看到三个面' },
      ],
      ask: ['魔方上有几个宝宝？', '八个。楼上四个，一楼四个。妈妈的位置有十二个。'],
      real: '拿真的三层魔方，摸一摸角、边和中间，说出它是谁。',
    },
    {
      title: '一楼：四片生菜的边', puzzle: 'burger3',
      talks: [
        { text: '汉堡魔方有三层。一楼是绿色的生菜，二楼是肉饼，楼上是面包。' },
        { text: '先做一楼的四条边，做成一个绿色的十字。', lit: 0 },
      ],
      demos: [
        { title: '生菜在楼上', moves: 'F2', lit: 0, say: ['绿色的边在楼上，正好在空位的上面。前面翻两下，送到一楼。'], done: '绿色的边到一楼了。' },
        { title: '先对准，再翻', moves: 'U | F2', lit: 0, say: ['绿色的边在楼上，下面不是空位。先转楼上，让它对准空位。', '再翻两下。'], done: '对准空位再下去，就不会撞到已经放好的。' },
        { title: '生菜在二楼', moves: "R'", lit: 0, say: ['绿色的边在二楼右边，下楼就是空位。右边下楼。'], done: '十字做好了。' },
      ],
      tasks: [{ kind: 'solve', ask: '还差一条边，把它送到一楼', to: 0, last: 1, count: 2, tip: '先找绿色的边在几楼' }, { kind: 'solve', ask: '自己做完绿色的十字', to: 0, count: 1, tip: '下去之前，先看下面是不是空位' }],
      ask: ['为什么要先对准空位？', '不然会把已经放好的生菜顶出来。'],
      real: '拿真的汉堡魔方，只做绿色的十字，做好了就停下来看一看。',
    },
    {
      title: '一楼：四个角', puzzle: 'burger3',
      talks: [{ text: '还缺四个绿色的角。用上楼歌的前三句：上楼，滑过去，下楼。', lit: 1 }],
      demos: [
        { title: '绿色的角在空位上面', moves: '@lift', lit: 1, say: ['空位在右手前面的一楼，绿色的角就在它上面。右边上楼来接，楼上滑过去，右边带着它下楼。'], done: '绿色的角到一楼了，十字也没有坏。' },
        { title: '先滑到空位上面', moves: 'U | @lift', lit: 1, say: ['绿色的角还不在空位上面。先转楼上。', '再唱三句。'], done: '一楼四个角都齐了。' },
      ],
      tasks: [{ kind: 'solve', ask: '还差一个角', to: 1, last: 1, count: 2, tip: '把空位转到右手前面，绿色的角转到空位上面' }, { kind: 'solve', ask: '自己铺满一楼', to: 1, count: 1, tip: '一个一个来，每次都先找空位' }],
      ask: ['唱三句以前，空位要在哪里？', '在右手前面的一楼。绿色的角在它的正上方。'],
      real: '真的汉堡魔方做完一楼，翻过来看一看，应该整面都是绿色。',
    },
    {
      title: '二楼：放进肉饼', puzzle: 'burger3',
      talks: [{ text: '二楼有四个空位，要放肉饼的边。这首夹心歌有五句，长一点，慢慢来。' }],
      demos: [
        { title: '肉饼在前面楼上', moves: '@fill', say: ['肉饼的边在前面楼上，空位在右手前面的二楼。唱五句夹心歌。'], done: '肉饼放进去了，一楼没有坏。' },
        { title: '先把肉饼转到前面', moves: 'U | @fill', say: ['肉饼的边在右边楼上。先转楼上，带到前面。', '再唱夹心歌。'], done: '二楼也齐了，楼上自己就好了。' },
      ],
      tasks: [{ kind: 'solve', ask: '还差一块肉饼', to: 2, last: 1, count: 2, tip: '空位放在右手前面，肉饼放在前面楼上' }, { kind: 'solve', ask: '自己放好二楼', from: 2, to: 2, count: 1, tip: '每次先找一个空位' }],
      ask: ['为什么楼上不用做，自己就好了？', '一楼和二楼都放对以后，剩下的全是面包，当然都在楼上。'],
      real: '真的汉堡魔方，今天只练夹心歌。唱错了就从一楼重新开始。',
    },
    {
      title: '汉堡魔方，从头做到尾', puzzle: 'burger3',
      talks: [{ text: '三步：绿色十字，绿色的角，中间的肉饼。做上面一层的时候，下面一层不能坏。' }],
      demos: [{ title: '最后三步连起来', moves: "U | F2 | U' | @lift | U | @fill", say: ['最后一条绿边，先对准空位。', '翻下去，十字好了。', '把绿色的角滑到空位上面。', '唱三句，一楼好了。', '把肉饼带到前面。', '唱夹心歌，二楼好了。'], done: '一个完整的汉堡。' }],
      tasks: [{ kind: 'solve', ask: '汉堡魔方乱了，从一楼开始', from: 0, to: 2, count: 1, tip: '十字，角，肉饼' }],
      ask: ['为什么要从一楼开始？', '下面做好了，上面怎么摆都不会弄坏它。盖房子也是先盖一楼。'],
      real: '用真的汉堡魔方做一遍，请孩子边做边讲给你听。',
    },
  ]),
  exam: { ask: '汉堡魔方打乱一次，自己一层一层做好', puzzle: 'burger3', tasks: [{ kind: 'solve', ask: '从一楼开始，自己做好', from: 0, to: 2, count: 1 }] },
};

const yellowTop = "F2 B2 R2 L2";
export const L5: Level = {
  n: 5, name: '会还原', stage: '基础', age: '7-8 岁', idea: '每一步有几种情况，看清是哪一种，再选哪首歌', pass: '金字塔和二阶都能不看提示还原，隔一周还记得', puzzles: ['pyraminx', 'cube2'],
  lessons: number(5, [
    {
      title: '金字塔：戴正帽子，把家转正', puzzle: 'pyraminx',
      talks: [
        { text: '最尖的四个小角是帽子，只会自己转。', lit: 0, point: c => c.kind === 'tip' },
        { text: '帽子下面是家，也不会搬走，只会原地转身。和圆珠魔塔一样。', lit: 0, point: c => c.kind === 'axial' },
      ],
      demos: [
        { title: '帽子戴歪了', moves: 'r', lit: 0, say: ['右边的帽子和下面的家颜色不一样。只转帽子。'], done: '帽子戴正了。' },
        { title: '家没站正', moves: 'R', lit: 1, say: ['右边的家和楼顶的家，同一面颜色不一样。转右边两层。'], done: '同一面上，三个家的颜色一样。' },
        { title: '两个都要转', moves: "l' | R", lit: 1, say: ['先把左边的帽子戴正。', '再把右边的家转正。'], done: '四个角都好了。' },
      ],
      tasks: [{ kind: 'solve', ask: '戴正帽子，再把四个家转正', from: 0, to: 1, count: 3, tip: '先帽子，再家。看同一面的颜色一不一样' }],
      ask: ['金字塔的家和圆珠魔塔的家，有什么一样？', '都在尖角上，都不会搬走，只会转身。'],
      real: '拿真的金字塔，闭着眼睛摸一摸：转小帽子时，手里动的是哪一块。',
    },
    {
      title: '金字塔：三个妈妈回一楼', puzzle: 'pyraminx',
      talks: [{ text: '两种颜色的块是妈妈。一楼有三个妈妈的位置。先找空位，再看妈妈从哪一边进门。', lit: 2 }],
      demos: [
        { title: '从右边进', moves: '@right', lit: 2, say: ['妈妈在楼上，正好要从右边进。右边让开，楼上把她滑进来，右边关上门。'], done: '妈妈回家了，家也没有乱。' },
        { title: '从左边进', moves: '@left', lit: 2, say: ['这次她要从左边进。左边让开，滑进来，关上门。'], done: '也回家了。' },
        { title: '先滑到门口', moves: 'U | @right', lit: 2, say: ['妈妈还没到门口。先转楼顶，把她带到门口。', '再唱三句。'], done: '一楼的妈妈都到齐了。' },
      ],
      tasks: [{ kind: 'solve', ask: '还差一个妈妈', to: 2, last: 1, count: 3, tip: '左边进不去，就从右边进' }, { kind: 'solve', ask: '自己做完一楼', from: 2, to: 2, count: 1, tip: '一个一个来' }],
      ask: ['为什么要“让开、滑进去、关上门”？', '先把门打开，妈妈进来，再关上门，已经做好的地方就不会乱。'],
      real: '用真的金字塔练三句，左手和右手各练五遍。',
    },
    {
      title: '金字塔楼顶：换一换', puzzle: 'pyraminx',
      talks: [{ text: '楼顶只剩三个。看清是哪一种情况：是坐错了座位，还是坐对了但转了身？' }],
      demos: [
        { title: '三个都坐错了', moves: '@round', say: ['三个都不在自己的座位上。唱一遍换一换。'], done: '三个一起换到了对的座位。' },
        { title: '要往另一边换', moves: '@round*2', say: ['也是三个都坐错，但是要往另一边换。唱两遍就等于往另一边换一次。', ''], done: '好了。' },
      ],
      tasks: [{ kind: 'cases', ask: '唱一遍还是两遍', list: [{ name: '唱一遍', moves: '@round' }, { name: '唱两遍', moves: '@round*2' }], count: 3, tip: '唱完一遍没好，就再唱一遍' }],
      ask: ['唱三遍会怎样？', '三个转了一整圈，回到原来的样子。'],
      real: '真的金字塔做好以后，唱三遍换一换，看看是不是又好了。',
    },
    {
      title: '金字塔楼顶：翻一翻', puzzle: 'pyraminx',
      talks: [{ text: '有两个坐对了座位，但是转了身，颜色反了。', todo: '@flip' }],
      demos: [{ title: '两个转了身', moves: '@flip', say: ['把转了身的两个放在前面的左边和右边，唱翻一翻。'], done: '两个都转回来了。' }],
      tasks: [
        { kind: 'cases', ask: '看清楚，再选一首歌', list: [{ name: '翻一翻', moves: '@flip' }, { name: '换一换，一遍', moves: '@round' }, { name: '换一换，两遍', moves: '@round*2' }], count: 4, tip: '有一个已经全对，就用翻一翻；三个都不对，就用换一换' },
        { kind: 'solve', ask: '自己做完楼顶', from: 3, to: 3, count: 1, tip: '先转楼顶，看看能不能对上更多颜色' },
      ],
      ask: ['怎么一眼看出该用哪首歌？', '数一数楼顶全对的有几个。有一个全对，用翻一翻；一个都不对，用换一换。'],
      real: '把两种情况画成小卡片，正面画样子，背面写歌名，抽一张就说出来。',
    },
    {
      title: '金字塔，从头做到尾', puzzle: 'pyraminx',
      talks: [{ text: '四步：帽子和家，一楼，楼顶换一换，楼顶翻一翻。' }],
      demos: [{ title: '后半段连起来', moves: "U | @right | @round", say: ['最后一个妈妈，先滑到门口。', '从右边进门，一楼好了。', '楼顶三个都坐错，换一换。'], done: '金字塔还原了。' }],
      tasks: [{ kind: 'solve', ask: '金字塔乱了，从帽子开始', from: 0, to: 3, count: 2, tip: '帽子，家，一楼，楼顶' }],
      ask: ['哪一步你最容易弄错？', '说出来，明天就先练这一步。'],
      real: '真的金字塔每天还原三次，做完一次就说一遍步骤。',
    },
    {
      title: '二阶：先定好底面', puzzle: 'cube2',
      talks: [{ text: '二阶只有宝宝，没有妈妈，也没有固定的家。要自己选一面当一楼。我们都选白色。' }],
      demos: [
        { title: '白色在前面', moves: "x'", lit: 0, say: ['找一个白色朝前的宝宝，整个魔方往前倒，白色就到下面了。'], done: '白色朝下，一楼定好了。' },
        { title: '白色在右边', moves: 'z', lit: 0, say: ['白色在右边，整个魔方往右倒。'], done: '白色朝下了。' },
      ],
      tasks: [{ kind: 'solve', ask: '转整个魔方，让有颜色的宝宝白色朝下', to: 0, count: 3, tip: '只转整个魔方，不转里面的层', loose: '白色朝下就对了，宝宝在前面还是后面都可以' }],
      ask: ['为什么二阶要先定底面？', '它没有中间的家，不先定好一面，后面就不知道谁该去哪里。'],
      real: '拿真的二阶，找一个白色宝宝放到下面，看看它旁边是哪两种颜色。',
    },
    {
      title: '二阶：宝宝站在家门口', puzzle: 'cube2',
      talks: [{ text: '宝宝站在家的正上方，就唱上楼歌。白色朝哪里，决定唱几遍。', lit: 1 }],
      demos: [
        { title: '白色朝右，唱一遍', moves: '@up', lit: 1, say: ['白色朝着右边。唱一遍就到家。'], done: '白色朝下，旁边的颜色也对上了。' },
        { title: '白色朝上，唱三遍', moves: '@up*3', lit: 1, say: ['白色朝着天。要唱三遍，中间看起来乱也别停。'], done: '三遍，到家。' },
        { title: '白色朝前，唱五遍', moves: '@up*5', lit: 1, say: ['白色朝着你。唱五遍，慢慢数。'], done: '五遍，到家。' },
      ],
      tasks: [{ kind: 'cases', ask: '先看白色朝哪里，再数着唱', lit: 1, list: [{ name: '白色朝右：一遍', moves: '@up' }, { name: '白色朝上：三遍', moves: '@up*3' }, { name: '白色朝前：五遍', moves: '@up*5' }], count: 3, tip: '每唱完一遍就看一眼。白色朝下、旁边颜色对上就停' }],
      ask: ['同一首歌唱六遍会怎样？', '回到原来的样子。所以唱一遍不行就再唱，总会到家。'],
      real: '真的二阶，从还原好的样子开始唱六遍，数一数是不是又还原了。',
    },
    {
      title: '二阶：一楼四个宝宝都回家', puzzle: 'cube2',
      talks: [{ text: '宝宝的家在它两种颜色的中间。先看它的颜色，再滑到家的正上方。', lit: 1 }],
      demos: [
        { title: '先滑到家的上面', moves: 'U | @up', lit: 1, say: ['宝宝在楼上，但还不在家的正上方。先转楼上。', '现在在正上方了，白色朝右，唱一遍。'], done: '到家了。' },
        { title: '在家里，但是歪着', moves: '@up*2', lit: 1, say: ['宝宝已经在家里，可是白色没有朝下。也唱上楼歌，唱到白色朝下为止。'], done: '白色朝下了。' },
      ],
      tasks: [{ kind: 'solve', ask: '最后一个宝宝', to: 1, last: 1, count: 2, tip: '看它旁边的两种颜色，家就在这两种颜色中间' }, { kind: 'solve', ask: '自己做完一楼', from: 1, to: 1, count: 1, tip: '坐错地方的，先唱一遍把它请出来' }],
      ask: ['怎么找到宝宝的家？', '看它除了白色以外的两种颜色，家在这两面的中间。'],
      real: '真的二阶做完一楼，转着看一圈，每一面下半边两块颜色要一样。',
    },
    {
      title: '二阶楼上：换座歌', puzzle: 'cube2',
      talks: [{ text: '楼上的宝宝先坐对座位。坐对，就是它的三种颜色和旁边两面能对上，歪着也算坐对。' }],
      demos: [
        { title: '有一个坐对了', moves: '@swap', say: ['找到坐对座位的宝宝，放在右手前面，它不动。唱换座歌，另外三个一起换。'], done: '四个都坐对了。' },
        { title: '先转楼上找一找', moves: '@swap | U', say: ['看不出谁坐对了也没关系，先唱一遍。', '再转楼上，看能不能对上。'], done: '对上了。' },
      ],
      tasks: [{ kind: 'solve', ask: '让楼上四个宝宝都坐对座位', from: 2, to: 2, count: 2, tip: '坐对的放在右手前面', loose: '四个宝宝都在自己的座位上，歪着也算对' }],
      ask: ['换座歌里，谁不动？', '右手前面楼上的那个宝宝不换座位。'],
      real: '拿真的二阶，只看楼上四个宝宝，说出每个该坐在哪两面中间。',
    },
    {
      title: '二阶楼上：转身歌', puzzle: 'cube2',
      talks: [
        { text: '座位都对了，就差转身。转身歌是：下楼，一楼滑出去，上楼，一楼滑回来。' },
        { text: '一个角没转好，不换下一个。中间一楼会乱，别怕，全部转完就回来了。' },
      ],
      demos: [{ title: '有两个要转身', moves: "@twist*2 | U | @twist*4 | U'", say: ['第一个在右手前面，唱两遍，黄色朝上了。', '只转楼上，把下一个带到右手前面。', '这个要唱四遍，黄色才朝上。', '最后把楼上转回来。'], done: '二阶还原了。' }],
      tasks: [{ kind: 'solve', ask: '让黄色都朝上', from: 3, to: 3, count: 2, tip: '黄色朝上才换下一个，换的时候只转楼上' }],
      ask: ['一个角为什么是唱两遍或者四遍？', '唱两遍，角转一次身；四遍，转两次身。唱单数遍的时候，角还在楼下。'],
      real: '真的二阶练转身歌，一定数着唱：一遍，两遍。黄色朝上再转楼上。',
    },
    {
      title: '二阶，从头做到尾', puzzle: 'cube2',
      talks: [{ text: '四步：定底面，一楼四个宝宝，楼上换座位，楼上转身。' }],
      demos: [{ title: '后半段连起来', moves: "@swap | @twist*2 | U | @twist*4 | U'", say: ['坐对的宝宝放在右手前面，换座歌唱一遍。', '第一个角转身，唱两遍。', '把下一个带过来。', '唱四遍。', '楼上转回来。'], done: '二阶还原了。' }],
      tasks: [{ kind: 'solve', ask: '二阶乱了，从定底面开始', from: 0, to: 3, count: 1, tip: '底面，一楼，换座，转身' }],
      ask: ['一共用了几首歌？', '三首：上楼歌、换座歌、转身歌。三阶也用得上。'],
      real: '真的二阶每天还原三次，一周以后看看还记不记得。',
    },
    {
      title: '两种混着练', puzzle: 'pyraminx',
      talks: [{ text: '今天不学新的。拿到哪一种，先想它有几步，第一步看什么，再动手。' }],
      demos: [],
      tasks: [
        { kind: 'quiz', ask: '拿到金字塔，第一步做什么', options: ['戴正帽子', '唱换座歌', '拼白色一面'], answer: 0, why: '先把帽子戴正，再把家转正，后面才看得清颜色。' },
        { kind: 'solve', ask: '还原金字塔', from: 0, to: 3, count: 1, tip: '帽子，家，一楼，楼顶' },
        { kind: 'quiz', on: 'cube2', ask: '这个二阶，下一步该唱哪首歌', todo: '@swap', options: ['上楼歌', '换座歌', '转身歌'], answer: 1, why: '一楼已经好了，楼上的宝宝坐错了座位，先换座位，再转身。' },
        { kind: 'solve', on: 'cube2', ask: '还原二阶', from: 0, to: 3, count: 1, tip: '底面，一楼，换座，转身' },
      ],
      ask: ['两种魔方哪里一样？', '都是先做一楼，再做楼上；都是先看清情况，再选歌。'],
      real: '两个真魔方都打乱，抽签决定先做哪一个。',
    },
  ]),
  exam: { ask: '金字塔和二阶各还原一次，都不看提示', puzzle: 'pyraminx', tasks: [{ kind: 'solve', ask: '还原金字塔', from: 0, to: 3, count: 1 }, { kind: 'solve', on: 'cube2', ask: '还原二阶', from: 0, to: 3, count: 1 }] },
};

export const L6: Level = {
  n: 6, name: '会三阶', stage: '基础', age: '8-9 岁', idea: '把前面学的合在一起：妈妈、宝宝、爸爸、爷爷奶奶依次回家', pass: '三阶平均 180 秒以内', puzzles: ['cube3'],
  lessons: number(6, [
    {
      title: '认识三阶和转动记号', puzzle: 'cube3',
      talks: [
        { text: '每一面正中间是家，不会搬走。黄色的家对面是白色，绿对蓝，橙对红。', point: c => c.kind === 'center' },
        { text: '白色的边是妈妈，住一楼。', point: c => c.kind === 'edge' && c.c[1] < -0.5 },
        { text: '角是宝宝，有三种颜色。', point: c => c.kind === 'corner' && c.c[1] < -0.5 },
        { text: '二楼的边是爸爸，没有白色也没有黄色。', point: c => c.kind === 'edge' && Math.abs(c.c[1]) < 0.5 },
        { text: '楼顶的块是爷爷奶奶，住三楼，最后回家。', point: c => c.c[1] > 0.5 && c.kind !== 'center' },
      ],
      demos: [
        { title: '用字母写下来', from: '', moves: "R | R' | U | U'", say: ['R 是右边上楼。', '多一撇就是反过来，右边下楼。', 'U 是楼上滑过去。', 'U 加一撇，滑回来。'], done: 'F 是前面，L 是左边，B 是后面，D 是下面。' },
        { title: '数字 2 是转两下', from: '', moves: 'F2 | F2', say: ['F2 是前面翻两下。', '再翻两下，又回来了。'], done: '会看记号，就能看懂全世界的魔方教程。' },
      ],
      tasks: [{ kind: 'call', ask: '看记号，转一下', ids: ['U', "U'", 'R', "R'", 'F', "F'", 'L', "L'", 'F2', 'R2', "D'", 'D'], count: 8, sign: true }],
      ask: ['R 和 R′ 有什么不同？', '方向相反。R 是右边上楼，R′ 是右边下楼。'],
      real: '把上楼歌写成记号：R U R′ U′，照着写的转一遍。',
    },
    {
      title: '白色小花', puzzle: 'cube3',
      talks: [
        { text: '第一步，把四个白色妈妈送到楼顶，围住黄色的家，像一朵小花。', at: yellowTop, lit: { upto: -1, only: c => c.kind === 'edge' && c.c[1] < -0.5, colour: 1 } },
        { text: '白色要朝上。先不管妈妈另一边是什么颜色。', at: yellowTop, lit: { upto: -1, only: c => c.kind === 'edge' && c.c[1] < -0.5, colour: 1 } },
      ],
      demos: [
        { title: '白色在二楼', moves: 'R', end: yellowTop, lit: { upto: -1, only: c => c.kind === 'edge' && c.c[1] < -0.5, colour: 1 }, say: ['白色在二楼，朝着你，挨着右边。右边上楼，它就到楼顶了。'], done: '小花又多了一瓣。' },
        { title: '白色在一楼，朝下', moves: 'F2', end: yellowTop, lit: { upto: -1, only: c => c.kind === 'edge' && c.c[1] < -0.5, colour: 1 }, say: ['白色在一楼，朝着地。它上面是空位，前面翻两下。'], done: '小花做好了。' },
        { title: '白色在一楼，朝着你', moves: "F | U | L'", end: yellowTop, lit: { upto: -1, only: c => c.kind === 'edge' && c.c[1] < -0.5, colour: 1 }, say: ['白色在一楼，朝着你。先把前面转一下，带它到二楼。', '楼顶的空位要转到左边，不然会撞掉别的花瓣。', '左边上楼，白色朝上了。'], done: '先上二楼，再上楼顶。' },
      ],
      tasks: [{ kind: 'solve', ask: '还差一片花瓣', to: 0, last: 1, count: 2, chapters: daisyOnly, goal: yellowTop, tip: '白色在二楼，直接转上去；在一楼，先带到二楼' }, { kind: 'solve', ask: '自己做一朵小花', to: 0, count: 1, chapters: daisyOnly, goal: yellowTop, tip: '上去以前，先看楼顶那个位置是不是空的' }],
      ask: ['送上去以前要先看什么？', '看楼顶那个位置是不是空的，不空就先转楼上。'],
      real: '真的三阶，只做小花。做好以后打乱，再做一次，做五次。',
    },
    {
      title: '妈妈回一楼：白色十字', puzzle: 'cube3',
      talks: [{ text: '小花做好了，现在看妈妈侧面的颜色。它和哪个家颜色一样，就从哪一面下去。', at: yellowTop, lit: 1 }],
      demos: [
        { title: '颜色已经对上', moves: 'F2', lit: 1, say: ['妈妈侧面是绿色，下面正好是绿色的家。前面翻两下，回一楼。'], done: '白色朝下，侧面也和家一样。' },
        { title: '先对颜色，再下去', moves: 'U | F2', lit: 1, say: ['妈妈侧面是绿色，现在在橙色的家上面。转楼上，带到绿色的家上面。', '翻两下。'], done: '四个都回去，底下就是白色十字。' },
      ],
      tasks: [{ kind: 'solve', ask: '还差一个妈妈', to: 1, last: 1, count: 1, tip: '先看侧面的颜色' }, { kind: 'solve', ask: '从小花开始，做好白色十字', from: 1, to: 1, count: 2, tip: '转楼上对颜色，对上再翻两下' }],
      ask: ['只看白色行不行？', '不行。侧面的颜色也要和中间的家一样，不然后面的宝宝找不到家。'],
      real: '真的三阶做好十字，转一圈检查：每一面下半截的两块颜色一样。',
    },
    {
      title: '宝宝回一楼：还是上楼歌', puzzle: 'cube3',
      talks: [{ text: '和二阶一模一样。宝宝滑到家的正上方，白色朝右唱一遍，朝上唱三遍，朝前唱五遍。', lit: 2 }],
      demos: [
        { title: '白色朝右', moves: 'U | @up', lit: 2, say: ['宝宝是白、绿、橙，家在绿色和橙色中间。先滑到家的正上方。', '白色朝右，唱一遍上楼歌。'], done: '宝宝到家，妈妈没有动。' },
        { title: '白色朝上', moves: '@up*3', lit: 2, say: ['白色朝天，唱三遍。'], done: '到家了。' },
        { title: '在家里，但是歪着', moves: '@up*2', lit: 2, say: ['宝宝在一楼，白色没有朝下。照样唱，唱到白色朝下。'], done: '一楼全好了，侧面也是整整齐齐的一圈。' },
      ],
      tasks: [{ kind: 'solve', ask: '还差一个宝宝', to: 2, last: 1, count: 2, tip: '家在它两种颜色的中间' }, { kind: 'solve', ask: '四个宝宝都送回家', from: 2, to: 2, count: 1, tip: '坐错地方的，先唱一遍请出来' }],
      ask: ['这一步在哪里学过？', '圆珠魔塔第一次学这首歌，二阶用它做一楼，现在又用上了。'],
      real: '真的三阶，今天做到一楼就停。连做三次。',
    },
    {
      title: '爸爸上二楼：往右送', puzzle: 'cube3',
      talks: [
        { text: '爸爸没有黄色。在楼顶找一个没有黄色的边。', lit: 3 },
        { text: '先让他正面的颜色对上家，再看他头顶的颜色：和右边的家一样，就往右送。', todo: '@dadR', lit: 3 },
      ],
      demos: [
        { title: '要去右边', moves: '@dadR', lit: 3, say: ['正面是绿色，对上了。头顶是橙色，家在右边。唱往右送：U R U′ R′ U′ F′ U F。'], done: '爸爸到二楼了，一楼没有坏。' },
        { title: '先对颜色', moves: 'U | @dadR', lit: 3, say: ['正面的颜色没有对上家。先转楼上，对上绿色。', '头顶是橙色，往右送。'], done: '送到了。' },
      ],
      tasks: [{ kind: 'cases', ask: '往右送', lit: 3, list: [{ name: '往右送', moves: '@dadR' }], turnTop: true, count: 3, tip: '先对正面的颜色，再唱' }],
      ask: ['怎么认出爸爸？', '楼顶的边里，两种颜色都不是黄色的，就是爸爸。'],
      real: '真的三阶，一楼做好以后，专门练往右送五遍，边转边念记号。',
    },
    {
      title: '爸爸上二楼：往左送', puzzle: 'cube3',
      talks: [{ text: '头顶的颜色和左边的家一样，就往左送。动作和往右送是照镜子的。', lit: 3 }],
      demos: [
        { title: '要去左边', moves: '@dadL', lit: 3, say: ['正面绿色对上了，头顶是红色，家在左边。唱往左送：U′ L′ U L U F U′ F′。'], done: '送到了。' },
        { title: '爸爸坐反了', moves: '@dadR | U2 | @dadR', lit: 3, say: ['爸爸在二楼，但是两种颜色反了。随便送一次，把他请出来。', '转楼上，让正面的颜色对上家。', '再送一次。'], done: '这次对了。' },
      ],
      tasks: [{ kind: 'cases', ask: '看头顶的颜色，决定往左还是往右', lit: 3, list: [{ name: '往右送', moves: '@dadR' }, { name: '往左送', moves: '@dadL' }], turnTop: true, count: 4, tip: '头顶的颜色和哪边的家一样，就往哪边送' }],
      ask: ['楼顶找不到爸爸，可是二楼还没好，怎么办？', '他坐在二楼别的地方。先送一个别的边进去，把他请出来。'],
      real: '左右各练五遍，先慢后快。左手不熟，就多练左手。',
    },
    {
      title: '前两层连起来', puzzle: 'cube3',
      talks: [{ text: '一楼好了，二楼四个爸爸一个一个送。每送完一个，就转一圈看看下一个在哪里。', lit: 3 }],
      demos: [{ title: '连着送两个', moves: "U | @dadR | y | U' | @dadL", lit: 3, say: ['先对正面的颜色。', '往右送。', '魔方转过来，找下一个爸爸。', '对正面的颜色。', '这个要往左送。'], done: '前两层都好了。' }],
      tasks: [{ kind: 'solve', ask: '还差最后两个爸爸', to: 3, last: 2, count: 1, tip: '先找楼顶没有黄色的边' }, { kind: 'solve', ask: '从二楼开始，四个都送完', from: 3, to: 3, count: 1, tip: '对颜色，看头顶，再送' }],
      ask: ['前两层做好，魔方是什么样子？', '下面两层每一面颜色都一样，只有楼顶是乱的。'],
      real: '真的三阶从打乱做到前两层，今天做三次。',
    },
    {
      title: '楼顶十字：开花歌', puzzle: 'cube3',
      talks: [
        { text: '楼顶只看黄色的边，有三种样子：一个点，一个弯，一条线。', lit: 4 },
        { text: '一条线：横着放。', todo: '@flower', lit: 4 },
        { text: '一个弯：放在左边和后边。', todo: '@flower*2', lit: 4 },
      ],
      demos: [
        { title: '一条线，唱一遍', moves: '@flower', lit: 4, say: ['线要横着。唱一遍开花歌：F R U R′ U′ F′。'], done: '黄色十字。' },
        { title: '一个弯，唱两遍', moves: '@flower*2', lit: 4, say: ['弯在左边和后边。唱第一遍，变成一条线；再唱一遍，变成十字。'], done: '黄色十字。' },
        { title: '一个点，唱三遍', moves: '@flower | U2 | @flower*2', lit: 4, say: ['只有中间一个点，怎么放都行。先唱一遍。', '变成了弯，转楼上，把弯放到左边和后边。', '再唱两遍。'], done: '黄色十字。' },
      ],
      tasks: [
        { kind: 'quiz', ask: '这是哪一种', todo: '@flower*2', lit: 4, options: ['一个点', '一个弯', '一条线'], answer: 1, why: '左边和后边是黄色，连起来是一个弯。唱两遍就好。' },
        { kind: 'cases', ask: '摆好方向，再唱开花歌', lit: 4, turnTop: true, list: [{ name: '一条线', moves: '@flower' }, { name: '一个弯', moves: '@flower*2' }, { name: '一个点', moves: "@flower | U2 | @flower*2" }], count: 3, tip: '线横着放，弯放在左边和后边' },
      ],
      ask: ['开花歌里藏着哪首老歌？', '中间四句 R U R′ U′ 就是上楼歌，前后多了前面转过去、转回来。'],
      real: '真的三阶做好前两层再练。唱错一步，前两层就会乱，慢一点没关系。',
    },
    {
      title: '小鱼歌：十字对上颜色', puzzle: 'cube3',
      talks: [{ text: '十字有了，再看四条边侧面的颜色。转楼上，至少能对上两条边。', lit: 5 }],
      demos: [
        { title: '对上的两条边挨着', moves: '@fish | U', lit: 5, say: ['把对上的两条边放在后边和右边。唱小鱼歌：R U R′ U R U2 R′。', '转一下楼上，都对上了。'], done: '四条边都和自己的家颜色一样。' },
        { title: '对上的两条边面对面', moves: "@fish | U' | @fish", lit: 5, say: ['对上的在左边和右边。先唱一遍，它们就挨着了。', '转楼上，把对上的放到后边和右边。', '再唱一遍。'], done: '都对上了。' },
      ],
      tasks: [{ kind: 'cases', ask: '先转楼上找对上的边，再唱', lit: 5, turnTop: true, list: [{ name: '挨着', moves: '@fish | U' }, { name: '面对面', moves: "@fish | U' | @fish" }], count: 2, tip: '对上的两条放在后边和右边' }, { kind: 'solve', ask: '自己把十字对好', from: 5, to: 5, count: 1, tip: '对上的两条放在后边和右边' }],
      ask: ['转楼上，一条边都对不上，对吗？', '不会。转到某个位置，至少有两条对得上，再找找。'],
      real: '小鱼歌单独练十遍，练到不用想。以后提速还会用到它。',
    },
    {
      title: '换座歌：角落坐对座位', puzzle: 'cube3',
      talks: [{ text: '和二阶一样。先看四个角坐对了没有，歪着也算坐对。' }],
      demos: [
        { title: '有一个坐对了', moves: '@swap', say: ['坐对的角放在右手前面。唱换座歌：U R U′ L′ U R′ U′ L。'], done: '四个角都坐对了。' },
        { title: '要唱两遍', moves: '@swap*2', say: ['也是一个坐对了。唱一遍还没好，坐对的还在右手前面，再唱一遍。', ''], done: '都坐对了。' },
      ],
      tasks: [{ kind: 'solve', ask: '让四个角都坐对座位', from: 6, to: 6, count: 2, loose: '四个角都在自己的座位上，歪着也算对', tip: '坐对的放在右手前面。一个都没坐对，就先唱一遍' }],
      ask: ['怎么看角坐对了？', '它的三种颜色，正好是旁边三个家的颜色，顺序歪了也没关系。'],
      real: '真的三阶做到这里，先用手指出四个角该坐哪里，再唱。',
    },
    {
      title: '转身歌：最后几个角', puzzle: 'cube3',
      talks: [{ text: '最后一步。把要转身的角放在右手前面，唱转身歌，唱到黄色朝上。再转楼上，换下一个。' }, { text: '中间下面会乱，这是对的。千万不要转整个魔方。' }],
      demos: [
        { title: '两个角挨着', moves: "@twist*2 | U | @twist*4 | U'", say: ['第一个角，唱两遍，黄色朝上。', '只转楼上，换下一个角。', '唱四遍，黄色朝上，下面也回来了。', '最后把楼上转回来。'], done: '全家都回家了！' },
        { title: '两个角斜对着', moves: '@twist*2 | U2 | @twist*4 | U2', say: ['第一个角，唱两遍。', '下一个角在对面，楼上转两下。', '唱四遍。', '楼上再转两下。'], done: '三阶还原了。' },
      ],
      tasks: [{ kind: 'solve', ask: '让最后几个角转身', from: 7, to: 7, count: 2, tip: '黄色朝上才换下一个，换的时候只转楼上' }],
      ask: ['中间下面乱了，要不要停下来修？', '不要。把每个角都转到黄色朝上，下面自己就回来了。'],
      real: '真的三阶做最后一步时，请大人在旁边帮忙数遍数。',
    },
    {
      title: '三阶，从头做到尾', puzzle: 'cube3',
      talks: [{ text: '八步：小花，十字，宝宝，爸爸，楼顶十字，对颜色，换座位，转身。' }],
      demos: [{ title: '楼顶四步连起来', moves: "@flower | @fish | U | @swap | @twist*2 | U | @twist*4 | U'", say: ['一条线，开花歌唱一遍。', '对上的边放在后边和右边，小鱼歌。', '楼上转一下，四条边都对上。', '坐对的角在右手前面，换座歌。', '第一个角转身，两遍。', '换下一个角。', '四遍。', '转回来。'], done: '三阶还原了。' }],
      tasks: [{ kind: 'solve', ask: '三阶乱了，从小花开始', from: 0, to: 7, count: 1, tip: '每做完一步，先看一看，再做下一步' }],
      ask: ['八步的名字是什么？', '小花，十字，宝宝，爸爸，楼顶十字，对颜色，换座位，转身。'],
      real: '真的三阶做一遍。卡住了就回来看那一课。',
    },
    {
      title: '把提示一条一条拿掉', puzzle: 'cube3',
      talks: [{ text: '把八步写在纸上。每天做三次，做到不用看的一步就划掉。八步都划掉，就全记住了。' }],
      demos: [],
      tasks: [
        { kind: 'quiz', ask: '前两层做好以后，先做什么', options: ['楼顶十字', '角落换座位', '角落转身'], answer: 0, why: '先有黄色十字，再对颜色，最后才管角。' },
        { kind: 'quiz', ask: '这时候该唱哪首歌', todo: '@swap', options: ['小鱼歌', '换座歌', '转身歌'], answer: 1, why: '十字已经对好，角坐错了座位，用换座歌。' },
        { kind: 'quiz', ask: '这时候该唱哪首歌', todo: "@twist*2 | U | @twist*4 | U'", options: ['开花歌', '换座歌', '转身歌'], answer: 2, why: '座位都对了，只有角没转身，用转身歌。' },
        { kind: 'solve', ask: '不看提示，还原一次', from: 0, to: 7, count: 1, tip: '实在想不起来再点提示' },
      ],
      ask: ['哪一步还要看提示？', '就从那一步开始，单独练五遍。'],
      real: '纸条贴在桌上，每天划掉一步。',
    },
    {
      title: '开始计时', puzzle: 'cube3',
      talks: [
        { text: '会了以后，用真魔方计时。先照着打乱公式转乱，看好了再开始。' },
        { text: '比赛算五次：去掉最快的一次和最慢的一次，剩下三次算平均。' },
      ],
      demos: [],
      tasks: [{ kind: 'timer', ask: '拿真魔方做五次', goal: 180, five: true }],
      ask: ['为什么要去掉最快和最慢？', '这样一次特别好或者特别坏，都不会影响平均。'],
      real: '每天计时五次，把平均成绩写在日历上。180 秒以内，就是全国赛三等奖的标准。',
    },
  ]),
  exam: { ask: '不看提示还原一次，再用真魔方做五次，平均 180 秒以内', puzzle: 'cube3', tasks: [{ kind: 'solve', ask: '不看提示，还原三阶', from: 0, to: 7, count: 1 }, { kind: 'timer', ask: '拿真魔方做五次', goal: 180, five: true }] },
};
