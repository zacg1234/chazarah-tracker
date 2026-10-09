import { useEffect, useRef, useState } from 'react';
import type { QuarterTurnOut } from '@/types/QuarterTurnOut';
import { getQuarterCountdown } from '@/utils/obligationutil';
import { getObligationCard, setObligationCard } from '@/utils/prefs';

// Two swipeable cards: what is owed so far, and the whole quarter chipped away as sessions are added
export default function ObligationHero({ current, owedNow }: { current: QuarterTurnOut | undefined; owedNow: number }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(getObligationCard);

  // Show the saved card first, without animating
  useEffect(() => {
    const el = scroller.current;
    if (el && index > 0) el.scrollLeft = index * el.clientWidth;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onScroll = () => {
    const el = scroller.current;
    if (!el || el.clientWidth === 0) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) { setIndex(i); setObligationCard(i); }
  };
  const goTo = (i: number) => scroller.current?.scrollTo({ left: i * scroller.current.clientWidth, behavior: 'smooth' });

  const ok = owedNow <= 0;
  const countdown = current ? getQuarterCountdown(current) : null;
  const finished = !!countdown && countdown.left === 0;
  const pct = countdown && countdown.total > 0 ? Math.min(100, (countdown.done / countdown.total) * 100) : 100;

  return (
    <div className="hero-pager">
      <div className="hero-track" ref={scroller} onScroll={onScroll}>
        <div className="hero-slide">
          <div className={`stat big ${ok ? 'good' : 'bad'}`}>
            <span className="stat-label">{ok && owedNow < 0 ? 'Minutes ahead' : 'Minutes owed'} (current quarter)</span>
            <span className="stat-value">{ok ? Math.max(-owedNow, 0) : owedNow}</span>
            <span className="stat-note">{!ok ? 'Keep going!' : owedNow < 0 ? 'You’re ahead of your obligation 🎉' : 'You’re all caught up 🎉'}</span>
          </div>
        </div>
        <div className="hero-slide">
          <div className={`stat big ${finished ? 'good' : 'info'}`}>
            {countdown && (
              <>
                <span className="stat-label">
                  {countdown.extra > 0 ? 'Extra minutes' : finished ? 'Quarter complete' : countdown.ended ? 'Minutes short' : 'Minutes left'} (whole quarter)
                </span>
                <span className="stat-value">{countdown.extra > 0 ? countdown.extra : finished ? '🎉' : countdown.left}</span>
                <span className="stat-note">
                  {finished ? 'You’ve covered the whole quarter' : countdown.ended ? 'This quarter has ended' : `${countdown.done} of ${countdown.total} minutes done`}
                </span>
                <div className="hero-bar"><div style={{ width: `${pct}%` }} /></div>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="hero-dots">
        {[0, 1].map((i) => (
          <button key={i} className={i === index ? 'on' : ''} onClick={() => goTo(i)} aria-label={i === 0 ? 'Owed so far' : 'Whole quarter'} />
        ))}
      </div>
    </div>
  );
}
