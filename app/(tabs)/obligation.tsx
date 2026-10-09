import { colors, radii, softShadow, space } from '@/constants/theme';
import { formatDateMDY } from '@/utils/dateutil';
import { getObligationData, getUserQuarters, type ObligationData } from '@/utils/obligationutil';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import ObligationHero from '@/components/ObligationHero';
import { Text } from '@/components/Text';
import { getObligationCard, setObligationCard } from '@/utils/prefs';
import { SessionsContext, UserContext, YearContext } from './_layout';

export default function ObligationScreen() {
  const user = useContext(UserContext);
  const year = useContext(YearContext);
  const { sessions, refreshSessions } = useContext(SessionsContext);
  const [data, setData] = useState<ObligationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const loadedFor = useRef('');
  const [cardIndex, setCardIndex] = useState<number | null>(null); // saved top-card preference, null until read
  useEffect(() => { getObligationCard().then(setCardIndex); }, []);
  const [reloadTick, setReloadTick] = useState(0); // pull-to-refresh also refetches payments

  // Obligation and payments are refetched on focus (payments can change elsewhere), but not when only the
  // sessions change: the totals are recomputed from them below
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const key = `${user?.id}:${year?.JewishYear}`;
      (async () => {
        if (loadedFor.current !== key) setLoading(true); // no loader flash when just coming back to the tab
        try {
          const result = user?.id && year ? await getObligationData(user.id, year) : null;
          if (active) { setData(result); loadedFor.current = key; }
        } catch (e) {
          console.error('Failed to load obligation', e);
          if (active) setData(null);
        }
        if (active) setLoading(false);
      })();
      return () => { active = false; };
    }, [user, year, reloadTick])
  );

  const quarters = useMemo(() => getUserQuarters(data, sessions), [data, sessions]);

  const onRefresh = async () => {
    setRefreshing(true);
    setReloadTick((n) => n + 1);
    try { await refreshSessions(); } finally { setRefreshing(false); }
  };

  // Current quarter = the last one that has started
  const started = quarters.filter((q) => q.IsActive);
  const current = started[started.length - 1];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {loading ? (
        <Text style={styles.empty}>Loading...</Text>
      ) : quarters.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.empty}>No obligation was found for you for the selected year.</Text>
        </View>
      ) : (
        <>
          {cardIndex !== null && (
            <ObligationHero
              current={current}
              weekly={current?.ObligationPerWeek ?? quarters[0]?.ObligationPerWeek ?? 0}
              initialIndex={cardIndex}
              onIndexChange={(i) => { setCardIndex(i); setObligationCard(i); }}
            />
          )}

          {started.map((q) => {
            const pct = q.MinutesOwed > 0 ? Math.min(100, (q.MinutesChazered / q.MinutesOwed) * 100) : 100;
            const finalTone = q.FinalAmountOwed > 0 ? colors.bad : colors.good;
            return (
              <View key={q.QuarterIndex} style={styles.card}>
                <View style={styles.headerRow}>
                  <Text style={styles.quarterTitle}>Quarter {q.QuarterIndex}</Text>
                  <Text style={styles.quarterDates}>
                    {formatDateMDY(q.QuarterStart)} – {formatDateMDY(q.QuarterEnd)}
                  </Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${pct}%`, backgroundColor: pct >= 100 ? colors.good : colors.primary }]} />
                </View>
                <Row label="Minutes owed" value={`${Math.ceil(q.MinutesOwed)}`} />
                <Row label="Minutes chazered" value={`${Math.floor(q.MinutesChazered)}`} />
                <Row label="Amount paid" value={`$${q.AmountPaid.toFixed(2)}`} />
                {q.FinalAmountOwed !== 0 && (
                  <Row label="Final amount owed" value={`$${q.FinalAmountOwed.toFixed(2)}`} color={finalTone} />
                )}
              </View>
            );
          })}
        </>
      )}
    </ScrollView>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, color && { color }]}>{label}</Text>
      <Text style={[styles.rowValue, color && { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.lg },
  empty: { textAlign: 'center', color: colors.muted, fontSize: 16, padding: space.xl },
  card: { backgroundColor: colors.card, borderRadius: radii.lg, padding: space.lg + 4, ...softShadow },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: space.md },
  quarterTitle: { fontSize: 20, fontWeight: '700', color: colors.ink },
  quarterDates: { fontSize: 13, color: colors.muted, flexShrink: 1, textAlign: 'right' },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.line, overflow: 'hidden', marginBottom: space.lg },
  fill: { height: '100%', borderRadius: 5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 9 },
  rowLabel: { fontSize: 15, color: colors.muted },
  rowValue: { fontSize: 16, fontWeight: '700', color: colors.ink },
});
