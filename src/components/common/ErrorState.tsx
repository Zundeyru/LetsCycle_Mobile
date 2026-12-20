import { StateView } from '@/components/common/StateView';

/**
 * Galat memuat data (Week 14): pesan ramah dari classifyError + tombol "Coba lagi".
 * Detail teknis tidak ditampilkan (ada di logger).
 */
export function ErrorState({ message, onRetry }: { message?: string | null; onRetry: () => void }) {
  return <StateView status="error" message={message} onRetry={onRetry} />;
}
