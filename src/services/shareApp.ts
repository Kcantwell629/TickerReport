import { Share } from 'react-native';

// Where people can get the app. The Play Store page isn't public yet (it returns 404), so this points at the
// GitHub "latest release" page, which always resolves to the newest APK. Once the listing is live, switch to
// https://play.google.com/store/apps/details?id=com.kcantwell629.tickerreport
export const APP_LINK = 'https://github.com/Kcantwell629/TickerReport/releases/latest';

export const SHARE_MESSAGE =
  'Ticker Report: type a stock ticker and get a one-page research brief on quality, valuation, moat and red flags. ' +
  'Uses a free Finnhub key. Not investment advice.\n' +
  APP_LINK;

/** Open the system share sheet with a short description and the download link. */
export async function shareApp(): Promise<void> {
  try {
    // The link is part of the message because Android ignores Share's separate `url` field.
    await Share.share({ title: 'Ticker Report', message: SHARE_MESSAGE }, { dialogTitle: 'Share Ticker Report' });
  } catch {
    // sharing was cancelled or no app can handle it: nothing to do
  }
}
