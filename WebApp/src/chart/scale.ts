// One axis model shared by every chart style: it turns minutes into a 0..1 fraction of the plot height.
// "smart" skip-counts normally (10, 20, 30...) and squeezes far-out outliers into a short zone above a
// visible break, so one very high total doesn't flatten everyone else.

export type ScaleMode = 'smart' | 'linear' | 'log';
export type Tick = { value: number; frac: number; label: string };
export type Scale = {
  mode: ScaleMode;
  top: number; // minutes at the top of the axis
  f: (minutes: number) => number; // minutes -> 0..1
  ticks: Tick[];
  // Present when outliers were squeezed: the band (as axis fractions) to draw the break marker in
  brk?: { from: number; to: number; cap: number };
};

const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];
const niceStep = (max: number, target = 5) => STEPS.find((s) => s >= max / target) ?? STEPS[STEPS.length - 1];
const ceilTo = (v: number, step: number) => Math.max(step, Math.ceil(v / step) * step);

function quantile(sorted: number[], q: number) {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function linearScale(max: number): Scale {
  const step = niceStep(Math.max(max, 10));
  const top = ceilTo(Math.max(max, 10), step);
  const ticks: Tick[] = [];
  for (let v = 0; v <= top; v += step) ticks.push({ value: v, frac: v / top, label: String(v) });
  return { mode: 'linear', top, f: (v) => Math.min(Math.max(v, 0) / top, 1), ticks };
}

function logScale(max: number): Scale {
  const marks = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
  const top = marks.find((m) => m >= max) ?? ceilTo(max, 1000);
  const denom = Math.log10(1 + top);
  const f = (v: number) => Math.min(Math.log10(1 + Math.max(v, 0)) / denom, 1);
  const ticks: Tick[] = [{ value: 0, frac: 0, label: '0' }, ...marks.filter((m) => m <= top).map((m) => ({ value: m, frac: f(m), label: String(m) }))];
  return { mode: 'log', top, f, ticks };
}

// Share of the axis for the normal zone, the break marker, and the squeezed zone
const LOW = 0.78;
const UPPER_START = 0.84;

export function makeScale(totals: number[], mode: ScaleMode = 'smart'): Scale {
  const max = Math.max(0, ...totals);
  if (mode === 'log') return logScale(max);
  if (mode === 'linear' || totals.length < 4) return { ...linearScale(max), mode };

  const sorted = [...totals].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const fence = q3 + 1.5 * (q3 - q1);
  const normal = sorted.filter((v) => v <= fence);
  const lowMax = normal.length ? normal[normal.length - 1] : max;
  if (lowMax >= max) return { ...linearScale(max), mode };

  const capStep = niceStep(Math.max(lowMax, 10));
  const cap = ceilTo(lowMax, capStep);
  const top = ceilTo(max, niceStep(max));
  // Only worth a break when it frees up real space: the outlier has to tower over the normal range
  if (top <= cap * 2.2) return { ...linearScale(max), mode };

  const f = (v: number) => {
    const x = Math.max(v, 0);
    return x <= cap ? (x / cap) * LOW : Math.min(UPPER_START + ((x - cap) / (top - cap)) * (1 - UPPER_START), 1);
  };
  const ticks: Tick[] = [];
  for (let v = 0; v <= cap; v += capStep) ticks.push({ value: v, frac: f(v), label: String(v) });
  ticks.push({ value: top, frac: 1, label: String(top) });
  return { mode: 'smart', top, f, ticks, brk: { from: LOW, to: UPPER_START, cap } };
}

// A bar's stacked parts as axis fractions: [bottom, top] pairs, so heights stay true under any scale
export function stackSpans(scale: Scale, parts: number[]) {
  let acc = 0;
  return parts.map((p) => {
    const bottom = scale.f(acc);
    acc += p;
    return { bottom, top: scale.f(acc), height: scale.f(acc) - bottom };
  });
}

// True when a bar of this height reaches into or past the break, so its true value needs a label
export const crossesBreak = (scale: Scale, total: number) => !!scale.brk && total > scale.brk.cap;
