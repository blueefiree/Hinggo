import { createAdminClient } from '@/lib/supabase/server';
import { formatDateTime } from '@/lib/format';
import type { NotificationRow } from '@/lib/types';

export const revalidate = 0;

export default async function NotifikasiPage() {
  const admin = createAdminClient();
  const { data } = await admin.from('notification_log').select('*').order('created_at', { ascending: false }).limit(200);
  const rows = (data ?? []) as NotificationRow[];
  const failed = rows.filter((r) => r.email_status === 'gagal');
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-h2 font-bold text-ink">Log notifikasi</h1>
        <p className="text-sm text-gray-500">
          {rows.length} catatan · {failed.length} email gagal terkirim (tanpa percobaan ulang otomatis).
        </p>
      </div>
      {failed.length > 0 && (
        <div className="rounded-card border border-danger/30 bg-danger-bg p-4 text-sm text-danger">
          SMTP belum dikonfigurasi atau gagal: atur SMTP_HOST/SMTP_USER/SMTP_PASS di environment produksi. Penanda
          dasbor tetap berfungsi.
        </div>
      )}
      <div className="overflow-x-auto rounded-card border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-left text-gray-700">
            <tr>
              <th className="px-4 py-3 font-medium">Waktu</th>
              <th className="px-4 py-3 font-medium">Peristiwa</th>
              <th className="px-4 py-3 font-medium">Judul</th>
              <th className="px-4 py-3 font-medium">Kanal</th>
              <th className="px-4 py-3 font-medium">Status email</th>
              <th className="px-4 py-3 font-medium">Error</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{formatDateTime(r.created_at)}</td>
                <td className="px-4 py-3 text-gray-700">{r.event}</td>
                <td className="px-4 py-3 text-ink">{r.title}</td>
                <td className="px-4 py-3">{r.channel}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    r.email_status === 'terkirim' ? 'bg-success-bg text-success'
                    : r.email_status === 'gagal' ? 'bg-danger-bg text-danger' : 'bg-gray-100 text-gray-700'
                  }`}>
                    {r.email_status ?? '-'}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-gray-500 max-w-[300px] truncate">{r.error ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
