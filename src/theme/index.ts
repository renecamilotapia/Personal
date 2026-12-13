import { useColorScheme } from 'react-native';

const light = {
  background: '#F4F5F7',
  surface: '#FFFFFF',
  surfaceAlt: '#ECEEF2',
  text: '#14161A',
  textMuted: '#5F6672',
  border: '#DADDE3',
  primary: '#2F6BFF',
  primaryText: '#FFFFFF',
  danger: '#D93A3A',
  success: '#1E9E5A',
  warning: '#D98A1E',
};

const dark: typeof light = {
  background: '#0E0F12',
  surface: '#181A1F',
  surfaceAlt: '#22252C',
  text: '#F2F3F5',
  textMuted: '#9AA1AD',
  border: '#2D3038',
  primary: '#5B8CFF',
  primaryText: '#FFFFFF',
  danger: '#FF6464',
  success: '#3CC97E',
  warning: '#F2A93B',
};

export type Theme = typeof light;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 6, md: 10, lg: 14, pill: 999 } as const;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}
