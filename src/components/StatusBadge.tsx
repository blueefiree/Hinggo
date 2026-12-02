import { STATUS_LABELS, statusBadgeClass } from '@/lib/status';
import type { ItemStatus } from '@/lib/types';

export function StatusBadge({ status, size = 'md' }: { status: ItemStatus; size?: 'sm' | 'md' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold ${statusBadgeClass(status)} ${
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
