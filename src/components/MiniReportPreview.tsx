import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { DonutRing } from './DonutRing';
import { colors, fonts, radius, spacing } from '../theme/theme';

// A small, clearly-labelled sample report that fills in when it appears, so the walkthrough shows what a
// result looks like (ring, graded bars, badges) before the user has run anything. Tap to replay it.
const ROWS = [
  { name: 'Gross margin', value: '68%', fill: 0.78, tone: colors.pass, grade: 'STRONG' },
  { name: 'Return on equity', value: '33%', fill: 0.66, tone: colors.pass, grade: 'STRONG' },
  { name: 'Debt / equity', value: '1.3x', fill: 0.44, tone: colors.watch, grade: 'WATCH' },
];
const FIT = 0.75;

export const MiniReportPreview: React.FC = () => {
  const progress = useRef(new Animated.Value(0)).current;
  const [fit, setFit] = useState(0);

  const play = () => {
    progress.setValue(0);
    Animated.timing(progress, { toValue: 1, duration: 1700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  };

  useEffect(() => {
    const id = progress.addListener(({ value }) => setFit(FIT * value));
    play();
    return () => progress.removeListener(id);
  }, []);

  return (
    <Pressable onPress={play} style={styles.card} accessibilityLabel="Sample report preview, tap to replay">
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sample}>SAMPLE REPORT</Text>
          <Text style={styles.company}>ACME Corp</Text>
        </View>
        <DonutRing size={72} strokeWidth={8} fraction={fit} label={`${Math.round(fit * 100)}%`} sublabel="FIT" />
      </View>

      {ROWS.map((r, i) => {
        // each bar starts a little after the previous one, so the card "fills in" top to bottom
        const start = 0.15 + i * 0.2;
        const width = progress.interpolate({
          inputRange: [0, start, 1],
          outputRange: ['0%', '0%', `${Math.round(r.fill * 100)}%`],
          extrapolate: 'clamp',
        });
        return (
          <View key={r.name} style={styles.row}>
            <View style={styles.rowTop}>
              <Text style={styles.rowName}>{r.name}</Text>
              <Text style={styles.rowValue}>{r.value}</Text>
              <Text style={[styles.rowGrade, { color: r.tone }]}>{r.grade}</Text>
            </View>
            <View style={styles.track}>
              <Animated.View style={[styles.fill, { width, backgroundColor: r.tone }]} />
            </View>
          </View>
        );
      })}

      <View style={styles.badges}>
        <Text style={[styles.badge, { color: colors.teal, borderColor: colors.teal }]}>QUALITY: HIGH</Text>
        <Text style={[styles.badge, { color: colors.orange, borderColor: colors.orange }]}>MOAT: NARROW</Text>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing(4),
  },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing(3) },
  sample: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 1.2, color: colors.textMuted },
  company: { fontFamily: fonts.display, fontSize: 22, color: colors.textPrimary, marginTop: 2 },
  row: { marginBottom: spacing(3) },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 6 },
  rowName: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.textPrimary },
  rowValue: { fontFamily: fonts.heading, fontSize: 13, color: colors.textPrimary, marginRight: spacing(3) },
  rowGrade: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 0.8, width: 54, textAlign: 'right' },
  track: { height: 7, borderRadius: 4, backgroundColor: colors.gaugeTrack, overflow: 'hidden' },
  fill: { height: 7, borderRadius: 4 },
  badges: { flexDirection: 'row', gap: 8, marginTop: spacing(1) },
  badge: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 0.6,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
});
