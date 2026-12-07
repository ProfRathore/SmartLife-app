import type { ColorPalette, DisplayDensity, LayoutWidth, UiScale } from '../types/smartlife';

export interface PaletteOption {
  id: ColorPalette;
  name: string;
  subtitle: string;
  primary: string;
  secondary: string;
  tertiary: string;
  darkAccent: string;
}

export const COLOR_PALETTES: PaletteOption[] = [
  {
    id: 'cobalt',
    name: 'Cobalt Precision',
    subtitle: 'Sapphire primary · Cyan & Indigo analytics',
    primary: '#2563EB',
    secondary: '#0891B2',
    tertiary: '#4F46E5',
    darkAccent: '#3B82F6',
  },
  {
    id: 'emerald',
    name: 'Verdant Mint',
    subtitle: 'Mineral emerald · Seafoam & Amber accents',
    primary: '#059669',
    secondary: '#0D9488',
    tertiary: '#D97706',
    darkAccent: '#10B981',
  },
  {
    id: 'teal',
    name: 'Oceanic Teal',
    subtitle: 'Deep teal · Azure & Slate harmony',
    primary: '#0F766E',
    secondary: '#0284C7',
    tertiary: '#6366F1',
    darkAccent: '#14B8A6',
  },
  {
    id: 'violet',
    name: 'Royal Indigo',
    subtitle: 'Iris indigo · Plum & Rose highlights',
    primary: '#4F46E5',
    secondary: '#7C3AED',
    tertiary: '#E11D48',
    darkAccent: '#818CF8',
  },
  {
    id: 'amber',
    name: 'Solaris Amber',
    subtitle: 'Warm bronze · Terracotta & Sage tones',
    primary: '#B45309',
    secondary: '#EA580C',
    tertiary: '#059669',
    darkAccent: '#F59E0B',
  },
  {
    id: 'crimson',
    name: 'Crimson Editorial',
    subtitle: 'Rose crimson · Amber & Sapphire accents',
    primary: '#BE123C',
    secondary: '#D97706',
    tertiary: '#2563EB',
    darkAccent: '#FB7185',
  },
];

export const LAYOUT_WIDTH_OPTIONS: Array<{
  id: LayoutWidth;
  label: string;
  detail: string;
  containerClass: string;
}> = [
  {
    id: 'boxed',
    label: 'Focused (1152px)',
    detail: 'Centered reading column for laptops',
    containerClass: 'max-w-6xl',
  },
  {
    id: 'wide',
    label: 'Wide (1536px)',
    detail: 'Balanced 1440p+ multi-column fit',
    containerClass: 'max-w-[1536px]',
  },
  {
    id: 'full',
    label: 'Full Screen (100%)',
    detail: 'Edge-to-edge fill for ultrawide displays',
    containerClass: 'max-w-none',
  },
];

export const DENSITY_OPTIONS: Array<{ id: DisplayDensity; label: string; detail: string }> = [
  { id: 'compact', label: 'Compact', detail: 'Tighter spacing & higher data density' },
  { id: 'comfortable', label: 'Balanced', detail: 'Standard rhythm across screens' },
  { id: 'spacious', label: 'Spacious', detail: 'Extra breathing room on large displays' },
];

export const UI_SCALE_OPTIONS: Array<{ id: UiScale; label: string; detail: string }> = [
  { id: '90', label: '90% Crisp', detail: 'Fits more columns on 1080p/13" screens' },
  { id: '100', label: '100% Native', detail: 'Default 16px typographic scale' },
  { id: '110', label: '110% Large', detail: 'Larger text & targets for 4K/HiDPI' },
];

export function containerMaxWidthClass(layoutWidth: LayoutWidth | undefined): string {
  return LAYOUT_WIDTH_OPTIONS.find((opt) => opt.id === layoutWidth)?.containerClass ?? 'max-w-[1536px]';
}
