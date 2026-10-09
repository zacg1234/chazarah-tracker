import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { crossesBreak, stackSpans, type Scale } from './scale';
import { COLORS, type Row } from './types';

export const CLASSIC_FONT = "'Comic Neue', 'Comic Sans MS', 'Chalkboard SE', cursive";
// Plot geometry (must match the chart's margins and axes below): the break band is laid over the plot as a plain div
const MARGIN = { top: 18, right: 24, left: 8, bottom: 8 };
const X_AXIS_H = 64;
const Y_AXIS_W = 56;
const H = 1000; // the chart is drawn in axis units (0..H) so any scale can feed recharts' stacked bars

const RotatedTick = ({ x, y, payload }: any) => (
  <text x={x} y={y + 8} textAnchor="end" transform={`rotate(-60 ${x} ${y + 8})`} fontFamily={CLASSIC_FONT} fontSize={14} fill="#222">
    {payload.value}
  </text>
);

// The original look (stacked blue / green / pink bars, rotated initials), now on the shared axis
export default function ClassicChart({ rows, scale }: { rows: Row[]; scale: Scale }) {
  const data = rows.map((r) => {
    const [a, b, c] = stackSpans(scale, [r.learned, r.extra, r.owed]);
    return { initials: r.initials, learned: a.height * H, extra: b.height * H, owed: c.height * H, tip: 1 };
  });
  const ticks = scale.ticks.map((t) => ({ v: t.frac * H, label: t.label }));
  const label = (v: number) => ticks.find((t) => Math.abs(t.v - v) < 1)?.label ?? '';

  const plotH = `(100% - ${MARGIN.top + MARGIN.bottom + X_AXIS_H}px)`;
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={MARGIN} barCategoryGap="22%">
        <CartesianGrid vertical={false} horizontal={false} />
        <XAxis dataKey="initials" interval={0} height={X_AXIS_H} tick={<RotatedTick />} axisLine={false} tickLine={false} />
        <YAxis
          domain={[0, H]}
          ticks={ticks.map((t) => t.v)}
          interval={0}
          tickFormatter={label}
          axisLine={{ stroke: '#222', strokeWidth: 1.5 }}
          tickLine={false}
          tick={{ fontFamily: CLASSIC_FONT, fontWeight: 700, fontSize: 14, fill: '#222' }}
          width={Y_AXIS_W}
        />
        <Bar dataKey="learned" stackId="a" fill={COLORS.learned} isAnimationActive={false} />
        <Bar dataKey="extra" stackId="a" fill={COLORS.extra} isAnimationActive={false} />
        <Bar dataKey="owed" stackId="a" fill={COLORS.owed} isAnimationActive={false} />
        {/* A squeezed bar can't be read off the axis, so it states its true minutes (on a 1-unit cap, since empty bars get no label) */}
        <Bar dataKey="tip" stackId="a" fill="transparent" isAnimationActive={false}>
          <LabelList
            dataKey="tip"
            content={(p: any) => {
              const r = rows[p.index];
              if (!r || !crossesBreak(scale, r.total)) return null;
              return <text x={p.x + p.width / 2} y={p.y - 6} textAnchor="middle" fontFamily={CLASSIC_FONT} fontWeight={700} fontSize={14} fill="#222">{r.learnedTotal}</text>;
            }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
    {scale.brk && (
      <div
        style={{
          position: 'absolute',
          left: MARGIN.left + Y_AXIS_W,
          right: MARGIN.right,
          top: `calc(${MARGIN.top}px + ${1 - scale.brk.to} * ${plotH})`,
          height: `calc(${scale.brk.to - scale.brk.from} * ${plotH})`,
          background: '#fffdfb',
          borderTop: '2px dashed #8a8a8a',
          borderBottom: '2px dashed #8a8a8a',
        }}
      />
    )}
    </div>
  );
}
