// Pure logic for the first-run walkthrough and the guided report tour. Nothing here touches React or
// storage, so the rules that make the walkthrough adapt to the user can be tested on their own.

export const ONBOARDING_VERSION = 1;

export interface OnboardingState {
  version: number;
  /** The first-run flow has been finished or skipped. */
  completed: boolean;
  /** The guided tour on a real report has been finished or skipped. */
  reportTourDone: boolean;
}

/**
 * Decide the starting state. A stored record for this version wins. Without one, anyone who already
 * has a key or past reports is an existing user upgrading from an earlier release: don't ambush them
 * with a tutorial. Replaying stays available from Settings.
 */
export function initialOnboardingState(
  stored: OnboardingState | null,
  ctx: { hasKey: boolean; recentCount: number }
): OnboardingState {
  if (stored && stored.version === ONBOARDING_VERSION) return stored;
  const existingUser = ctx.hasKey || ctx.recentCount > 0;
  return { version: ONBOARDING_VERSION, completed: existingUser, reportTourDone: existingUser };
}

export interface SuggestedTicker {
  symbol: string;
  name: string;
}

const STARTERS: SuggestedTicker[] = [
  { symbol: 'MSFT', name: 'Microsoft' },
  { symbol: 'KO', name: 'Coca-Cola' },
  { symbol: 'PG', name: 'Procter & Gamble' },
  { symbol: 'AAPL', name: 'Apple' },
];

/** Tickers to offer for the first report: the user's own recent ones first, then well-known starters. */
export function suggestedTickers(recent: string[], max = 3): SuggestedTicker[] {
  const out: SuggestedTicker[] = [];
  const seen = new Set<string>();
  for (const sym of recent) {
    const s = sym.toUpperCase();
    if (seen.has(s)) continue;
    seen.add(s);
    out.push({ symbol: s, name: STARTERS.find((t) => t.symbol === s)?.name ?? 'Recent' });
    if (out.length === max) return out;
  }
  for (const t of STARTERS) {
    if (seen.has(t.symbol)) continue;
    out.push(t);
    if (out.length === max) break;
  }
  return out;
}

// Steps follow the order the sections appear on the report, so the tour scrolls down the page once.
export type TourTargetId = 'cover' | 'scorecard' | 'flags' | 'graham' | 'lifecycle' | 'verdict';

export interface TourStep {
  target: TourTargetId;
  title: string;
  body: string;
}

export interface TourInput {
  symbol: string;
  /** Share of scored Playbook metrics that pass (0..1), or null when nothing could be scored. */
  fit: number | null;
  passing: number;
  counted: number;
  flagCount: number;
  flagsNeedingAttention: number;
  hasGraham: boolean;
  /** price / Graham value */
  priceVsIntrinsic: number | null;
  stageName: string;
  moatWidth: 'WIDE' | 'NARROW' | 'NONE';
}

/**
 * The guided tour of a real report. The wording uses this report's own numbers, and a stop is dropped
 * when its section isn't on screen (no red flags computed, or no Graham value for a loss-making company).
 */
export function buildTourSteps(i: TourInput): TourStep[] {
  const steps: TourStep[] = [];

  steps.push({
    target: 'cover',
    title: 'Playbook fit',
    body:
      i.fit !== null && i.counted > 0
        ? `${i.symbol} passes ${i.passing} of ${i.counted} Playbook checks, so the ring reads ${Math.round(i.fit * 100)}%. It is a quick read on quality, not a buy signal.`
        : `The ring shows how many Playbook checks a company passes. There isn't enough data to score ${i.symbol} yet.`,
  });

  steps.push({
    target: 'lifecycle',
    title: 'Your judgement goes here',
    body: `Life cycle (${i.stageName}) and moat (${i.moatWidth.toLowerCase()}) start as suggestions from the numbers. Tap anything to change it, or use Suggest to re-run the app's read. Edits are saved per ticker.`,
  });

  steps.push({
    target: 'scorecard',
    title: 'The scorecard',
    body: `Each bar is a real reading and the tick marks the Playbook's target. Teal clears the bar, amber means watch, red means it misses. Here ${i.passing} of ${i.counted} clear.`,
  });

  if (i.flagCount > 0) {
    steps.push({
      target: 'flags',
      title: 'Red flags',
      body:
        i.flagsNeedingAttention > 0
          ? `${i.flagCount} quality-of-earnings checks ran and ${i.flagsNeedingAttention} deserve a closer look. They cover valuation, debt, liquidity and whether cash flow backs up profit.`
          : `${i.flagCount} quality-of-earnings checks ran and none raised a concern. They cover valuation, debt, liquidity and whether cash flow backs up profit.`,
    });
  }

  if (i.hasGraham) {
    const ratio =
      i.priceVsIntrinsic !== null && i.priceVsIntrinsic > 0
        ? ` ${i.symbol} trades at ${Math.round(i.priceVsIntrinsic * 100)}% of that estimate.`
        : '';
    steps.push({
      target: 'graham',
      title: 'Intrinsic value',
      body: `The Graham formula estimates what the business is worth, and the Playbook buys below a margin of safety (65% of that value).${ratio} Change the bond yield in Settings.`,
    });
  }

  steps.push({
    target: 'verdict',
    title: 'The verdict',
    body: 'The one-liner is written from the same numbers as the badges. Type over it to make it yours, and tap the share icon at the top to send the brief.',
  });

  return steps;
}
