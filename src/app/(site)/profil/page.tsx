import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { ProfileForm } from '@/components/profil/ProfileForm';

export const revalidate = 0;

export default async function ProfilPage() {
  const session = await getSession();
  if (!session) redirect('/masuk?next=/profil');
  const supabase = createServerSupabase();
  const { data: notifications } = await supabase
    .from('notification_log')
    .select('*')
    .eq('recipient_id', session.userId)
    .order('created_at', { ascending: false })
    .limit(10);

  const p = session.profile!;
  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-20 py-6">
      <h1 className="text-h2 font-bold text-ink mb-1">Profil &amp; rekening</h1>
      <p className="text-sm text-gray-500 mb-6">{session.email}</p>

      <ProfileForm profile={p} />

      <div className="mt-8 grid lg:grid-cols-[1fr_360px] gap-6">
        <div className="rounded-card border border-gray-200 p-6">
          <h2 className="text-h3 font-semibold text-ink mb-4">Notifikasi terbaru</h2>
          {(notifications ?? []).length === 0 ? (
            <p className="text-sm text-gray-500">Belum ada notifikasi.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {(notifications ?? []).map((n) => (
                <li key={n.id} className="py-3">
                  <p className={n.read_at ? 'text-sm text-gray-500' : 'text-sm font-semibold text-ink'}>
                    {n.read_at ? '' : '● '}{n.title}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">{n.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-col gap-4">
          <Link href="/pesanan" className="rounded-card border border-gray-200 p-5 hover:border-gray-300">
            <p className="text-base font-bold text-ink">Pesanan saya</p>
            <p className="text-xs text-gray-500">Riwayat pembelian dan statusnya.</p>
          </Link>
          <Link href="/consignor" className="rounded-card border border-gray-200 p-5 hover:border-gray-300">
            <p className="text-base font-bold text-ink">Barang titipan saya</p>
            <p className="text-xs text-gray-500">Dasbor consignor.</p>
          </Link>
          <Link href="/chat" className="rounded-card border border-gray-200 p-5 hover:border-gray-300">
            <p className="text-base font-bold text-ink">Chat admin / CS</p>
            <p className="text-xs text-gray-500">Komunikasi resmi lewat Hingo.</p>
          </Link>
        </div>
      </div>
    </div>
  );
}
