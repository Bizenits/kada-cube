import type { Stage } from '../stage/stage.ts';

/** 还没拍好时放一张透明的小图，占着位置 */
export const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** 把一张魔方照片放到网页上。显卡刚开始干活时偶尔交白卷，那就过一会儿再拍，不留空图 */
export function paste(stage: Stage, to: HTMLImageElement, live: () => boolean, ...what: Parameters<Stage['photo']>) { again(stage, to, live, 250, what); }
function again(stage: Stage, to: HTMLImageElement, live: () => boolean, wait: number, what: Parameters<Stage['photo']>) {
  const pic = stage.photo(...what); to.src = pic ?? EMPTY;
  if (!pic) setTimeout(() => { if (live()) again(stage, to, live, Math.min(1000, wait * 1.3), what); }, wait);
}
