/** 讲给孩子听的话：儿歌、每一步怎么说、怎么写记号 */
export const SONGS: Readonly<Record<string, { name: string; lines?: readonly string[] }>> = {
  up: { name: '上楼歌', lines: ['上楼', '滑过去', '下楼', '滑回来'] },
  back: { name: '上楼歌倒着唱', lines: ['滑过去', '上楼', '滑回来', '下楼'] },
  pairs: { name: '上楼歌，两个角轮流转', lines: ['这个角转过去', '那个角转过去', '这个角转回来', '那个角转回来'] },
  lift: { name: '上楼歌的前三句', lines: ['上楼', '滑过去', '下楼'] },
  fill: { name: '夹心歌', lines: ['上楼', '前面倒着转', '滑回来', '下楼', '前面转回来'] },
  right: { name: '从右边进', lines: ['让开', '滑进去', '关上门'] }, left: { name: '从左边进', lines: ['让开', '滑进去', '关上门'] },
  round: { name: '换一换' }, flip: { name: '翻一翻' },
  swap: { name: '换座歌' }, twist: { name: '转身歌', lines: ['下楼', '一楼滑出去', '上楼', '一楼滑回来'] },
  dadR: { name: '往右送' }, dadL: { name: '往左送' }, flower: { name: '开花歌' }, fish: { name: '小鱼歌' },
  sledge: { name: '四步公式' }, lend: { name: '借、转、还' }, pair: { name: '合棱公式' }, pair2: { name: '合棱公式二' },
  parity1: { name: '特殊公式：翻一条棱' }, parity2: { name: '特殊公式：换两条棱' }, door: { name: '让开，放进去，合上' }, hug: { name: '让开，放进去，合上，转回来' },
  edges: { name: '小块分上下' }, corners: { name: '大块换位' }, both: { name: '上下都换' }, three: { name: '三个小块换' }, two: { name: '上下各换两个' }, last: { name: '只剩两个时' }, belt: { name: '中间翻正' },
};
const STEP: Readonly<Record<string, string>> = {
  U: '楼上滑过去', "U'": '楼上滑回来', U2: '楼上转两下', D: '一楼滑回来', "D'": '一楼滑出去', D2: '一楼转两下', R: '右边上楼', "R'": '右边下楼', R2: '右边翻两下',
  L: '左边下楼', "L'": '左边上楼', L2: '左边翻两下', F: '前面顺着转', "F'": '前面倒着转', F2: '前面翻两下', B: '后面顺着转', "B'": '后面倒着转', B2: '后面翻两下',
  y: '整个转过来', "y'": '整个转过去', y2: '整个转到后面', x: '整个往后倒', "x'": '整个往前倒', x2: '上下翻过来', z: '整个往右倒', "z'": '整个往左倒', z2: '倒过来',
};
const FACE: Readonly<Record<string, string>> = { U: '上面', D: '下面', F: '前面', B: '后面', R: '右边', L: '左边' };
/** 这一下怎么说 */
export function stepWord(puzzle: string, id: string): string {
  if (puzzle === 'tower' || puzzle === 'burger') { if (id[0] === 'U') return id.endsWith('2') ? '楼上转两下' : id.endsWith("'") ? '楼上往回转' : '楼上转一下'; if (id === 'R2') return '旁边翻过去'; }
  if (puzzle === 'pie') return ({ U: '楼上翻一翻', R: '旁边翻一翻' } as Record<string, string>)[id] ?? '转过来';
  if (puzzle === 'brick') return ({ U: '楼上翻', D: '楼下翻', R: '旁边翻' } as Record<string, string>)[id] ?? '转过来';
  if (puzzle === 'ivy') return ({ R: '右上角', L: '左下角', U: '后面上角', B: '后面下角' } as Record<string, string>)[id[0]] + (id.endsWith("'") ? '往回转' : '转过去');
  if (puzzle === 'bead' && 'LB'.includes(id[0])) return (id[0] === 'L' ? '左边' : '后面') + (id.endsWith("'") ? '往回转' : '转过去');
  if (puzzle === 'pyraminx') {
    const hat = ({ u: '上面', l: '左边', r: '右边', b: '后面' } as Record<string, string>)[id[0]];
    if (hat) return `${hat}的帽子${id.endsWith("'") ? '倒着转' : '顺着转'}`;
    if (/^[LB]/.test(id)) return (id[0] === 'L' ? (id.endsWith("'") ? '左边上楼' : '左边下楼') : `后面${id.endsWith("'") ? '倒着转' : '顺着转'}`);
  }
  if (puzzle === 'megaminx' || puzzle === 'skewb') return ''; 
  if (puzzle === 'square1') return id === '/' ? '翻右半边' : `${id[0] === 'U' ? '上层' : '下层'}转`;
  const wide = /^([UDFBRL])w(.*)$/.exec(id);
  if (wide) return `${FACE[wide[1]]}两层一起${wide[2] === "'" ? '倒着转' : wide[2] === '2' ? '转两下' : '转'}`;
  if (/^M/.test(id)) return `中间一层${id.endsWith('2') ? '转两下' : id.endsWith("'") ? '往上推' : '往下拉'}`;
  return STEP[id] ?? '';
}
/** 转错时，告诉孩子刚才动的是哪里 */
export function partWord(puzzle: string, id: string): string {
  if (/^[xyz]/.test(id)) return '整个魔方';
  if (puzzle === 'ivy') return stepWord(puzzle, id).replace(/转过去|往回转/, '');
  if (puzzle === 'pyraminx' && /^[ulrb]/.test(id)) return '小帽子';
  if (['tower', 'burger', 'pie', 'brick'].includes(puzzle)) return ({ U: '楼上', D: '楼下', R: '旁边' } as Record<string, string>)[id[0]];
  if (puzzle === 'square1') return id === '/' ? '右半边' : id[0] === 'U' ? '上层' : '下层';
  if (puzzle === 'skewb' || puzzle === 'megaminx') return `“${notation(puzzle, id).replace(/[′2]+$/, '')}”这一块`;
  if (/^M/.test(id)) return '中间一层';
  return ({ U: '楼上', D: '一楼', R: '右边', L: '左边', F: '前面', B: '后面' } as Record<string, string>)[id[0].toUpperCase()] + (/w/.test(id) ? '两层' : '');
}
/** 写在纸上的记号 */
export function notation(puzzle: string, id: string): string {
  if (puzzle === 'square1') { const m = /^([UD])(\d+)$/.exec(id); if (m) { const n = Number(m[2]) > 6 ? Number(m[2]) - 12 : Number(m[2]); return m[1] === 'U' ? `(${n},0)` : `(0,${n})`; } return '/'; }
  if (puzzle === 'skewb') { const c = ({ F: 'UFR', r: 'UBR', l: 'UFL', f: 'DFR', U: 'UBL', L: 'DFL', R: 'DBR', B: 'DBL' } as Record<string, string>)[id[0]]; if (c) return c + (id.endsWith("'") ? '′' : ''); }
  return id.replace(/'/g, '′');
}
/** 不想用“妈妈、宝宝”时，可以换成小动物 */
const KIN: readonly [RegExp, string][] = [[/爷爷奶奶/g, '小猫'], [/妈妈/g, '小兔'], [/宝宝/g, '小鸡'], [/爸爸/g, '小熊'], [/家人/g, '小伙伴'], [/全家/g, '大家']];
export const kin = (text: string, animals: boolean) => (animals ? KIN.reduce((t, [a, b]) => t.replace(a, b), text) : text);
