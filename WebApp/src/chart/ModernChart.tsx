import { crossesBreak, stackSpans, type Scale } from './scale';
import type { Row } from './types';

// Clean, current look: rounded gradient bars, light gridlines, the real minutes above every bar
export default function ModernChart({ rows, scale }: { rows: Row[]; scale: Scale }) {
  const sorted = [...rows].sort((a, b) => b.learnedTotal - a.learnedTotal || a.initials.localeCompare(b.initials));
  const brk = scale.brk;
  return (
    <div className="mc">
      <div className="mc-legend">
        <span><i className="sw-learned" />Learned</span>
        <span><i className="sw-extra" />Ahead of obligation</span>
        <span><i className="sw-owed" />Still owed</span>
      </div>
      <div className="mc-plot">
        <div className="mc-axis">
          {scale.ticks.map((t) => <span key={t.value} style={{ bottom: `${t.frac * 100}%` }}>{t.label}</span>)}
          {brk && <span style={{ bottom: `${((brk.from + brk.to) / 2) * 100}%` }}>≈</span>}
        </div>
        <div className="mc-area">
          {scale.ticks.map((t) => <div key={t.value} className="mc-grid" style={{ bottom: `${t.frac * 100}%` }} />)}
          <div className="mc-bars">
            {sorted.map((r) => {
              const [a, b, c] = stackSpans(scale, [r.learned, r.extra, r.owed]);
              const topSeg = r.owed > 0 ? 'owed' : r.extra > 0 ? 'extra' : 'learned';
              const seg = (name: 'learned' | 'extra' | 'owed', s: { bottom: number; height: number }) =>
                s.height > 0 && <div className={`mc-seg ${name}${topSeg === name ? ' top' : ''}`} style={{ bottom: `${s.bottom * 100}%`, height: `${s.height * 100}%` }} />;
              return (
                <div key={r.initials} className="mc-col">
                  {seg('learned', a)}{seg('extra', b)}{seg('owed', c)}
                  <span className={`mc-val${crossesBreak(scale, r.total) ? ' big' : ''}`} style={{ bottom: `calc(${c.top * 100}% + 4px)` }}>{r.learnedTotal}</span>
                </div>
              );
            })}
          </div>
          {brk && <div className="mc-break" style={{ bottom: `${brk.from * 100}%`, height: `${(brk.to - brk.from) * 100}%` }} />}
        </div>
      </div>
      <div className="mc-x"><span className="mc-xpad" />{sorted.map((r) => <span key={r.initials}>{r.initials}</span>)}</div>
    </div>
  );
}
