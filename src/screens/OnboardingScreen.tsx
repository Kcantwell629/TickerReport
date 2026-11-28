import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { ScreenBackground } from '../components/ScreenBackground';
import { PrimaryButton } from '../components/PrimaryButton';
import { MiniReportPreview } from '../components/MiniReportPreview';
import { colors, fonts, radius, spacing } from '../theme/theme';
import { useAppState } from '../context/AppStateContext';
import { FinnhubError, validateApiKey } from '../services/finnhub';
import { suggestedTickers } from '../services/onboarding';

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;
type StepId = 'welcome' | 'how' | 'key' | 'try';
const STEPS: StepId[] = ['welcome', 'how', 'key', 'try'];
type KeyStatus = 'idle' | 'checking' | 'ok' | 'error';

export default function OnboardingScreen({ navigation }: Props) {
  const { apiKey, setApiKey, recentTickers, completeOnboarding } = useAppState();
  const [index, setIndex] = useState(0);
  const [replacingKey, setReplacingKey] = useState(false);
  const [draftKey, setDraftKey] = useState('');
  const [keyStatus, setKeyStatus] = useState<KeyStatus>('idle');
  const [keyMessage, setKeyMessage] = useState('');
  const step = STEPS[index];
  const hasKey = apiKey.length > 0;
  const tickers = useMemo(() => suggestedTickers(recentTickers), [recentTickers]);

  // fade/slide the content in whenever the step changes
  const enter = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    Animated.timing(progress, { toValue: index, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [index, enter, progress]);

  const finish = async (symbol?: string) => {
    // Opening a first report keeps the guided tour for it; leaving any other way skips the tour too.
    await completeOnboarding({ keepTour: !!symbol });
    navigation.reset({
      index: symbol ? 1 : 0,
      routes: symbol ? [{ name: 'Home' }, { name: 'Report', params: { symbol } }] : [{ name: 'Home' }],
    });
  };

  const next = () => setIndex((i) => Math.min(i + 1, STEPS.length - 1));
  const back = () => {
    if (index > 0) setIndex(index - 1);
    else if (navigation.canGoBack()) navigation.goBack();
  };

  const testAndSaveKey = async () => {
    const key = draftKey.trim();
    if (!key) return;
    setKeyStatus('checking');
    setKeyMessage('');
    try {
      await validateApiKey(key);
      await setApiKey(key);
      setDraftKey('');
      setReplacingKey(false);
      setKeyStatus('ok');
      setKeyMessage('That key works and is saved in your phone’s secure Keystore.');
    } catch (e) {
      setKeyStatus('error');
      setKeyMessage(e instanceof FinnhubError ? e.message : 'Couldn’t check the key. Make sure you’re online and try again.');
    }
  };

  const keyReady = hasKey && !replacingKey;
  const primary = (() => {
    switch (step) {
      case 'welcome':
        return { label: 'GET STARTED', onPress: next, disabled: false };
      case 'how':
        return { label: 'CONTINUE', onPress: next, disabled: false };
      case 'key':
        return keyReady
          ? { label: 'CONTINUE', onPress: next, disabled: false }
          : { label: keyStatus === 'checking' ? 'CHECKING…' : 'TEST & SAVE KEY', onPress: testAndSaveKey, disabled: !draftKey.trim() || keyStatus === 'checking' };
      default:
        return null;
    }
  })();

  return (
    <ScreenBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.topBar}>
          <Pressable onPress={back} style={[styles.circleBtn, index === 0 && !navigation.canGoBack() && { opacity: 0 }]} disabled={index === 0 && !navigation.canGoBack()}>
            <Text style={styles.circleText}>‹</Text>
          </Pressable>
          <View style={styles.dots}>
            {STEPS.map((s, i) => (
              <Animated.View
                key={s}
                style={[
                  styles.dot,
                  {
                    width: progress.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [8, 26, 8], extrapolate: 'clamp' }),
                    backgroundColor: progress.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [colors.border, colors.teal, colors.tealDim], extrapolate: 'clamp' }),
                  },
                ]}
              />
            ))}
          </View>
          <Pressable onPress={() => finish()} hitSlop={10}>
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Animated.View style={{ opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}>
            {step === 'welcome' && (
              <View style={styles.center}>
                <View style={styles.iconGlow}>
                  <Image source={require('../../assets/icon.png')} style={styles.icon} />
                </View>
                <Text style={styles.kicker}>THE INVESTING PLAYBOOK</Text>
                <Text style={styles.title}>Ticker Report</Text>
                <Text style={styles.lead}>
                  Type a stock ticker and get a one-page research brief: is it a quality business, is the price sensible, and
                  what could go wrong.
                </Text>
                <View style={styles.pills}>
                  {['Quality', 'Valuation', 'Moat', 'Red flags'].map((p) => (
                    <Text key={p} style={styles.pill}>
                      {p}
                    </Text>
                  ))}
                </View>
              </View>
            )}

            {step === 'how' && (
              <View>
                <Text style={styles.stepTitle}>Your report, in seconds</Text>
                <Text style={styles.lead}>Every report is graded against the Playbook’s targets.</Text>
                <View style={{ marginVertical: spacing(4) }}>
                  <MiniReportPreview />
                </View>
                <Bullet title="Graded, not just listed" body="Teal passes, amber means watch, red misses." />
                <Bullet title="You make the call" body="Moat, life cycle and verdict start as suggestions. Change anything." />
                <Bullet title="Private by design" body="No account. Everything stays on this phone." />
              </View>
            )}

            {step === 'key' && (
              <View>
                <Text style={styles.stepTitle}>Connect your data</Text>
                <Text style={styles.lead}>
                  Reports use a free Finnhub key. It takes about a minute, needs no credit card, and covers US-listed stocks.
                </Text>

                {keyReady ? (
                  <View style={styles.readyCard}>
                    <Text style={styles.readyTick}>✓</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.readyTitle}>Finnhub key saved</Text>
                      <Text style={styles.readyBody}>
                        {keyStatus === 'ok' ? keyMessage : 'It’s stored in your phone’s secure Keystore, not in plain text.'}
                      </Text>
                    </View>
                    <Pressable onPress={() => { setReplacingKey(true); setKeyStatus('idle'); setKeyMessage(''); }} hitSlop={8}>
                      <Text style={styles.link}>Replace</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={{ marginTop: spacing(5) }}>
                    <Numbered n={1} text="Sign up free at finnhub.io" />
                    <Numbered n={2} text="Copy the API key from your dashboard" />
                    <Numbered n={3} text="Paste it below and tap Test" />
                    <Pressable onPress={() => Linking.openURL('https://finnhub.io/register')} style={styles.linkBtn}>
                      <Text style={styles.linkBtnText}>Open finnhub.io/register →</Text>
                    </Pressable>
                    <Text style={styles.inputLabel}>API KEY</Text>
                    <TextInput
                      value={draftKey}
                      onChangeText={(t) => { setDraftKey(t); if (keyStatus === 'error') setKeyStatus('idle'); }}
                      placeholder="Paste your Finnhub API key"
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      secureTextEntry
                      style={[styles.input, keyStatus === 'error' && { borderColor: colors.fail }]}
                    />
                    {keyStatus === 'error' && <Text style={styles.error}>{keyMessage}</Text>}
                    {replacingKey && (
                      <Pressable onPress={() => { setReplacingKey(false); setDraftKey(''); setKeyStatus('idle'); }} hitSlop={8}>
                        <Text style={[styles.link, { marginTop: spacing(3) }]}>Keep my current key</Text>
                      </Pressable>
                    )}
                  </View>
                )}
              </View>
            )}

            {step === 'try' && (
              <View>
                <Text style={styles.stepTitle}>{hasKey ? 'Run your first report' : 'You’re almost set'}</Text>
                {hasKey ? (
                  <>
                    <Text style={styles.lead}>
                      Pick a company and we’ll walk through its report together. It only takes a minute.
                    </Text>
                    <View style={{ marginTop: spacing(5) }}>
                      {tickers.map((t) => (
                        <Pressable key={t.symbol} onPress={() => finish(t.symbol)} style={({ pressed }) => [styles.tickerRow, pressed && { opacity: 0.75 }]}>
                          <Text style={styles.tickerSymbol}>{t.symbol}</Text>
                          <Text style={styles.tickerName}>{t.name}</Text>
                          <Text style={styles.tickerGo}>Run →</Text>
                        </Pressable>
                      ))}
                    </View>
                  </>
                ) : (
                  <Text style={styles.lead}>
                    Add your free Finnhub key in Settings (the gear on the home screen) whenever you’re ready. Then type any ticker
                    and run a report.
                  </Text>
                )}
              </View>
            )}
          </Animated.View>
        </ScrollView>

        <View style={styles.footer}>
          {primary && <PrimaryButton label={primary.label} onPress={primary.onPress} disabled={primary.disabled} loading={keyStatus === 'checking' && step === 'key'} />}
          {step === 'key' && !keyReady && (
            <Pressable onPress={next} style={styles.later} hitSlop={8}>
              <Text style={styles.laterText}>I’ll do this later</Text>
            </Pressable>
          )}
          {step === 'try' && (
            <PrimaryButton label={hasKey ? 'EXPLORE ON MY OWN' : 'OPEN THE APP'} variant={hasKey ? 'ghost' : 'primary'} onPress={() => finish()} />
          )}
        </View>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const Bullet: React.FC<{ title: string; body: string }> = ({ title, body }) => (
  <View style={styles.bullet}>
    <View style={styles.bulletDot} />
    <View style={{ flex: 1 }}>
      <Text style={styles.bulletTitle}>{title}</Text>
      <Text style={styles.bulletBody}>{body}</Text>
    </View>
  </View>
);

