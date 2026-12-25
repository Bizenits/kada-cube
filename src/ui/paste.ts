import { PLAIN } from '../stage/polyscene.ts';
import type { Stage } from '../stage/stage.ts';

/** 把一张魔方照片贴到网页的小画布上。显卡刚开始干活时偶尔交白卷，那就过一会儿再拍，不留空图 */
export function paste(stage: Stage, to: HTMLCanvasElement, live: () => boolean, ...what: Parameters<Stage['photo']>) {
  const g = to.getContext('2d', PLAIN); if (!g) return;
  g.clearRect(0, 0, to.width, to.height);
  const pic = stage.photo(...what); if (pic) g.drawImage(pic, 0, 0); else setTimeout(() => { if (live()) paste(stage, to, live, ...what); }, 250);
}
