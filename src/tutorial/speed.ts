/** 提速用的公式。小写 r 写成 Rw（右边两层一起转） */
export interface Alg { name: string; moves: string }
const w = (m: string) => m.replace(/\b([rlfdu])(?=[\d'\s]|$)/g, x => `${x.toUpperCase()}w`);
const list = (rows: readonly (readonly [string, string])[]): Alg[] => rows.map(([name, moves]) => ({ name, moves: w(moves) }));

/** 楼顶变黄，先十字 */
export const CROSS = list([['一条线', "F R U R' U' F'"], ['一个弯', "f R U R' U' f'"], ['一个点', "F R U R' U' F' | f R U R' U' f'"]]);
/** 楼顶变黄，再角落：七种 */
export const CORNERS = list([
  ['小鱼一', "R U R' U R U2 R'"], ['小鱼二', "R U2 R' U' R U' R'"], ['十字形', "R U R' U R U' R' U R U2 R'"], ['两只眼睛朝左', "R U2 R2 U' R2 U' R2 U2 R"],
  ['一对大灯', "R2 D R' U2 R D' R' U2 R'"], ['小汽车', "r U R' U' r' F R F'"], ['蝴蝶结', "F' r U R' U' r' F R"],
]);
/** 楼顶归位，先角：两种 */
export const SEAT = list([['两个相邻的角换', "R U R' U' R' F R2 U' R' U' R U R' F'"], ['两个斜对的角换', "F R U' R' U' R U R' F' R U R' U' R' F R F'"]]);
/** 楼顶归位，再棱：四种 */
export const EDGES = list([['三条棱顺着换', "R2 U R U R' U' R' U' R' U R'"], ['三条棱倒着换', "R U' R U R U R U' R' U' R2"], ['前后换，左右换', 'M2 U M2 U2 M2 U M2'], ['挨着的两两换', "M' U M2 U M2 U M' U2 M2"]]);
/** 二十一条里，只换角的三条 */
export const PLL_CORNERS = list([['Aa', "x R' U R' D2 R U' R' D2 R2 x'"], ['Ab', "x R2 D2 R U R' D2 R U' R x'"], ['E', "x' R U' R' D R U R' D' R U R' D R U' R' D' x"]]);
/** 角和棱一起换，先学最常见的 */
export const PLL_COMMON = list([
  ['T', SEAT[0].moves], ['Y', SEAT[1].moves], ['Ja', "R' U L' U2 R U' R' U2 R L"], ['Jb', "R U R' F' R U R' U' R' F R2 U' R'"],
  ['Ra', "R U' R' U' R U R D R' U' R D' R' U2 R'"], ['Rb', "R2 F R U R U' R' F' R U2 R' U2 R"], ['F', "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"],
]);
export const PLL_REST = list([
  ['Ga', "R2 U R' U R' U' R U' R2 D U' R' U R D'"], ['Gb', "R' U' R U D' R2 U R' U R U' R U' R2 D"], ['Gc', "R2 U' R U' R U R' U R2 D' U R U' R' D"], ['Gd', "R U R' U' D R2 U' R U' R' U R' U R2 D'"],
  ['V', "R' U R' U' y R' F' R2 U' R' U R' F R F y'"], ['Na', "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"], ['Nb', "R' U R U' R' F' U' F R U R' F R' F' R U' R"],
]);
export const PLL = [...EDGES.map((a, i) => ({ ...a, name: ['Ub', 'Ua', 'H', 'Z'][i] })), ...PLL_CORNERS, ...PLL_COMMON, ...PLL_REST];
/** 楼顶一次变黄：57 种，按形状分组 */
export const OLL_GROUPS: readonly { name: string; algs: readonly Alg[] }[] = ([
  ['十字已经好了', [[21, "R U2 R' U' R U R' U' R U' R'"], [22, "R U2 R2 U' R2 U' R2 U2 R"], [23, "R2 D' R U2 R' D R U2 R"], [24, "r U R' U' r' F R F'"], [25, "F' r U R' U' r' F R"], [26, "R U2 R' U' R U' R'"], [27, "R U R' U R U2 R'"]]],
  ['四个角已经好了', [[28, "r U R' U' r' R U R U' R'"], [57, "R U R' U' M' U R U' r'"]]],
  ['T 形', [[33, "R U R' U' R' F R F'"], [45, "F R U R' U' F'"]]],
  ['方块形', [[5, "l' U2 L U L' U l"], [6, "r U2 R' U' R U' r'"]]],
  ['C 形', [[34, "R U R2 U' R' F R U R U' F'"], [46, "R' U' R' F R F' U R"]]],
  ['W 形', [[36, "L' U' L U' L' U L U L F' L' F"], [38, "R U R' U R U' R' U' R' F R F'"]]],
  ['P 形', [[31, "R' U' F U R U' R' F' R"], [32, "L U F' U' L' U L F L'"], [43, "F' U' L' U L F"], [44, "F U R U' R' F'"]]],
  ['鱼形', [[9, "R U R' U' R' F R2 U R' U' F'"], [10, "R U R' U R' F R F' R U2 R'"], [35, "R U2 R2 F R F' R U2 R'"], [37, "F R' F' R U R U' R'"]]],
  ['闪电形', [[7, "r U R' U R U2 r'"], [8, "l' U' L U' L' U2 l"], [11, "r U R' U R' F R F' R U2 r'"], [12, "M' R' U' R U' R' U2 R U' R r'"], [39, "L F' L' U' L U F U' L'"], [40, "R' F R U R' U' F' U R"]]],
  ['L 形', [[47, "R' U' R' F R F' R' F R F' U R"], [48, "F R U R' U' R U R' U' F'"], [49, "r U' r2 U r2 U r2 U' r"], [50, "r' U r2 U' r2 U' r2 U r'"], [53, "l' U2 L U L' U' L U L' U l"], [54, "r U2 R' U' R U R' U' R U' r'"]]],
  ['骑士形', [[13, "F U R U' R2 F' R U R U' R'"], [14, "R' F R U R' F' R F U' F'"], [15, "l' U' l L' U' L U l' U l"], [16, "r U r' R U R' U' r U' r'"]]],
  ['怪形', [[29, "R U R' U' R U' R' F' U' F R U R'"], [30, "F R' F R2 U' R' U' R U R' F2"], [41, "R U R' U R U2 R' F R U R' U' F'"], [42, "R' U' R U' R' U2 R F R U R' U' F'"]]],
  ['一字形', [[51, "F U R U' R' U R U' R' F'"], [52, "R U R' U R U' B U' B' R'"], [55, "R' F R U R U' R2 F' R2 U' R' U R U R'"], [56, "r' U' r U' R' U R U' R' U R r' U r"]]],
  ['只有一个点', [[1, "R U2 R2 F R F' U2 R' F R F'"], [2, "r U r' U2 r U2 R' U2 R U' r'"], [3, "r' R2 U R' U r U2 r' U M'"], [4, "M U' r U2 r' U' R U' R' M'"], [17, "F R' F' R2 r' U R U' R' U' M'"], [18, "r U R' U R U2 r2 U' R U' R' U2 r"], [19, "r' R U R U R' U' M' R' F R F'"], [20, "r U R' U' M2 U R U' R' U' M'"]]],
] as const).map(([name, rows]) => ({ name, algs: rows.map(([n, m]) => ({ name: String(n), moves: w(m) })) }));
export const OLL = OLL_GROUPS.flatMap(g => g.algs);
/** 一个宝宝和一个爸爸配成一对，送进右手前面的空位 */
export const PAIRS_READY = list([['隔开一格，从右边进', "R U R'"], ['隔开一格，从前面进', "F' U' F"], ['紧挨着，从右边进', "U R U' R'"], ['紧挨着，从前面进', "U' F' U F"]]);
export const PAIRS_MAKE = list([
  ['宝宝白色朝右，爸爸在旁边', "U' R U' R' U | R U R'"], ['宝宝白色朝上', "R U2 R' U' | R U R'"], ['爸爸已经在空位里', "U' R U2 R' U | R U R'"], ['两个离得远', "R U' R' U | F' U' F"], ['宝宝已经在空位里', "U R U' R' U' | F' U F"],
]);
