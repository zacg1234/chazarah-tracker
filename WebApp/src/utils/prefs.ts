const SKIP_NOTE_KEY = 'pref_skip_note';

// Whether the stopwatch should skip the "add a note" prompt (stored in this browser)
export function getSkipNote(): boolean {
  try {
    return localStorage.getItem(SKIP_NOTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSkipNote(skip: boolean) {
  try {
    localStorage.setItem(SKIP_NOTE_KEY, skip ? '1' : '0');
  } catch {
    // storage unavailable; preference just won't persist
  }
}

// Which top card of the Obligation page to show first: 0 = owed so far, 1 = whole-quarter countdown
const OBLIGATION_CARD_KEY = 'pref_obligation_card';

export function getObligationCard(): number {
  try {
    return localStorage.getItem(OBLIGATION_CARD_KEY) === '1' ? 1 : 0;
  } catch {
    return 0;
  }
}

export function setObligationCard(index: number) {
  try {
    localStorage.setItem(OBLIGATION_CARD_KEY, String(index));
  } catch {
    // storage unavailable; preference just won't persist
  }
}
