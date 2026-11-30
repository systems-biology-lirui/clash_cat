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
};

/** Paw / accent colours used by the sidebar and stat tiles. */
export const ACCENTS = {
  lilac: { main: '#8C72E0', soft: '#EFEAFB' },
  green: { main: '#3FA57F', soft: '#E3F6EE' },
  orange: { main: '#F29A4A', soft: '#FFF0E1' },
  pink: { main: '#E2607A', soft: '#FFE8ED' },
  violet: { main: '#9C88D8', soft: '#F1ECFB' },
} as const;

/** Rule-type chip colours. */
export const RULE_CHIP: Record<string, { bg: string; ink: string }> = {
  'DOMAIN-SUFFIX': { bg: '#EFE9FC', ink: '#4A2F9E' },
  'DOMAIN-KEYWORD': { bg: '#FFF0E1', ink: '#8A4A10' },
  GEOSITE: { bg: '#E3F6EE', ink: '#1F6B50' },
  MATCH: { bg: '#EEEDF2', ink: '#4A4560' },
};

/** Strength of the fur-edge displacement filter (0 = smooth). */
export const FUR_SCALE = 5;
