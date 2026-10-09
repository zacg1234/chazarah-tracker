import { toPng } from 'html-to-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/services/supabaseClient';
import { getWeeksBetween } from '@/utils/obligationutil';
import { getQuartersForYear } from '@/utils/yearutils';
import ClassicChart, { CLASSIC_FONT } from '@/chart/ClassicChart';
import ModernChart from '@/chart/ModernChart';
import RaceChart from '@/chart/RaceChart';
import { makeScale, type ScaleMode } from '@/chart/scale';
import type { ChartStyle, Row } from '@/chart/types';

const STYLES: { id: ChartStyle; label: string; bg: string }[] = [
  { id: 'classic', label: 'Classic', bg: '#fffdfb' },
  { id: 'modern', label: 'Modern', bg: '#ffffff' },
  { id: 'race', label: 'Race', bg: '#0f1424' },
];
const SCALES: { id: ScaleMode; label: string; hint: string }[] = [
  { id: 'smart', label: 'Smart', hint: 'Counts by tens and squeezes extreme totals above a break' },
  { id: 'linear', label: 'Linear', hint: 'One even scale' },
  { id: 'log', label: 'Log', hint: 'Logarithmic scale' },
];

const read = <T extends string>(key: string, allowed: readonly T[], fallback: T, urlParam?: string): T => {
  try {
    // A link like /chart?style=race wins over the viewer's saved choice
    const v = ((urlParam && new URLSearchParams(window.location.search).get(urlParam)) || localStorage.getItem(key)) as T | null;
    return v && allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
};
const save = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* ignore */ } };

async function loadChart(): Promise<{ year: number; rows: Row[] }> {
  const { data, error } = await supabase.rpc('get_chart_data');
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) return { year: 0, rows: [] };

  const first = data[0];
  const quarters = getQuartersForYear({ JewishYear: first.jewish_year, StartDate: String(first.start_date).slice(0, 10), EndDate: String(first.end_date).slice(0, 10) });
  if (quarters.length === 0) return { year: first.jewish_year, rows: [] };

  // Same basis as the app's Obligation screen: weeks from the first quarter's start until today
  const pad = (n: number) => n.toString().padStart(2, '0');
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const lastEnd = quarters[quarters.length - 1][1];
  const effectiveEnd = todayStr < lastEnd ? todayStr : lastEnd;
  const weeks = getWeeksBetween(quarters[0][0], effectiveEnd);

  const rows: Row[] = data.map((d: any) => {
    const owedTotal = Number(d.obligation_per_week) * weeks;
    const learnedTotal = Number(d.minutes_learned);
    const learned = Math.round(Math.min(learnedTotal, owedTotal));
    const extra = Math.round(Math.max(learnedTotal - owedTotal, 0));
    const owed = Math.round(Math.max(owedTotal - learnedTotal, 0));
    return { initials: d.initials, learned, extra, owed, learnedTotal: learned + extra, target: learned + owed, total: learned + extra + owed };
  });
  return { year: first.jewish_year, rows };
}

// Dev-only: ?demo=outlier previews the squeezed axis with one extreme total
function demoRows(): { year: number; rows: Row[] } {
  const mk = (initials: string, learnedTotal: number, target: number): Row => {
    const learned = Math.min(learnedTotal, target);
    const extra = Math.max(learnedTotal - target, 0);
    const owed = Math.max(target - learnedTotal, 0);
    return { initials, learned, extra, owed, learnedTotal: learned + extra, target: learned + owed, total: learned + extra + owed };
  };
  return {
    year: 5787,
    rows: [mk('D.G', 134, 110), mk('Y.T', 0, 62), mk('Z.G', 95, 128), mk('O.T', 192, 120), mk('M.M', 21, 28), mk('C.W', 14, 58),
      mk('B.P', 82, 50), mk('A.M', 133, 90), mk('S.M', 41, 42), mk('A.S', 1240, 150), mk('N.K', 0, 66), mk('Y.G', 18, 36)],
  };
}

export default function ChartPage({ standalone = false }: { standalone?: boolean }) {
  const [state, setState] = useState<{ year: number; rows: Row[] } | null>(null);
  const [error, setError] = useState('');
  const [style, setStyle] = useState<ChartStyle>(() => read('chart_style', ['classic', 'modern', 'race'] as const, 'classic', 'style'));
  const [mode, setMode] = useState<ScaleMode>(() => read('chart_scale', ['smart', 'linear', 'log'] as const, 'smart', 'scale'));
  const cardRef = useRef<HTMLDivElement>(null);

  const scale = useMemo(() => makeScale((state?.rows ?? []).map((r) => r.total), mode), [state, mode]);

  const download = async () => {
    const card = cardRef.current;
    if (!card) return;
    try {
      const url = await toPng(card, {
        pixelRatio: 2,
        backgroundColor: STYLES.find((s) => s.id === style)!.bg,
        filter: (n) => !(n instanceof HTMLElement && n.dataset.noExport),
      });
      const a = document.createElement('a');
      a.href = url;
      a.download = `chazarah-progress-${style}${state?.year ? `-${state.year}` : ''}.png`;
      a.click();
    } catch (e: any) {
      setError(`Could not create image: ${e?.message ?? e}`);
    }
  };

  useEffect(() => {
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('demo')) { setState(demoRows()); return; }
    loadChart().then(setState).catch((e) => setError(e.message));
  }, []);

  const chooseStyle = (v: ChartStyle) => { setStyle(v); save('chart_style', v); };
  const chooseScale = (v: ScaleMode) => { setMode(v); save('chart_scale', v); };
  const hasData = !!state && state.rows.length > 0;

  return (
    <div className={standalone ? 'chart-page standalone' : 'chart-page'}>
      {hasData && (
        <div className="chart-controls">
          <div className="seg" role="group" aria-label="Chart style">
            {STYLES.map((s) => <button key={s.id} className={s.id === style ? 'on' : ''} onClick={() => chooseStyle(s.id)}>{s.label}</button>)}
          </div>
          <div className="seg" role="group" aria-label="Axis scale">
            {SCALES.map((s) => <button key={s.id} title={s.hint} className={s.id === mode ? 'on' : ''} onClick={() => chooseScale(s.id)}>{s.label}</button>)}
          </div>
        </div>
      )}
      <div className={`chart-card chart-${style}`} ref={cardRef} style={style === 'classic' ? { fontFamily: CLASSIC_FONT } : undefined}>
        <h1 className="chart-title">Kollel Ateres Ami &nbsp;| {state?.year || ''} Chazarah Progress</h1>
        {error && <p className="msg error">Could not load chart data: {error}</p>}
        {!state && !error && <p className="muted center">Loading…</p>}
        {state && state.rows.length === 0 && <p className="muted center">No data available.</p>}
        {hasData && (
          <>
            <div className={`chart-box${style === 'classic' ? '' : ' auto'}`}>
              {style === 'classic' && <ClassicChart rows={state.rows} scale={scale} />}
              {style === 'modern' && <ModernChart rows={state.rows} scale={scale} />}
              {style === 'race' && <RaceChart rows={state.rows} scale={scale} />}
            </div>
            <div className="chart-actions" data-no-export="1">
              <button className="btn primary" onClick={download}>Download</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
