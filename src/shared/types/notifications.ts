import type { NotificationCategory } from '@/shared/notificationRoutes';

export interface NotificationDto {
  id: number;
  title: string;
  body: string;
  category: NotificationCategory;
  /** Layar tujuan di aplikasi (path Expo Router). */
  url: string;
  /** Kode pesanan untuk notifikasi lama dari web (dicari id-nya saat diketuk). */
  orderCode: string | null;
  read: boolean;
  createdAt: string;
}

export interface PushPrefs {
  orders: boolean;
  deposits: boolean;
  news: boolean;
}
