import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, gradients, radius, shadow, spacing } from '../theme/theme';

/** A pulsing outline drawn over the section the tour is currently talking about. */
export const PulseRing: React.FC<{ bottomInset?: number }> = ({ bottomInset = 0 }) => {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.ring,
        { bottom: bottomInset, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) },
      ]}
    />
  );
};

/** The coach card docked at the bottom of the report while the tour runs. */
export const TourCard: React.FC<{
  title: string;
  body: string;
  index: number;
  total: number;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}> = ({ title, body, index, total, onNext, onBack, onSkip }) => {
  const insets = useSafeAreaInsets();
  const enter = useRef(new Animated.Value(0)).current;
  const swap = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [enter]);

  // fade the text in again whenever the step changes
  useEffect(() => {
    swap.setValue(0);
    Animated.timing(swap, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, [index, swap]);

  const last = index === total - 1;
  return (
    <Animated.View
      style={[
        styles.card,
        {
          bottom: Math.max(insets.bottom, spacing(3)) + spacing(2),
          opacity: enter,
          transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
        },
      ]}
    >
      <View style={styles.topRow}>
        <Text style={styles.step}>
          TOUR · {index + 1} OF {total}
        </Text>
        <Pressable onPress={onSkip} hitSlop={10}>
          <Text style={styles.skip}>Skip tour</Text>
        </Pressable>
      </View>
      <Animated.View style={{ opacity: swap }}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{body}</Text>
      </Animated.View>
      <View style={styles.footer}>
        <View style={styles.dots}>
          {Array.from({ length: total }).map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive, i < index && styles.dotDone]} />
          ))}
        </View>
        <View style={styles.buttons}>
          {index > 0 && (
            <Pressable onPress={onBack} style={styles.backBtn} hitSlop={6}>
              <Text style={styles.backLabel}>Back</Text>
            </Pressable>
          )}
          <Pressable onPress={onNext}>
            <LinearGradient colors={gradients.tealOrange} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.nextBtn}>
              <Text style={styles.nextLabel}>{last ? 'Done' : 'Next'}</Text>
            </LinearGradient>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  ring: {
    position: 'absolute',
    left: -4,
    right: -4,
    top: -4,
    borderWidth: 2,
    borderColor: colors.teal,
    borderRadius: radius.lg + 4,
    shadowColor: colors.teal,
    shadowOpacity: 0.9,
    shadowRadius: 10,
    elevation: 6,
  },
  card: {
    position: 'absolute',
    left: spacing(4),
    right: spacing(4),
    backgroundColor: colors.bgElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.teal,
    padding: spacing(4),
    ...shadow.card,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing(2) },
  step: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 1.3, color: colors.teal },
  skip: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  title: { fontFamily: fonts.heading, fontSize: 17, color: colors.textPrimary, marginBottom: 4 },
  body: { fontFamily: fonts.bodyRegular, fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing(3) },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotActive: { width: 18, backgroundColor: colors.teal },
  dotDone: { backgroundColor: colors.tealDim },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { paddingHorizontal: 12, paddingVertical: 9 },
  backLabel: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  nextBtn: { borderRadius: radius.pill, paddingHorizontal: 22, paddingVertical: 10 },
  nextLabel: { fontFamily: fonts.heading, fontSize: 13, color: colors.bg, letterSpacing: 0.3 },
});
