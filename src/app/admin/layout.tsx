import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { Logo } from '@/components/Logo';

const NAV = [
  { href: '/admin', label: 'Dasbor' },
  { href: '/admin/screening', label: 'Antrean screening' },
  { href: '/admin/transaksi', label: 'Transaksi & pengiriman' },
  { href: '/admin/klaim', label: 'Klaim' },
  { href: '/admin/pembayaran', label: 'Pembayaran consignor' },
  { href: '/admin/chat', label: 'Chat masuk' },
  { href: '/admin/pengaturan', label: 'Pengaturan' },
  { href: '/admin/pengguna', label: 'Manajemen pengguna' },
  { href: '/admin/notifikasi', label: 'Log notifikasi' },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect('/masuk?next=/admin');
  if (!session.profile?.is_admin) {
    return (
      <div className="max-w-[600px] mx-auto px-5 py-20 text-center">
        <h1 className="text-h2 font-bold text-ink mb-2">Akses ditolak</h1>
        <p className="text-sm text-gray-500">Halaman ini hanya untuk admin Hingo.</p>
        <Link href="/" className="btn-primary mt-4">Kembali ke beranda</Link>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-gray-100 lg:flex">
      <aside className="lg:w-[240px] lg:shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-gray-200">
        <div className="p-4 border-b border-gray-200"><Logo size="sm" /></div>
        <nav className="flex lg:flex-col gap-1 p-2 overflow-x-auto">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-ink">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden lg:block p-4 text-xs text-gray-500">
          Masuk sebagai {session.profile?.nama} (admin)
        </div>
      </aside>
      <main className="flex-1 min-w-0 p-4 lg:p-8">{children}</main>
    </div>
  );
}
