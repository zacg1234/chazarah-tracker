import { stackSpans, type Scale } from './scale';
import { assignLooks, type Row } from './types';

const pct = (v: number) => `${v * 100}%`;

// Competitive grand-prix board: a lane per person, an icon at the head of their trail, leaders on the podium.
// Nobody is marked as last or behind: the pink stretch just shows what is still to cover to reach the pace line.
export default function RaceChart({ rows, scale }: { rows: Row[]; scale: Scale }) {
  const sorted = [...rows].sort((a, b) => b.learnedTotal - a.learnedTotal || a.initials.localeCompare(b.initials));
  const looks = assignLooks(rows.map((r) => r.initials));
  const brk = scale.brk;
  return (
    <div className="rc">
      <div className="rc-sub">🏁 Chazarah Grand Prix</div>
      <div className="rc-legend">
        <span><i className="sw-learned" />Learned</span>
        <span><i className="sw-extra" />Ahead of pace</span>
        <span><i className="sw-owed" />To the pace line</span>
        <span><i className="sw-pace" />Pace (owed so far)</span>
      </div>
      <div className="rc-board">
        <div className="rc-lane rc-axis">
          <span /><span />
          <div className="rc-rail">
            {scale.ticks.map((t) => <span key={t.value} style={{ left: pct(t.frac) }}>{t.label}</span>)}
            {brk && <span className="rc-bolt" style={{ left: pct((brk.from + brk.to) / 2) }}>⚡</span>}
          </div>
          <span />
        </div>
        {sorted.map((r, i) => {
          const look = looks.get(r.initials)!;
          const [a, b, c] = stackSpans(scale, [r.learned, r.extra, r.owed]);
          const rank = i + 1;
          return (
            <div key={r.initials} className={`rc-lane${rank === 1 ? ' lead' : ''}`}>
              <span className={`rc-rank r${rank <= 3 ? rank : 'x'}`}>{rank}</span>
              <span className="rc-name">{r.initials}</span>
              <div className="rc-track">
                <div className="rc-rail">
                  {scale.ticks.map((t) => <i key={t.value} className="rc-tick" style={{ left: pct(t.frac) }} />)}
                  {a.height > 0 && <div className="rc-seg learned" style={{ left: pct(a.bottom), width: pct(a.height) }} />}
                  {b.height > 0 && <div className="rc-seg extra" style={{ left: pct(b.bottom), width: pct(b.height) }} />}
                  {c.height > 0 && <div className="rc-seg owed" style={{ left: pct(c.bottom), width: pct(c.height) }} />}
                  <i className="rc-pace" style={{ left: pct(scale.f(r.target)) }} />
                  {brk && <div className="rc-break" style={{ left: pct(brk.from), width: pct(brk.to - brk.from) }} />}
                  <span className="rc-car" style={{ left: pct(scale.f(r.learnedTotal)), borderColor: look.color }}>
                    {rank === 1 && <b className="rc-crown">👑</b>}
                    {look.icon}
                  </span>
                </div>
                <i className="rc-finish" />
              </div>
              <span className="rc-val">{r.learnedTotal}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
