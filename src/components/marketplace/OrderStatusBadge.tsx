import type { StyleProp, TextStyle } from 'react-native';

import { StatusChip } from '@/components/common/StatusChip';
import type { ToneName } from '@/constants/theme';
import { ORDER_STATUS_LABEL } from '@/shared/orderStatus';
import type { OrderStatus } from '@/shared/types/supabase';

/** Nada status pesanan, seragam dengan web: menunggu (kuning), proses (biru-teal), selesai (hijau), batal (abu/merah). */
const TONE: Record<OrderStatus, ToneName> = {
  unpaid: 'warning',
  paid: 'process',
  packed: 'process',
  shipped: 'process',
  completed: 'success',
  cancelled: 'draft',
  return_requested: 'danger',
  returned: 'draft',
};

export function OrderStatusBadge({ status, style }: { status: OrderStatus; style?: StyleProp<TextStyle> }) {
  return <StatusChip label={ORDER_STATUS_LABEL[status]} tone={TONE[status]} style={style} />;
}
