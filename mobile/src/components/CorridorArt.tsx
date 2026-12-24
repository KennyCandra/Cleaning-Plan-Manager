import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { brand } from '@/theme/tokens';

const HEIGHT = 146;

/** Painted in this order: walls and floor, then doors, windows, light and the sign on the wall. */
const SHAPES: readonly { fill: string; d: string; opacity?: number }[] = [
  { fill: '#293FB3', d: 'M0 3 190 147 360 52V376H0Z' },
  { fill: '#3D56C8', d: 'M0 3 190 147V270L0 376Z' },
  { fill: '#233BAA', d: 'M360 52 190 147V270L360 376Z' },
  { fill: '#94B1FF', d: 'M190 245 360 344V376H0V352Z' },
  { fill: '#5876E4', d: 'M360 240 190 245 360 344Z' },
  { fill: '#D9E2FF', d: 'M158 130h62v128h-62z' },
  { fill: '#7895F7', d: 'M158 130 0 3H40l146 127Z', opacity: 0.35 },
  { fill: '#182F96', d: 'M13 73 97 121V292L13 345Z' },
  { fill: '#7896FF', d: 'M13 73 30 83V335L13 345Z' },
  { fill: '#AFC4FF', d: 'M114 133 145 150V266L114 284Z' },
  { fill: '#17309B', d: 'M120 136 145 150V266L120 280Z' },
  { fill: '#233BA5', d: 'M172 163h32v95h-32z' },
  { fill: '#6687EE', d: 'M204 163 187 176V252L204 258Z' },
  { fill: '#6989EE', d: 'M360 68 277 114V285L360 334Z' },
  { fill: '#BBCEFF', d: 'M360 81 288 121V281L360 322Z' },
  { fill: '#263EA9', d: 'M360 115 288 144V164L360 144ZM360 179 288 189V206L360 205Z' },
  { fill: '#789AFF', d: 'M234 151 261 137V282L234 266Z' },
  { fill: '#E1E9FF', d: 'M289 281 360 322 274 376H184ZM233 266 261 282 154 370 123 362ZM158 258H171L0 375V354Z', opacity: 0.86 },
];

const LINES: readonly { stroke: string; width: number; d: string; opacity?: number }[] = [
  { stroke: '#D9E2FF', width: 1.2, d: 'M0 352 158 258H220L360 341M158 130V259M220 130V259M0 4 158 130H220L360 52M190 259 183 376', opacity: 0.66 },
  { stroke: '#788DFF', width: 2.5, d: 'M36 88V332M134 148V271M75 176v29' },
  { stroke: '#738AFA', width: 1, d: 'M0 23 112 113M360 23 220 110' },
];

/** The corridor above the sign-in forms. Decorative, so screen readers skip it. */
export const CorridorArt = () => (
  <View style={styles.crop} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <View style={styles.art}>
      <Svg width="100%" height="100%" viewBox="0 0 360 376">
        {SHAPES.map((shape) => (
          <Path key={shape.d} {...shape} />
        ))}
        {LINES.map(({ width, ...line }) => (
          <Path key={line.d} fill="none" strokeWidth={width} {...line} />
        ))}
      </Svg>
    </View>
  </View>
);

const styles = StyleSheet.create({
  crop: { height: HEIGHT, overflow: 'hidden', backgroundColor: brand.deepBlue },
  art: { position: 'absolute', right: 0, bottom: -HEIGHT * 0.48, left: 0, aspectRatio: 360 / 376 },
});
