import { useColorScheme } from 'react-native';

/**
 * Nosebridge's brand, shared with the landing page and the docs: monochrome (#303030 in light
 * mode, #D4D4D4 in dark) on neutral grays, with gray hairlines and two accents used sparingly,
 * lime (the highlighter) and coral. Values are the sites' oklch tokens in hex
 * (apps/landing/src/styles/globals.css).
 */
const light = {
  background: '#FAFAFA',
  card: '#FFFFFF',
  fill: '#F5F5F5',
  text: '#0A0A0A',
  textSecondary: '#737373',
  /** Hairlines: card borders and row separators. */
  separator: '#E5E5E5',
  /** The brand colour: buttons, switches, the selected tab. */
  accent: '#303030',
  accentSoft: 'rgba(48, 48, 48, 0.07)',
  onAccent: '#FAFAFA',
  /** Lime, the sites' highlighter. */
  success: '#497D00',
  successSoft: 'rgba(198, 246, 72, 0.4)',
  warning: '#BD6500',
  warningSoft: 'rgba(245, 174, 57, 0.16)',
  /** Coral, the sites' colour for notes and "live". */
  danger: '#E0393A',
  dangerSoft: 'rgba(248, 75, 75, 0.1)',
  /** Behind the camera preview and the display mirror, in both themes. */
  media: '#0A0A0A',
};

export type Colors = typeof light;

const dark: Colors = {
  background: '#0A0A0A',
  card: '#171717',
  fill: '#262626',
  text: '#FAFAFA',
  textSecondary: '#A1A1A1',
  separator: 'rgba(255, 255, 255, 0.1)',
  accent: '#D4D4D4',
  accentSoft: 'rgba(212, 212, 212, 0.12)',
  onAccent: '#171717',
  success: '#C3F344',
  successSoft: 'rgba(195, 243, 68, 0.14)',
  warning: '#F5AE39',
  warningSoft: 'rgba(245, 174, 57, 0.14)',
  danger: '#FF645F',
  dangerSoft: 'rgba(255, 100, 95, 0.14)',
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

/** Tighter than iOS defaults, like the sites' 0.45rem corners. */
export const radius = { small: 6, medium: 8, large: 12 } as const;
export const spacing = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
