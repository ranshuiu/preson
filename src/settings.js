export const defaults = Object.freeze({ size: 360, volume: 0.45, muted: false, alwaysOnTop: true });

export function normalizeSettings(raw = {}) {
  const number = (v, fallback, min, max) => typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  return {
    size: number(raw.size, defaults.size, 220, 440),
    volume: number(raw.volume, defaults.volume, 0, 1),
    muted: typeof raw.muted === 'boolean' ? raw.muted : defaults.muted,
    alwaysOnTop: typeof raw.alwaysOnTop === 'boolean' ? raw.alwaysOnTop : defaults.alwaysOnTop,
  };
}

export function readSettings() {
  try { return normalizeSettings(JSON.parse(localStorage.getItem('naigua.settings') || '{}')); }
  catch { return { ...defaults }; }
}

export function persistSettings(settings) {
  try { localStorage.setItem('naigua.settings', JSON.stringify(settings)); }
  catch { /* The pet still works when browser storage is unavailable. */ }
}
