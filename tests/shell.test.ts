// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LESSONS } from '../src/tutorial/levels/index.ts';
import { findShell } from '../src/ui/shell.ts';
import { open } from './desk.ts';

beforeEach(() => { localStorage.clear(); document.documentElement.className = ''; });
const fake = (more: object) => ({ document, ...more }) as unknown as Window;

describe('应用的外壳', () => {
  it('在网页里打开，没有外壳', () => { expect(findShell(fake({}))).toBeNull(); expect(document.documentElement.className).toBe(''); });
  it('安卓：读出存过的进度，说完才接着走', async () => {
    const said: unknown[][] = [], w = fake({ KadaAndroid: { load: () => '{"last":"2-1"}', hasVoice: () => false, speak: (...a: unknown[]) => said.push(a), hush() {}, save() {} } }), s = findShell(w)!;
    expect(s.name).toBe('android'); expect(s.saved).toContain('2-1'); expect(s.voice).toBe(false); w.kada!.voice(true); expect(s.voice).toBe(true);
    let over = false; const p = s.speak('你好', 0.8).then(() => { over = true; }); await Promise.resolve(); expect(said).toEqual([[1, '你好', 0.8]]); expect(over).toBe(false); w.kada!.spoken(1); await p; expect(over).toBe(true);
    const q = s.speak('一', 1); s.hush(); await q;
  });
  it('苹果：把要做的事一件一件告诉外壳', () => { const got: unknown[] = [], s = findShell(fake({ __kadaSaved: '{}', webkit: { messageHandlers: { kada: { postMessage: (m: unknown) => got.push(m) } } } }))!; s.save('x'); s.awake(true); s.buzz(); expect(s.name).toBe('ios'); expect(got).toEqual([['save', 'x'], ['awake', true], ['buzz']]); });
  it('刘海占掉的地方传给样式', () => { const w = fake({ KadaAndroid: { load: () => '', hasVoice: () => true } }); findShell(w); w.kada!.edges(24, 0, 12, 0); expect(document.documentElement.style.getPropertyValue('--t')).toBe('24px'); expect(document.documentElement.style.getPropertyValue('--b')).toBe('12px'); document.documentElement.removeAttribute('style'); });
});
describe('放下再回来', () => {
  it('一课没学完就关掉，接着上会回到那一页；从课程表点开是从头', () => {
    const a = open(); a.click('.start [data-level="5"]'); a.click('.lessons [data-lesson="5-2"]'); a.click('[data-do=next]'); a.click('[data-do=next]'); expect(a.player().at).toBe(2);
    const b = open(); expect(b.q('.go')!.dataset.lesson).toBe('5-2'); b.click('.go'); expect(b.player().at).toBe(2); b.click('[data-do=close]'); b.click('.lessons [data-lesson="5-2"]'); expect(b.player().at).toBe(0);
  });
  it('退到后台：示范停下，计时不算', () => {
    vi.useFakeTimers(); vi.advanceTimersByTime(50); const r = open(); r.app.learn(LESSONS.find(l => l.id === '5-2')!); const p = r.player(); p.go(p.course.slides.findIndex((s: any) => s.kind === 'demo')); r.click('[data-do=play]'); expect(p.demo.playing).toBe(true);
    p.rest(); expect(p.demo.playing).toBe(false); p.rest(); expect(p.demo.playing).toBe(false);
    // 示范刚自己开始：手指碰到按钮不算停，退到后台一定停
    p.go(p.at); p.auto = true; r.click('[data-do=play]'); expect(p.demo.playing).toBe(true); p.began = performance.now(); r.click('[data-do=play]'); expect(p.demo.playing).toBe(true); p.rest(); expect(p.demo.playing).toBe(false);
    r.app.learn(LESSONS.find(l => l.id === '6-14')!); const q = r.player(); q.go(q.course.slides.findIndex((s: any) => s.task?.kind === 'timer')); r.click('[data-do=time]'); expect(q.timer.running).toBe(true); q.rest(); expect(q.timer.running).toBe(false); expect(q.timer.times.length).toBe(0); vi.useRealTimers();
  });
});

describe('横着拿和竖着拿', () => {
  it('转过屏幕，排版跟着换', () => {
    const { app } = open(); void app; const is = () => document.documentElement.classList.contains('tall'), turn = (w: number, h: number) => { vi.stubGlobal('innerWidth', w); vi.stubGlobal('innerHeight', h); dispatchEvent(new Event('resize')); };
    turn(800, 1280); expect(is()).toBe(true); turn(1280, 800); expect(is()).toBe(false);
  });
});

describe('显卡交白卷', () => {
  it('参考图没画出来，过一会儿再画；离开了就不画', () => {
    vi.useFakeTimers(); const r = open(), desk = r.desk, real = desk.photo.bind(desk); let blank = 3, asked = 0;
    desk.photo = ((id: string, s: readonly number[] | null) => { asked++; return blank-- > 0 ? null : real(id, s); }) as never;
    r.app.learn(LESSONS.find(l => l.id === '1-4')!); const p = r.player(); p.go(p.course.slides.findIndex((s: any) => s.kind === 'follow'));
    expect(asked).toBe(1); vi.advanceTimersByTime(1000); expect(asked).toBe(4); expect(desk.photos.length).toBeGreaterThan(0); vi.advanceTimersByTime(1000); expect(asked).toBe(4);
    blank = 99; p.go(p.at - 1); const n = asked; p.go(p.at + 1); expect(asked).toBe(n + 1); r.app.show('home'); vi.advanceTimersByTime(2000); expect(asked).toBe(n + 1); vi.useRealTimers();
  });
});

it('有一帧画坏了，下一帧照样来', () => {
  const r = open(); let next: ((n: number) => void) | null = null; vi.stubGlobal('requestAnimationFrame', (f: (n: number) => void) => { next = f; return 1; }); const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  r.app.start(); const real = r.app.frame.bind(r.app); let frames = 0; r.app.frame = ((ms: number) => { if (++frames === 2) throw new Error('显卡没了'); real(ms); }) as never;
  for (let t = 1; t <= 4; t++) { const f = next!; next = null; f(t * 16); expect(next).not.toBeNull(); } expect(frames).toBe(4); expect(quiet).toHaveBeenCalledTimes(1);
});
