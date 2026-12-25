/** 魔方图鉴：14 类。加新魔方时，在这里添一行就行。 */
export interface Family {
  id: string; name: string;
  /** 孩子能懂的叫法 */
  kid: string;
  pic: string;
  items: readonly string[];
  /** 从几岁开始玩 */
  age: string;
  /** 这一类里现在能玩的课 */
  play?: readonly string[];
  /** 点一点就能转的：名字对应哪一种魔方 */
  toys?: Readonly<Record<string, string>>;
}
export const FAMILIES: readonly Family[] = [
  { id: 'cubes', name: '正阶', kid: '方方正正的一家', pic: 'cubes', age: '一阶 3 岁，二阶和三阶 7 岁，其余 10 岁', items: ['一阶', '二阶', '三阶', '四阶', '五阶', '六阶', '七阶', '八阶以上'], play: ['block'], toys: { 二阶: 'cube2', 三阶: 'cube3', 四阶: 'cube4', 五阶: 'cube5' } },
  { id: 'cuboids', name: '长方体', kid: '高高扁扁的一家', pic: 'cuboids', age: '双层塔和四块饼 3 岁，1×2×3 从 5 岁，其余 7 岁', items: ['双层塔 1×1×2', '四块饼 1×2×2', '1×2×3', '1×3×3', '2×2×3', '2×2×4', '2×3×3', '3×3×4 以上'], play: ['tower', 'pie'], toys: { '1×2×3': 'brick', '1×3×3': 'floppy', '2×2×3': 'tower3', '2×2×4': 'tower4', '2×3×3': 'domino' } },
  { id: 'food', name: '食物和分层', kid: '好吃的一家', pic: 'food', age: '小汉堡 3 岁，其余 5 岁', items: ['小汉堡', '汉堡魔方', '三明治魔方', '布丁魔方', '火山魔方', '苹果魔方'], play: ['burger'], toys: { 汉堡魔方: 'burger3' } },
  { id: 'towers', name: '魔塔和金字塔', kid: '尖尖的一家', pic: 'towers', age: '圆珠魔塔和转角魔塔 5 岁，金字塔 7 岁，其余 10 岁', items: ['圆珠魔塔', '转角魔塔', '二重奏', '二阶魔塔', '金字塔', '四阶以上金字塔', '粽子魔方'], toys: { 圆珠魔塔: 'bead', 金字塔: 'pyraminx' } },
  { id: 'corners', name: '转角类', kid: '爱转角角的一家', pic: 'corners', age: '枫叶 5 岁，其余 10 岁', items: ['枫叶魔方', '斜转魔方', '恐龙魔方', 'Redi', 'Rex'], toys: { 枫叶魔方: 'ivy', 斜转魔方: 'skewb' } },
  { id: 'edges', name: '转棱类', kid: '爱转边边的一家', pic: 'edges', age: '10 岁以上', items: ['直升机魔方', '曲面直升机魔方'] },
  { id: 'dodeca', name: '十二面体', kid: '像小皮球的一家', pic: 'dodeca', age: '10 岁以上', items: ['二阶五魔方', '五魔方', '更高阶五魔方', '水晶五魔方'], toys: { 五魔方: 'megaminx' } },
  { id: 'gems', name: '八面体和二十面体', kid: '像宝石的一家', pic: 'gems', age: '10 岁以上', items: ['钻石魔方', '三阶八面体', '二十面体魔方'] },
  { id: 'shifters', name: '会变形的', kid: '会变样子的一家', pic: 'shifters', age: '镜面 7 岁，其余 10 岁', items: ['镜面魔方', '风火轮', '移棱魔方', '鬼魔', 'SQ1'], toys: { 镜面魔方: 'mirror', SQ1: 'square1' } },
  { id: 'special', name: '特殊结构', kid: '肚子里有机关的一家', pic: 'special', age: '10 岁以上', items: ['齿轮魔方', '空心魔方', '连体魔方', '捆绑魔方', '疯狂魔方'] },
  { id: 'pictures', name: '图案和数字', kid: '身上有画的一家', pic: 'pictures', age: '7 岁以上', items: ['拼图魔方', '数独魔方', '日历魔方', '盲文魔方'] },
  { id: 'beads', name: '滚珠类', kid: '珠子会跑的一家', pic: 'beads', age: '先看图，10 岁以上再玩', items: ['魔豆魔方', '汉堡魔豆', '巴比伦塔', '匈牙利环', '魔球'] },
  { id: 'folding', name: '折叠和机械', kid: '会折来折去的一家', pic: 'folding', age: '魔尺 5 岁，其余 10 岁', items: ['魔尺', '魔表', '魔板', '百变磁力魔方'] },
  { id: 'virtual', name: '电子和虚拟', kid: '会发光的一家', pic: 'virtual', age: '先看图', items: ['智能魔方', '四维魔方'] },
];
