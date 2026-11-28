import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { ONBOARDING_VERSION, OnboardingState, initialOnboardingState } from '../services/onboarding';

// The API key is a credential, so it lives in the Android Keystore (via SecureStore), not in AsyncStorage's
// plain SQLite file. SecureStore key names may only contain letters, digits, '.', '-' and '_'.
const SECURE_API_KEY = 'ticker-report.finnhubKey';
// Where earlier versions kept the key in plain text. 'ticker-report/apiKey' held an Alpha Vantage key that
// Finnhub would reject, so it is only ever deleted.
const LEGACY_API_KEYS = { finnhub: 'ticker-report/finnhubKey', alphaVantage: 'ticker-report/apiKey' };

async function loadApiKey(): Promise<string> {
  try {
    const secure = await SecureStore.getItemAsync(SECURE_API_KEY);
    if (secure) return secure;
  } catch {
    // fall through to the one-time migration below
  }
  // One-time migration: move a key saved by an older version out of plain storage, then wipe it.
  let migrated = '';
  try {
    migrated = (await AsyncStorage.getItem(LEGACY_API_KEYS.finnhub)) ?? '';
    if (migrated) await SecureStore.setItemAsync(SECURE_API_KEY, migrated);
  } catch {
    return migrated; // couldn't write to secure storage: keep the plain copy rather than lose the key
  }
  await AsyncStorage.multiRemove([LEGACY_API_KEYS.finnhub, LEGACY_API_KEYS.alphaVantage]).catch(() => {});
  return migrated;
}

const KEYS = {
  recent: 'ticker-report/recentTickers',
  aaaYield: 'ticker-report/aaaYield',
  onboarding: 'ticker-report/onboarding',
};

interface AppState {
  apiKey: string;
  setApiKey: (key: string) => Promise<void>;
  recentTickers: string[];
  pushRecentTicker: (symbol: string) => Promise<void>;
  clearRecentTickers: () => Promise<void>;
  aaaYieldPct: number;
  setAaaYieldPct: (n: number) => Promise<void>;
  loaded: boolean;
  onboarding: OnboardingState;
  completeOnboarding: (opts?: { keepTour?: boolean }) => Promise<void>;
  completeReportTour: () => Promise<void>;
  resetOnboarding: () => Promise<void>;
}

const AppStateContext = createContext<AppState | undefined>(undefined);

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [apiKey, setApiKeyState] = useState('');
  const [recentTickers, setRecentTickers] = useState<string[]>([]);
  const [aaaYieldPct, setAaaYieldState] = useState(4.5);
  const [loaded, setLoaded] = useState(false);
  const [onboarding, setOnboarding] = useState<OnboardingState>({ version: ONBOARDING_VERSION, completed: true, reportTourDone: true });

  useEffect(() => {
    (async () => {
      try {
        const [k, r, y, ob] = await Promise.all([
          loadApiKey(),
          AsyncStorage.getItem(KEYS.recent),
          AsyncStorage.getItem(KEYS.aaaYield),
          AsyncStorage.getItem(KEYS.onboarding),
        ]);
        if (k) setApiKeyState(k);
        const recent: string[] = r ? JSON.parse(r) : [];
        if (r) setRecentTickers(recent);
        if (y) setAaaYieldState(parseFloat(y));
        // Anyone arriving with a key or past reports is an existing user: no first-run tutorial for them.
        let stored: OnboardingState | null = null;
        try {
          stored = ob ? (JSON.parse(ob) as OnboardingState) : null;
        } catch {
          stored = null;
        }
        const ob0 = initialOnboardingState(stored, { hasKey: !!k, recentCount: recent.length });
        setOnboarding(ob0);
        if (ob0 !== stored) await AsyncStorage.setItem(KEYS.onboarding, JSON.stringify(ob0)).catch(() => {});
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  const setApiKey = useCallback(async (key: string) => {
    setApiKeyState(key);
    if (key) await SecureStore.setItemAsync(SECURE_API_KEY, key);
    else await SecureStore.deleteItemAsync(SECURE_API_KEY);
  }, []);

  const saveOnboarding = useCallback(async (next: OnboardingState) => {
    setOnboarding(next);
    await AsyncStorage.setItem(KEYS.onboarding, JSON.stringify(next)).catch(() => {});
  }, []);

  const completeOnboarding = useCallback(
    async (opts?: { keepTour?: boolean }) => {
      await saveOnboarding({ version: ONBOARDING_VERSION, completed: true, reportTourDone: !opts?.keepTour });
    },
    [saveOnboarding]
  );

  const completeReportTour = useCallback(async () => {
    await saveOnboarding({ version: ONBOARDING_VERSION, completed: true, reportTourDone: true });
  }, [saveOnboarding]);

  const resetOnboarding = useCallback(async () => {
    await saveOnboarding({ version: ONBOARDING_VERSION, completed: false, reportTourDone: false });
  }, [saveOnboarding]);

  const pushRecentTicker = useCallback(async (symbol: string) => {
    setRecentTickers((prev) => {
      const upper = symbol.toUpperCase();
      const next = [upper, ...prev.filter((t) => t !== upper)].slice(0, 12);
      AsyncStorage.setItem(KEYS.recent, JSON.stringify(next));
      return next;
    });
  }, []);

  const clearRecentTickers = useCallback(async () => {
    setRecentTickers([]);
    await AsyncStorage.removeItem(KEYS.recent);
  }, []);

  const setAaaYieldPct = useCallback(async (n: number) => {
    setAaaYieldState(n);
    await AsyncStorage.setItem(KEYS.aaaYield, String(n));
  }, []);

  const value = useMemo(
    () => ({
      apiKey,
      setApiKey,
      recentTickers,
      pushRecentTicker,
      clearRecentTickers,
      aaaYieldPct,
      setAaaYieldPct,
      loaded,
      onboarding,
      completeOnboarding,
      completeReportTour,
      resetOnboarding,
    }),
    [apiKey, setApiKey, recentTickers, pushRecentTicker, clearRecentTickers, aaaYieldPct, setAaaYieldPct, loaded, onboarding, completeOnboarding, completeReportTour, resetOnboarding]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
};

export function useAppState(): AppState {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider');
  return ctx;
}
