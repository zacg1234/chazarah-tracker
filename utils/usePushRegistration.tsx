import { useEffect } from 'react';
import { AppState } from 'react-native';
import { registerPushToken } from './pushToken';

// Registers this phone for the Sunday reminder after login and whenever the app returns to the foreground
// (which also keeps the saved time zone current). Does nothing while PUSH_REMINDERS_ENABLED is false.
export function usePushRegistration(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return;
    const register = () => registerPushToken().catch((e) => console.warn('Push registration failed', e));
    register();
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') register(); });
    return () => sub.remove();
  }, [userId]);
}
