'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export function NavbarUser({ profile }: { profile: { nama: string; is_admin: boolean } | null }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  if (!profile) {
    return (
      <Link href="/masuk" className="btn-primary whitespace-nowrap">
        Masuk
      </Link>
    );
  }

  const firstName = profile.nama.split(' ')[0] || 'Akun';

  async function logout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setOpen(false);
    router.push('/');
    router.refresh();
  }

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="btn-primary whitespace-nowrap">
        {firstName}
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-48 rounded-xl border border-gray-200 bg-white shadow-lg py-1 z-50">
          <Link href="/profil" className="block px-4 py-2 text-sm hover:bg-gray-100" onClick={() => setOpen(false)}>
            Profil & rekening
          </Link>
          <Link href="/pesanan" className="block px-4 py-2 text-sm hover:bg-gray-100" onClick={() => setOpen(false)}>
            Pesanan saya
          </Link>
          <Link href="/consignor" className="block px-4 py-2 text-sm hover:bg-gray-100" onClick={() => setOpen(false)}>
            Barang titipan saya
          </Link>
          {profile.is_admin && (
            <Link href="/admin" className="block px-4 py-2 text-sm hover:bg-gray-100" onClick={() => setOpen(false)}>
              Dasbor admin
            </Link>
          )}
          <button onClick={logout} className="block w-full text-left px-4 py-2 text-sm text-danger hover:bg-gray-100">
            Keluar
          </button>
        </div>
      )}
    </div>
  );
}
