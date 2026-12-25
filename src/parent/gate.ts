/** 家长入口的算术题：孩子还算不出来，大人一眼就会 */
export interface Sum { text: string; answer: number; choices: number[] }
export function makeSum(rng: () => number = Math.random): Sum {
  const a = 6 + Math.floor(rng() * 4), b = 6 + Math.floor(rng() * 4), answer = a * b;
  const set = new Set([answer]);
  for (const d of [a, -b, 10, -10, 1]) if (set.size < 4) set.add(answer + d);
  const choices = [...set];
  for (let i = choices.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [choices[i], choices[j]] = [choices[j], choices[i]]; }
  return { text: `${a} × ${b} 等于几？`, answer, choices };
}
