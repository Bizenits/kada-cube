/** 每种魔方从哪个角度看（左右、上下，单位是度） */
export const VIEWS: Readonly<Record<string, { yaw: number; pitch: number }>> = {
  block: { yaw: -32, pitch: 24 }, tower: { yaw: -36, pitch: 20 }, pie: { yaw: -20, pitch: 12 }, burger: { yaw: -34, pitch: 24 },
  brick: { yaw: -24, pitch: 16 }, bead: { yaw: -44, pitch: 14 }, ivy: { yaw: -32, pitch: 26 }, burger3: { yaw: -34, pitch: 24 },
  pyraminx: { yaw: -44, pitch: 14 }, cube2: { yaw: -34, pitch: 27 }, fast3: { yaw: -34, pitch: 27 }, cube3: { yaw: -34, pitch: 27 }, mirror: { yaw: -34, pitch: 27 },
  skewb: { yaw: -36, pitch: 28 }, cube4: { yaw: -34, pitch: 27 }, cube5: { yaw: -34, pitch: 27 }, megaminx: { yaw: 0, pitch: 24 }, square1: { yaw: -24, pitch: 30 },
  floppy: { yaw: -24, pitch: 16 }, tower3: { yaw: -34, pitch: 24 }, tower4: { yaw: -34, pitch: 22 }, domino: { yaw: -34, pitch: 30 },
};
