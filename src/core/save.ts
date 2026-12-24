// Progress lives in this browser. Every read and write is guarded: storage can be missing or full.
export interface SaveData {
  v: 1; day: number; hour: number; x: number; z: number; done: string[]; active: { id: string; step: number } | null;
  friends: Record<string, number>; reputation: number; seen: string[]; photos: Record<string, string>; items: Record<string, number>; dog: boolean;
}
export interface Prefs { english: boolean; music: number; sound: number; voice: number; quality: 'auto' | 'low' | 'medium' | 'high' }
export const fresh = (): SaveData => ({ v: 1, day: 1, hour: 6.2, x: -34.5, z: 13.5, done: [], active: null, friends: {}, reputation: 0, seen: [], photos: {}, items: {}, dog: false });
const K = 'matir-gondho-save', P = 'matir-gondho-prefs';
const get = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T; } catch { return null; } };
const put = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const loadSave = (): SaveData | null => { const s = get<SaveData>(K); return s?.v === 1 ? { ...fresh(), ...s } : null; };
export const writeSave = (s: SaveData) => put(K, s) || put(K, { ...s, photos: {} });
export const clearSave = () => { try { localStorage.removeItem(K); } catch { /* nothing stored */ } };
export const loadPrefs = (): Prefs => ({ english: true, music: 0.6, sound: 0.8, voice: 1, quality: 'auto', ...get<Partial<Prefs>>(P) });
export const writePrefs = (p: Prefs) => put(P, p);
