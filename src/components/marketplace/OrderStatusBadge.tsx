import { StyleSheet, Text } from 'react-native';

import { Colors, FontFamily, Radius, Spacing } from '@/constants/theme';
import { ORDER_STATUS_LABEL } from '@/shared/orderStatus';
import type { OrderStatus } from '@/shared/types/supabase';

const TONE: Record<OrderStatus, { bg: string; fg: string }> = {
  unpaid: { bg: '#FCEBDD', fg: '#A3541D' },
  paid: { bg: Colors.primaryLight, fg: Colors.primary },
  packed: { bg: Colors.primaryLight, fg: Colors.primary },
  shipped: { bg: '#E1EEF2', fg: '#245B6B' },
  completed: { bg: Colors.forest, fg: Colors.surface },
  cancelled: { bg: '#EEEEEE', fg: '#5E5E5E' },
  return_requested: { bg: '#F8E9E6', fg: Colors.danger },
  returned: { bg: '#EEEEEE', fg: '#5E5E5E' },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const tone = TONE[status];
  return <Text style={[styles.badge, { backgroundColor: tone.bg, color: tone.fg }]}>{ORDER_STATUS_LABEL[status]}</Text>;
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    overflow: 'hidden',
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
});
