import { ICONS as SHARED_ICONS } from '@shared/icons';
import type { ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';

/** Icons only this app needs, drawn like the shared ones. */
const ICONS = {
  ...SHARED_ICONS,
  chevronDown: 'M6 9l6 6 6-6',
  chevronUp: 'M6 15l6-6 6 6',
  filter: 'M2 4h20l-8 9v6l-4 2v-8z',
} as const;

export type IconName = keyof typeof ICONS;

interface IconProps {
  name: IconName;
  color: ColorValue;
  size?: number;
  strokeWidth?: number;
}

export const Icon = ({ name, color, size = 20, strokeWidth = 1.9 }: IconProps) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d={ICONS[name]} />
  </Svg>
);
