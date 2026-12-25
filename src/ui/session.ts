/** 这一次玩了多久。只在屏幕亮着、孩子在玩的时候计时。 */
export class Session {
  private used = 0;
  /** minutes 为 0 就是不限时 */
  constructor(public minutes: number) {}
  tick(ms: number) { this.used += Math.min(ms, 1000); }
  get over() { return this.minutes > 0 && this.used >= this.minutes * 60_000; }
  restart(minutes = this.minutes) { this.minutes = minutes; this.used = 0; }
}
