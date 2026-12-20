import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Colors, FontFamily, FontSize, Radius, Spacing } from '@/constants/theme';

interface EmptyStateProps {
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  title: string;
  message?: string;
  /** Aksi lanjutan, mis. "Tambah produk". */
  action?: { label: string; onPress: () => void };
}

/** Keadaan kosong seragam (Week 14): ikon + teks + aksi. */
export function EmptyState({ icon, title, message, action }: EmptyStateProps) {
  return (
    <View style={styles.box}>
      <View style={styles.icon}>
        <MaterialCommunityIcons name={icon} size={30} color={Colors.primaryDark} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {action ? (
        <Button size="md" onPress={action.onPress}>
          {action.label}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: Spacing.md, padding: Spacing.xl, borderRadius: Radius.lg, backgroundColor: Colors.surface },
  icon: { width: 60, height: 60, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primarySoft },
  title: { color: Colors.text, fontFamily: FontFamily.semiBold, fontSize: FontSize.title, textAlign: 'center' },
  message: { color: Colors.textSecondary, fontFamily: FontFamily.body, fontSize: FontSize.body, lineHeight: 21, textAlign: 'center' },
});
