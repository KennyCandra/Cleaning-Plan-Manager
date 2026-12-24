/** Design tokens of the "Wayfinding" design. The dashboard has the same colours in `dashboard/src/index.css`. */

export interface Palette {
  /** The warm paper behind everything. */
  ground: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  /** Outlines that must be seen on their own: inputs, checkboxes, dashed lines. */
  borderStrong: string;
  ink: string;
  textSecondary: string;

  primary: string;
  /** Text on `primary`, which turns light in the dark theme. */
  onPrimary: string;
  primarySoft: string;

  // Each status has a strong colour for text and icons, and a soft one to put them on.
  success: string;
  successSoft: string;
  late: string;
  lateSoft: string;
  danger: string;
  dangerSoft: string;
  /** Violet always means "on this phone, not on the server yet". */
  pending: string;
  pendingSoft: string;

  /** Dims the screen behind a bottom sheet. */
  overlay: string;
}

const light: Palette = {
  ground: '#F6F4EE',
  surface: '#FFFEFB',
  surfaceMuted: '#EEEBE3',
  border: '#DFDDD6',
  borderStrong: '#7B808B',
  ink: '#171D2C',
  textSecondary: '#525967',

  primary: '#2343C9',
  onPrimary: '#FFFFFF',
  primarySoft: '#E7EDFF',

  success: '#00634B',
  successSoft: '#DCF4E9',
  late: '#834400',
  lateSoft: '#FFF0D0',
  danger: '#AB2336',
  dangerSoft: '#FFE7E9',
  pending: '#6535A1',
  pendingSoft: '#F0E8FF',

  overlay: 'rgba(15, 22, 42, 0.4)',
};

const dark: Palette = {
  ground: '#111622',
  surface: '#191F2C',
  surfaceMuted: '#252D3C',
  border: '#354054',
  borderStrong: '#828DA6',
  ink: '#F4F5FC',
  textSecondary: '#B5BDCF',

  primary: '#AABEFF',
  onPrimary: '#10192F',
  primarySoft: '#253459',

  success: '#78E3B8',
  successSoft: '#133C32',
  late: '#FFD18C',
  lateSoft: '#483118',
  danger: '#FFA5AF',
  dangerSoft: '#4B202B',
  pending: '#D0B0FF',
  pendingSoft: '#392653',

  overlay: 'rgba(0, 0, 0, 0.62)',
};

export const palettes = { light, dark } as const;
export type ColorScheme = keyof typeof palettes;

/** The sign-in header and the camera look the same in both themes. */
export const brand = {
  deepBlue: '#172E95',
  white: '#FFFFFF',
  lens: '#151922',
  lensShade: 'rgba(8, 12, 22, 0.6)',
  lensControl: 'rgba(255, 255, 255, 0.19)',
  lensControlBorder: 'rgba(255, 255, 255, 0.44)',
} as const;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  displaySemibold: 'SpaceGrotesk_600SemiBold',
  displayBold: 'SpaceGrotesk_700Bold',
} as const;

export const radius = { sm: 7, md: 10, lg: 12, xl: 16, sheet: 24, pill: 999 } as const;

/** The shape of a floor plate: square corners with one large round one. */
export const plateCorners = (corner: number, large: number) => ({ borderRadius: corner, borderTopRightRadius: large });
