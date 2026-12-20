import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontFamily, FontSize, Radius, MAX_FONT_SCALE } from '@/constants/theme';

import { homeStyles } from './homeStyles';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface QuickAction {
  label: string;
  icon: IconName;
  badge?: number;
  onPress: () => void;
}

/** Menu cepat 4 kolom di bawah kartu kontribusi. */
export function QuickActions({ actions }: { actions: QuickAction[] }) {
  return (
    <View style={styles.row}>
      {actions.map((action) => (
        <Pressable
          key={action.label}
          accessibilityRole="button"
          accessibilityLabel={action.badge ? `${action.label}, ${action.badge} aktif` : action.label}
          onPress={action.onPress}
          style={({ pressed }) => [styles.item, pressed && homeStyles.pressed]}>
          <View style={styles.iconBox}>
            <MaterialCommunityIcons name={action.icon} size={24} color={Colors.primaryDark} />
            {action.badge ? (
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={styles.badge} accessibilityElementsHidden importantForAccessibility="no">
                {action.badge > 99 ? '99+' : action.badge}
              </Text>
            ) : null}
          </View>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE.tight} style={styles.label}>{action.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  item: { flex: 1, minHeight: 48, alignItems: 'center', gap: 6 },
  iconBox: { width: 52, height: 52, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primarySoft },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.background,
    overflow: 'hidden',
    backgroundColor: Colors.badge,
    color: Colors.surface,
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.caption,
    lineHeight: 16,
    textAlign: 'center',
  },
  label: { color: Colors.text, fontFamily: FontFamily.body, fontSize: FontSize.caption, lineHeight: 16, textAlign: 'center' },
});
