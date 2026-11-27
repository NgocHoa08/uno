import { Language } from '../i18n/translations';

export type TableTheme = 'royal-blue' | 'emerald-casino' | 'neon-night';
export type CardBackStyle = 'classic-uno' | 'gold-vip' | 'cyber-violet';

export interface PlayerProfile {
  name: string;
  avatar: string;
  coins: number;
  xp: number;
  wins: number;
  matches: number;
  currentStreak: number;
  bestStreak: number;
  soundEnabled: boolean;
  colorblindMode: boolean;
  language: Language;
  tableTheme: TableTheme;
  cardBack: CardBackStyle;
}

const STORAGE_KEY = 'uno_fb_arcade_profile_v1';

export const AVATAR_CHOICES = ['😎', '🦊', '🐼', '🐯', '👑', '🔥', '🚀', '🐉', '🎮', '💎'];

export const DEFAULT_PROFILE: PlayerProfile = {
  name: 'Player',
  avatar: '😎',
  coins: 2500,
  xp: 0,
  wins: 0,
  matches: 0,
  currentStreak: 0,
  bestStreak: 0,
  soundEnabled: true,
  colorblindMode: false,
  language: 'vi',
  tableTheme: 'royal-blue',
  cardBack: 'classic-uno',
};

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return { ...DEFAULT_PROFILE, ...parsed };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function getLevelFromXp(xp: number): { level: number; currentXp: number; nextLevelXp: number } {
  const level = Math.floor(xp / 250) + 1;
  return {
    level,
    currentXp: xp % 250,
    nextLevelXp: 250,
  };
}
