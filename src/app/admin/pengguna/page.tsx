import { createAdminClient } from '@/lib/supabase/server';
import { UserActions } from '@/components/admin/AdminActions';
import { formatDate } from '@/lib/format';
import type { Profile } from '@/lib/types';

export const revalidate = 0;

export default async function PenggunaPage() {
  const admin = createAdminClient();
  const { data } = await admin.from('profiles').select('*').order('created_at', { ascending: false });
  const profiles = (data ?? []) as Profile[];
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-h2 font-bold text-ink">Manajemen pengguna</h1>
        <p className="text-sm text-gray-500">
          Akun nonaktif tidak bisa masuk, tetapi data dan riwayatnya tetap tersimpan. Nonaktifkan biasa ditolak bila masih
          ada barang aktif atau pesanan berjalan; gunakan nonaktifkan paksa dengan catatan wajib.
        </p>
      </div>
      <div className="overflow-x-auto rounded-card border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 text-left text-gray-700">
            <tr>
              <th className="px-4 py-3 font-medium">Nama</th>
              <th className="px-4 py-3 font-medium">Email / WhatsApp</th>
              <th className="px-4 py-3 font-medium">Peran</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Terdaftar</th>
              <th className="px-4 py-3 font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {profiles.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 text-ink font-medium">{p.nama || '-'}</td>
                <td className="px-4 py-3 text-gray-700">{p.email}<br /><span className="text-xs text-gray-500">{p.whatsapp}</span></td>
                <td className="px-4 py-3">{p.is_admin ? 'Admin' : 'Pengguna'}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${p.aktif ? 'bg-success-bg text-success' : 'bg-danger-bg text-danger'}`}>
                    {p.aktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-500">{formatDate(p.created_at)}</td>
                <td className="px-4 py-3 w-[240px]">{!p.is_admin && <UserActions userId={p.id} aktif={p.aktif} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
