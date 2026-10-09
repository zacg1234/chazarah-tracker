// One person's bar. learned = minutes counted toward what's owed so far, extra = minutes beyond it,
// owed = minutes still owed. learnedTotal = learned + extra; target = learned + owed (what's owed so far).
export type Row = { initials: string; learned: number; extra: number; owed: number; learnedTotal: number; target: number; total: number };

export type ChartStyle = 'classic' | 'modern' | 'race';

export const COLORS = { learned: '#4f83e8', extra: '#93c47d', owed: '#ecc9c9' };

// Each person keeps the same icon and color on every load: picked from their initials (not their rank),
// with collisions resolved in alphabetical order so two people never share one while there are spares.
const LOOKS = [
  { icon: '🏎️', color: '#4f83e8' }, { icon: '🚀', color: '#e8734f' }, { icon: '🐎', color: '#7a5af8' },
  { icon: '🚲', color: '#12b886' }, { icon: '🛵', color: '#f59f00' }, { icon: '🚁', color: '#e64980' },
  { icon: '🐆', color: '#0ca5c9' }, { icon: '🦅', color: '#82c91e' }, { icon: '🏍️', color: '#fa5252' },
  { icon: '🚂', color: '#5c7cfa' }, { icon: '🛩️', color: '#20c997' }, { icon: '⛵', color: '#fd7e14' },
];

const hash = (s: string) => [...s].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5381);

export function assignLooks(initials: string[]) {
  const looks = new Map<string, { icon: string; color: string }>();
  const used = new Set<number>();
  for (const name of [...new Set(initials)].sort()) {
    let i = hash(name) % LOOKS.length;
    if (used.size < LOOKS.length) while (used.has(i)) i = (i + 1) % LOOKS.length;
    used.add(i);
    looks.set(name, LOOKS[i]);
  }
  return looks;
}
