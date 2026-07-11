import { useState, useEffect, useRef } from 'react';

// One-time capability probe. localStorage throws in private mode / blocked iframes.
const canStore = (() => {
  try {
    const k = '__preppro_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
})();

/**
 * Drop-in replacement for useState that persists to localStorage.
 *
 *   const [ingredients, setIngredients] = usePersistentState('preppro.ingredients', INITIAL_INGREDIENTS);
 *
 * - SSR / blocked-storage safe (falls back to in-memory).
 * - JSON-serialised. Keep values JSON-friendly (no Dates/functions/Maps).
 * - Writes are best-effort; quota errors are swallowed.
 */
export function usePersistentState(key, initial) {
  const [value, setValue] = useState(() => {
    if (!canStore) return initial;
    try {
      const raw = window.localStorage.getItem(key);
      return raw != null ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });

  // keep the key stable across renders but allow it to change if ever needed
  const keyRef = useRef(key);
  useEffect(() => {
    keyRef.current = key;
  }, [key]);

  useEffect(() => {
    if (!canStore) return;
    try {
      window.localStorage.setItem(keyRef.current, JSON.stringify(value));
    } catch {
      /* quota exceeded or storage blocked — ignore, app keeps working in-memory */
    }
  }, [value]);

  return [value, setValue];
}

/**
 * Optional: wipe all PrepPro keys (e.g. a "reset everything" button).
 */
export function clearPersistentState(prefix = 'preppro.') {
  if (!canStore) return;
  try {
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith(prefix))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}
