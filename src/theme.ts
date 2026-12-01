import type { Fur } from './types';

/** Colours of one cat coat. `dark` is used for ears and the head's rim. */
export interface FurPalette {
  fur: string;
  dark: string;
  light: string;
  eye: string;
  /** Inner-ear colour (defaults to pink). */
  inner?: string;
  /** Whisker colour (defaults to a soft ink). */
  whisker?: string;
  /** Inset outline so very light cats stay visible on white. */
  ring?: string;
}

export const FURS: Record<Fur, FurPalette> = {
  ginger: { fur: '#F6B26B', dark: '#E08A3C', light: '#FFE2C2', eye: '#2A2340' },
  grey: { fur: '#B8B2C6', dark: '#8F88A3', light: '#ECE9F2', eye: '#2A2340' },
  siamese: { fur: '#F3E3C9', dark: '#8B6B55', light: '#FFF8EC', eye: '#3C6FB8' },
  black: {
    fur: '#3B3548',
    dark: '#26212F',
    light: '#5E566E',
    eye: '#F7D154',
    inner: '#B9707F',
    whisker: 'rgba(255,255,255,0.55)',
  },
  white: { fur: '#FFFFFF', dark: '#E4DDF0', light: '#FFFFFF', eye: '#2A2340', ring: '#E0D8EE' },
  lilac: { fur: '#C9BCEB', dark: '#9C88D8', light: '#F3EEFD', eye: '#2A2340' },
  cream: { fur: '#F1D8AA', dark: '#C9A66E', light: '#FFF0CD', eye: '#57402D' },
  sage: { fur: '#A8C8AC', dark: '#769F81', light: '#DDECDD', eye: '#2F483C' },
  rose: { fur: '#E3A8B9', dark: '#BA758E', light: '#F9D6E2', eye: '#5F3244' },
  sky: { fur: '#A8C5DE', dark: '#749BBC', light: '#DCECFB', eye: '#304960' },
};

/**
 * Identity colour of each coat. A cat's yarn bands, collar, rule dots and the
 * icons of the websites it carries all use it, so "which cat" reads at a glance.
 * `ink` is dark enough for text and icons on `soft`.
 */
export const COAT_COLORS: Record<Fur, { band: string; soft: string; ink: string }> = {
  ginger: { band: '#F0A050', soft: '#FFEBD6', ink: '#8A4A10' },
  grey: { band: '#7D93C4', soft: '#E6ECF7', ink: '#33466E' },
  siamese: { band: '#B08968', soft: '#F3E9E0', ink: '#6B4A33' },
  black: { band: '#5E4E86', soft: '#E9E5F2', ink: '#3A2F57' },
  white: { band: '#B9B2CB', soft: '#F1EFF6', ink: '#4A4560' },
  lilac: { band: '#9C88D8', soft: '#F1ECFB', ink: '#4A2F9E' },
  cream: { band: '#CAA267', soft: '#F8EBD7', ink: '#694922' },
  sage: { band: '#76A88A', soft: '#E2F1E7', ink: '#305640' },
  rose: { band: '#CB8EA4', soft: '#FAE8EF', ink: '#723D51' },
  sky: { band: '#7CA7CB', soft: '#E4F1FB', ink: '#355573' },
};

/** Basket colours: wicker stripes, the latency track and the group label pill. */
export const WICKER = { light: '#F3EADF', dark: '#EADDCD', track: '#CDBBA5', ink: '#6B4A33' } as const;

/** Paw / accent colours used by the sidebar and stat tiles. */
export const ACCENTS = {
  lilac: { main: '#8C72E0', soft: '#EFEAFB' },
  green: { main: '#3FA57F', soft: '#E3F6EE' },
  orange: { main: '#F29A4A', soft: '#FFF0E1' },
  pink: { main: '#E2607A', soft: '#FFE8ED' },
  violet: { main: '#9C88D8', soft: '#F1ECFB' },
} as const;

/** Rule-type chip colours (rule list, gate numbers). */
export const RULE_CHIP: Record<string, { bg: string; ink: string }> = {
  'DOMAIN-SUFFIX': { bg: '#EFE9FC', ink: '#4A2F9E' },
  'DOMAIN-KEYWORD': { bg: '#FFF0E1', ink: '#8A4A10' },
  GEOSITE: { bg: '#E3F6EE', ink: '#1F6B50' },
  MATCH: { bg: '#EEEDF2', ink: '#4A4560' },
};

/** Strength of the fur-edge displacement filter (0 = smooth). */
export const FUR_SCALE = 5;
