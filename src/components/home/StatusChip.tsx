import { StatusChip } from '@/components/common/StatusChip';
import type { ToneName } from '@/constants/theme';
import type { DepositStatus } from '@/shared/types/deposits';

/** Label status setoran (sama dengan web). Tidak ada "jadwal": user datang langsung ke TPS lalu ditimbang. */
export const DEPOSIT_STATUS_LABEL: Record<DepositStatus, string> = {
  scheduled: 'Menunggu ditimbang',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

const DEPOSIT_TONE: Record<DepositStatus, ToneName> = { scheduled: 'warning', completed: 'success', cancelled: 'danger' };

/** Chip status setoran, memakai StatusChip bersama. */
export function DepositStatusChip({ status }: { status: DepositStatus }) {
  return <StatusChip label={DEPOSIT_STATUS_LABEL[status]} tone={DEPOSIT_TONE[status]} />;
}
