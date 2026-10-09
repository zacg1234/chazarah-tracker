import AsyncStorage from '@react-native-async-storage/async-storage';

const SKIP_NOTE_KEY = 'pref_skip_note';

// Whether the stopwatch should skip the "add a note" prompt (stored on this device)
export async function getSkipNote(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(SKIP_NOTE_KEY)) === '1';
  } catch {
    return false;
  }
}

// Which top card of the Obligation screen to show first: 0 = owed so far, 1 = whole-quarter countdown
const OBLIGATION_CARD_KEY = 'pref_obligation_card';

export async function getObligationCard(): Promise<number> {
  try {
    return (await AsyncStorage.getItem(OBLIGATION_CARD_KEY)) === '1' ? 1 : 0;
  } catch {
    return 0;
  }
}

export async function setObligationCard(index: number) {
  try {
    await AsyncStorage.setItem(OBLIGATION_CARD_KEY, String(index));
  } catch (e) {
    console.error('Failed to save preference', e);
  }
}

export async function setSkipNote(skip: boolean) {
  try {
    await AsyncStorage.setItem(SKIP_NOTE_KEY, skip ? '1' : '0');
  } catch (e) {
    console.error('Failed to save preference', e);
  }
}
