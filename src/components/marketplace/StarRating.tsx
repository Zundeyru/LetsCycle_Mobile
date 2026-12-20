import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

const STAR_COLOR = Colors.star;

/** Tampilan bintang; bila `onChange` ada, bintang bisa ditekan (input ulasan). */
export function StarRating({ value, size = 16, onChange }: { value: number; size?: number; onChange?(value: number): void }) {
  return (
    <View style={styles.row} accessibilityRole={onChange ? 'radiogroup' : 'image'} accessibilityLabel={`${value} dari 5 bintang`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const name = value >= star ? 'star' : value >= star - 0.5 ? 'star-half-full' : 'star-outline';
        const icon = <MaterialCommunityIcons name={name} size={size} color={value >= star - 0.5 ? STAR_COLOR : Colors.secondaryText} />;
        return onChange ? (
          <Pressable
            key={star}
            accessibilityRole="radio"
            aria-checked={value === star}
            accessibilityLabel={`${star} bintang`}
            hitSlop={4}
            onPress={() => onChange(star)}
            style={styles.touch}>
            {icon}
          </Pressable>
        ) : (
          <View key={star}>{icon}</View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  touch: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
