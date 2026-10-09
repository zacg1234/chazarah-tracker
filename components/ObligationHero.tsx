import { Text } from '@/components/Text';
import { colors, radii, space } from '@/constants/theme';
import type { QuarterTurnOut } from '@/types/QuarterTurnOut';
import { getQuarterCountdown } from '@/utils/obligationutil';
import React, { useRef, useState } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, View } from 'react-native';

type Props = {
  current: QuarterTurnOut | undefined;
  weekly: number;
  initialIndex: number; // card to show first (the saved preference)
  onIndexChange: (index: number) => void;
};

// Two swipeable cards: what is owed so far, and the whole quarter chipped away as sessions are added
export default function ObligationHero({ current, weekly, initialIndex, onIndexChange }: Props) {
  const scroller = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(initialIndex);
  const restored = useRef(false);

  const owedNow = current ? Math.ceil(current.MinutesOwed - current.MinutesChazered) : 0;
  const caughtUp = owedNow <= 0;
  const ahead = Math.max(-owedNow, 0); // surplus minutes beyond what's owed so far
  const tone = caughtUp ? colors.good : colors.bad;

  const countdown = current ? getQuarterCountdown(current) : null;
  const finished = !!countdown && countdown.left === 0;
  const tone2 = finished ? colors.good : colors.primary;
  const pct = countdown && countdown.total > 0 ? Math.min(100, (countdown.done / countdown.total) * 100) : 100;

  const goTo = (i: number) => {
    scroller.current?.scrollTo({ x: i * width, animated: true });
  };
  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / Math.max(width, 1));
    if (i !== index) { setIndex(i); onIndexChange(i); }
  };

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onEnd}
          // Restore the saved card without an animation (contentOffset is unreliable on Android)
          onContentSizeChange={() => {
            if (restored.current) return;
            restored.current = true;
            if (initialIndex > 0) scroller.current?.scrollTo({ x: initialIndex * width, animated: false });
          }}
        >
          <View style={{ width }}>
            <View style={[styles.hero, { backgroundColor: caughtUp ? colors.goodSoft : colors.badSoft }]}>
              <Text style={[styles.heroLabel, { color: tone }]}>{ahead > 0 ? 'Minutes ahead' : 'Minutes owed'} (current quarter)</Text>
              <Text style={[styles.heroValue, { color: tone }]}>{ahead > 0 ? ahead : Math.max(owedNow, 0)}</Text>
              <Text style={[styles.heroNote, { color: tone }]}>{!caughtUp ? 'Keep going!' : ahead > 0 ? 'You’re ahead of your obligation 🎉' : 'You’re all caught up 🎉'}</Text>
              <View style={styles.pill}>
                <Text style={styles.pillText}>Your weekly obligation: <Text style={styles.pillValue}>{weekly} min</Text></Text>
              </View>
            </View>
          </View>

          <View style={{ width }}>
            <View style={[styles.hero, { backgroundColor: finished ? colors.goodSoft : colors.primarySoft }]}>
              {countdown && (
                <>
                  <Text style={[styles.heroLabel, { color: tone2 }]}>
                    {countdown.extra > 0 ? 'Extra minutes' : finished ? 'Quarter complete' : countdown.ended ? 'Minutes short' : 'Minutes left'} (whole quarter)
                  </Text>
                  <Text style={[styles.heroValue, { color: tone2 }]}>{countdown.extra > 0 ? countdown.extra : finished ? '🎉' : countdown.left}</Text>
                  <Text style={[styles.heroNote, { color: tone2 }]}>
                    {finished ? 'You’ve covered the whole quarter' : countdown.ended ? 'This quarter has ended' : `${countdown.done} of ${countdown.total} minutes done`}
                  </Text>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${pct}%`, backgroundColor: tone2 }]} />
                  </View>
                </>
              )}
            </View>
          </View>
        </ScrollView>
      )}
      <View style={styles.dots}>
        {[0, 1].map((i) => (
          <Pressable key={i} onPress={() => goTo(i)} hitSlop={8} accessibilityLabel={i === 0 ? 'Owed so far' : 'Whole quarter'}>
            <View style={[styles.dot, i === index && styles.dotActive]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', justifyContent: 'center', borderRadius: radii.lg, paddingVertical: space.xl, paddingHorizontal: space.lg, minHeight: 230 },
  heroLabel: { fontSize: 14, fontWeight: '600', textAlign: 'center', letterSpacing: 0.3, textTransform: 'uppercase' },
  heroValue: { fontSize: 64, fontWeight: '800', marginTop: space.xs, letterSpacing: -1 },
  heroNote: { fontSize: 15, fontWeight: '500', marginBottom: space.xs, textAlign: 'center' },
  pill: { marginTop: space.md, backgroundColor: 'rgba(255,255,255,0.75)', borderRadius: radii.pill, paddingVertical: 7, paddingHorizontal: 16 },
  pillText: { fontSize: 14, color: colors.muted },
  pillValue: { fontWeight: '700', color: colors.ink },
  track: { alignSelf: 'stretch', height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.8)', overflow: 'hidden', marginTop: space.md },
  fill: { height: '100%', borderRadius: 5 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.line },
  dotActive: { width: 22, backgroundColor: colors.primary },
});
