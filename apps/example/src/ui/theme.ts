import { useColorScheme } from 'react-native';

const light = {
  background: '#F2F3F7',
  card: '#FFFFFF',
  fill: '#EBECF2',
  text: '#0D0E14',
  textSecondary: '#6A6E7E',
  separator: 'rgba(60, 60, 67, 0.14)',
  accent: '#4F5BFF',
  accentSoft: 'rgba(79, 91, 255, 0.12)',
  onAccent: '#FFFFFF',
  success: '#17944F',
  successSoft: 'rgba(23, 148, 79, 0.12)',
  warning: '#B86E00',
  warningSoft: 'rgba(224, 138, 0, 0.14)',
  danger: '#D92D35',
  dangerSoft: 'rgba(217, 45, 53, 0.1)',
  /** Behind the camera preview and the display mirror, in both themes. */
  media: '#0B0C12',
};

export type Colors = typeof light;

const dark: Colors = {
  background: '#0B0C10',
  card: '#17181E',
  fill: '#23252D',
  text: '#F4F5F9',
  textSecondary: '#9599A8',
  separator: 'rgba(255, 255, 255, 0.09)',
  accent: '#7C83FF',
  accentSoft: 'rgba(124, 131, 255, 0.16)',
  onAccent: '#FFFFFF',
  success: '#3DD68C',
  successSoft: 'rgba(61, 214, 140, 0.14)',
  warning: '#FFB224',
  warningSoft: 'rgba(255, 178, 36, 0.14)',
  danger: '#FF6369',
  dangerSoft: 'rgba(255, 99, 105, 0.14)',
  media: '#000000',
};

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Foreground and background colours for a status tone. */
export function toneColors(colors: Colors, tone: Tone): { fg: string; bg: string } {
  switch (tone) {
    case 'accent':
      return { fg: colors.accent, bg: colors.accentSoft };
    case 'success':
      return { fg: colors.success, bg: colors.successSoft };
    case 'warning':
      return { fg: colors.warning, bg: colors.warningSoft };
    case 'danger':
      return { fg: colors.danger, bg: colors.dangerSoft };
    default:
      return { fg: colors.textSecondary, bg: colors.fill };
  }
}

export const radius = { small: 10, medium: 14, large: 20 } as const;
export const spacing = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
