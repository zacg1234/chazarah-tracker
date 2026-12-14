import { supabase } from '@/services/supabaseClient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Sunday "you're behind" reminder, phone side. The server (WebApp/supabase/functions/sunday-reminder) does the
// checking and sends the push; the phone only has to say "this is my push address and my time zone".
//
// Master switch. While false nothing here runs: users aren't asked for notification permission and no token is
// stored. Needs push_tokens.sql run and the sunday-reminder function deployed (both done) to be useful.
export const PUSH_REMINDERS_ENABLED = true;

const TOKEN_KEY = 'push_token';
const ASKED_KEY = 'push_permission_asked'; // ask the system once, not on every launch after a "no"
const REGISTERED_KEY = 'push_registered'; // user|token|time zone|day last saved, so the server is told at most once a day
const CHANNEL_ID = 'behind-urgent'; // must match CHANNEL_ID in the sunday-reminder function (a channel's settings can't change once created, so a new look means a new id)

// Loaded on demand so the web build and its static render never touch the native module
const load = () => import('expo-notifications');

// Asks for permission if needed, then saves this phone's push token and time zone under the logged-in user.
// Safe to repeat; running it again keeps the time zone current when someone travels.
export async function registerPushToken() {
  if (!PUSH_REMINDERS_ENABLED || Platform.OS === 'web') return;
  const N = await load();
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Behind on minutes',
      importance: N.AndroidImportance.HIGH, // pops up on screen instead of waiting quietly in the shade
      vibrationPattern: [0, 400, 200, 400],
      lightColor: '#D32F2F',
      lockscreenVisibility: N.AndroidNotificationVisibility.PUBLIC,
    });
  }
  let permission = await N.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain && (await AsyncStorage.getItem(ASKED_KEY)) !== '1') {
    await AsyncStorage.setItem(ASKED_KEY, '1');
    permission = await N.requestPermissionsAsync();
  }
  if (!permission.granted) return;

  // Without a time zone the server couldn't tell when 9am is, and a wrong guess would mean a night-time push
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (!timeZone) return;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  const { data: token } = await N.getExpoPushTokenAsync({ projectId });
  const { data: auth } = await supabase.auth.getSession();
  const stamp = `${auth.session?.user.id}|${token}|${timeZone}|${new Date().toDateString()}`;
  if ((await AsyncStorage.getItem(REGISTERED_KEY)) === stamp) return;

  const { error } = await supabase.rpc('register_push_token', { p_token: token, p_platform: Platform.OS, p_timezone: timeZone });
  if (error) throw new Error(error.message);
  await AsyncStorage.multiSet([[TOKEN_KEY, token], [REGISTERED_KEY, stamp]]);
}

// On logout: stop this phone getting the logged-out user's reminders (call before signing out).
// Gives up after a few seconds so a bad connection can never stall logging out; the next person to log in on this
// phone takes the token over anyway (register_push_token moves it to the new account).
const UNREGISTER_TIMEOUT_MS = 4000;
export async function unregisterPushToken() {
  if (!PUSH_REMINDERS_ENABLED || Platform.OS === 'web') return;
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (!token) return;
    const { error } = await Promise.race([
      supabase.rpc('unregister_push_token', { p_token: token }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timed out')), UNREGISTER_TIMEOUT_MS)),
    ]);
    if (error) throw new Error(error.message);
    await AsyncStorage.multiRemove([TOKEN_KEY, REGISTERED_KEY]); // so logging back in registers again
  } catch (e) {
    console.warn('Could not unregister the push token', e); // never block logging out
  }
}
