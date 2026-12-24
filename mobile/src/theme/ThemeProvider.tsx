import { useStore } from '@shared/hooks';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { createPersistentStore } from '@/lib/persistentStore';

import { palettes, type ColorScheme, type Palette } from './tokens';

export type ThemePreference = 'system' | ColorScheme;

export const themePreference = createPersistentStore<ThemePreference>('theme', 'system');

interface ThemeValue {
  colors: Palette;
  scheme: ColorScheme;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const preference = useStore(themePreference);
  const scheme: ColorScheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const value = useMemo(() => ({ colors: palettes[scheme], scheme }), [scheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside ThemeProvider');
  return value;
}