const Numbered: React.FC<{ n: number; text: string }> = ({ n, text }) => (
  <View style={styles.numRow}>
    <View style={styles.numBadge}>
      <Text style={styles.numText}>{n}</Text>
    </View>
    <Text style={styles.numLabel}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing(5), paddingTop: spacing(2), height: 56 },
  circleBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  circleText: { fontSize: 20, color: colors.textSecondary, marginTop: -2 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { height: 8, borderRadius: 4 },
  skip: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary, width: 40, textAlign: 'right' },
  scroll: { flexGrow: 1, paddingHorizontal: spacing(6), paddingTop: spacing(6), paddingBottom: spacing(6) },
  footer: { paddingHorizontal: spacing(6), paddingBottom: spacing(5), paddingTop: spacing(2), gap: spacing(2) },

  center: { alignItems: 'center', paddingTop: spacing(4) },
  iconGlow: { shadowColor: colors.teal, shadowOpacity: 0.55, shadowRadius: 24, elevation: 14, borderRadius: 30, marginBottom: spacing(6) },
  icon: { width: 112, height: 112, borderRadius: 30 },
  kicker: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 1.8, color: colors.orange, marginBottom: 6 },
  title: { fontFamily: fonts.display, fontSize: 38, color: colors.textPrimary, marginBottom: spacing(4) },
  stepTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.textPrimary, marginBottom: spacing(3) },
  lead: { fontFamily: fonts.bodyRegular, fontSize: 15, lineHeight: 22, color: colors.textSecondary },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: spacing(6) },
  pill: { fontFamily: fonts.mono, fontSize: 12, color: colors.teal, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7, overflow: 'hidden' },

  bullet: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing(3) },
  bulletDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.teal, marginTop: 7, marginRight: spacing(3) },
  bulletTitle: { fontFamily: fonts.heading, fontSize: 14, color: colors.textPrimary },
  bulletBody: { fontFamily: fonts.bodyRegular, fontSize: 13, lineHeight: 19, color: colors.textSecondary },

  numRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing(3) },
  numBadge: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: colors.teal, alignItems: 'center', justifyContent: 'center', marginRight: spacing(3) },
  numText: { fontFamily: fonts.mono, fontSize: 12, color: colors.teal },
  numLabel: { fontFamily: fonts.body, fontSize: 14, color: colors.textPrimary, flex: 1 },
  linkBtn: { alignSelf: 'flex-start', marginTop: spacing(1), marginBottom: spacing(5) },
  linkBtnText: { fontFamily: fonts.mono, fontSize: 13, color: colors.teal },
  inputLabel: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 1.2, color: colors.textMuted },
  input: { fontFamily: fonts.body, fontSize: 15, color: colors.textPrimary, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: spacing(3), paddingVertical: spacing(3), marginTop: 6, backgroundColor: colors.cardAlt },
  error: { fontFamily: fonts.bodyRegular, fontSize: 12.5, lineHeight: 18, color: colors.fail, marginTop: spacing(2) },
  link: { fontFamily: fonts.mono, fontSize: 12, color: colors.teal },
  readyCard: { flexDirection: 'row', alignItems: 'center', gap: spacing(3), backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.tealDim, padding: spacing(4), marginTop: spacing(5) },
  readyTick: { fontFamily: fonts.display, fontSize: 22, color: colors.teal },
  readyTitle: { fontFamily: fonts.heading, fontSize: 15, color: colors.textPrimary },
  readyBody: { fontFamily: fonts.bodyRegular, fontSize: 12.5, lineHeight: 18, color: colors.textSecondary, marginTop: 2 },

  tickerRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing(4), paddingVertical: spacing(4), marginBottom: spacing(3) },
  tickerSymbol: { fontFamily: fonts.monoBold, fontSize: 17, color: colors.teal, width: 74 },
  tickerName: { fontFamily: fonts.body, fontSize: 14, color: colors.textPrimary, flex: 1 },
  tickerGo: { fontFamily: fonts.mono, fontSize: 12, color: colors.textSecondary },
  later: { alignSelf: 'center', paddingVertical: 6 },
  laterText: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
});
