const SIDES = ['left', 'right'];
const MAX_TIME = 6 * 60 * 60 * 1000;
const STORAGE_PREFIX = 'sama-sama-demo:breastfeed:';

export function createBabyTimer(storage, uid, clock = Date.now) {
  const key = STORAGE_PREFIX + uid;
  let draft;
  try { draft = JSON.parse(storage.getItem(key)); } catch { draft = null; }
  if (!draft || typeof draft.id !== 'string' || !Number.isSafeInteger(draft.startedAt) ||
      !SIDES.every(side => Number.isSafeInteger(draft[side]) && draft[side] >= 0) ||
      (draft.active !== null && (!SIDES.includes(draft.active) || !Number.isSafeInteger(draft.activeSince)))) {
    draft = null;
  }
  function persist() {
    try {
      if (draft) storage.setItem(key, JSON.stringify(draft));
      else storage.removeItem(key);
    } catch { /* The open page can still hold this timer. */ }
  }
  function settle(now) {
    if (!draft?.active) return;
    draft[draft.active] = Math.min(MAX_TIME, draft[draft.active] + Math.max(0, now - draft.activeSince));
    draft.active = null;
    draft.activeSince = null;
  }
  return {
    get value() { return draft; },
    press(side, newId) {
      if (!SIDES.includes(side)) return;
      const now = clock();
      if (!draft) draft = {id:newId(), startedAt:now, left:0, right:0, active:null, activeSince:null};
      const wasActive = draft.active;
      settle(now);
      if (wasActive !== side) {
        draft.active = side;
        draft.activeSince = now;
      }
      persist();
    },
    duration(side, now = clock()) {
      return Math.min(MAX_TIME, (draft?.[side] || 0) + (draft?.active === side ? Math.max(0, now - draft.activeSince) : 0));
    },
    pause() {
      settle(clock());
      persist();
      return draft;
    },
    clear() {
      draft = null;
      persist();
    }
  };
}

export function babyTimerClock(ms) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
