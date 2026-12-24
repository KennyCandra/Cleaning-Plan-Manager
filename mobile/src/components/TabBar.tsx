import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius } from '@/theme/tokens';

import { Text } from './Text';

/** The bar is short, so its words grow less than the rest of the app. */
const MAX_TEXT_SCALE = 1.3;

/** The badge for something the person has to look at. A number only counts what is waiting. */
export const ATTENTION_BADGE = '!';

interface TabBarProps extends BottomTabBarProps {
  /** The route shown as a solid button, because it is the main action. */
  primary: string;
}

export function TabBar({ state, descriptors, emitter, navigateToTab, insets, primary }: TabBarProps) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 8) }]}
    >
      {state.routes.map((route, index) => {
        const { title = route.name, tabBarIcon, tabBarBadge, tabBarAccessibilityLabel } = descriptors[route.key]!.options;
        const focused = state.index === index;
        const isPrimary = route.name === primary;
        const color = isPrimary ? colors.onPrimary : focused ? colors.primary : colors.textSecondary;

        const open = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tabBarAccessibilityLabel ?? title}
            onPress={open}
            style={styles.tab}
          >
            {focused && <View style={[styles.marker, { backgroundColor: colors.primary }]} />}
            <View
              style={[
                styles.item,
                isPrimary && [styles.primary, { backgroundColor: colors.primary, borderColor: focused ? colors.primarySoft : colors.surface }],
              ]}
            >
              {tabBarIcon?.({ focused, color, size: 23 })}
              <Text maxFontSizeMultiplier={MAX_TEXT_SCALE} numberOfLines={1} style={[styles.label, { color }]}>
                {title}
              </Text>
              {tabBarBadge !== undefined && (
                <View style={[styles.badge, { backgroundColor: tabBarBadge === ATTENTION_BADGE ? colors.danger : colors.pending }]}>
                  <Text maxFontSizeMultiplier={1} style={[styles.badgeText, { color: colors.surface }]}>
                    {tabBarBadge}
                  </Text>
                </View>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', paddingHorizontal: 8, borderTopWidth: 1 },
  tab: { flex: 1, alignItems: 'center', paddingTop: 6 },
  marker: { position: 'absolute', top: -1, width: 18, height: 3, borderRadius: 3 },
  item: { minWidth: 64, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: radius.lg },
  // The border is a gap around the button, which lights up while its tab is open.
  primary: { minWidth: 78, minHeight: 60, paddingHorizontal: 6, borderWidth: 3, borderRadius: 15 },
  label: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16 },
  badge: { position: 'absolute', top: 0, right: 8, minWidth: 19, height: 19, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderRadius: radius.pill },
  badgeText: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 15 },
});
