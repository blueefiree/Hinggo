import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { Logo } from './Logo';
import { NavbarUser } from './NavbarUser';

/** Navbar desktop Figma: padding 16/80, gap 32, search pill bg gray-100, ikon 22, tombol Masuk. */
export async function Navbar() {
  const supabase = createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  let profile: { nama: string; is_admin: boolean } | null = null;
  if (user) {
    const { data } = await supabase.from('profiles').select('nama,is_admin').eq('id', user.id).single();
    profile = data;
  }

  return (
    <header className="w-full bg-white border-b border-gray-200">
      <div className="max-w-[1440px] mx-auto flex items-center gap-8 px-5 py-4 lg:px-20">
        <Logo />
        <form action="/katalog" className="hidden lg:flex flex-1 items-center gap-2.5 h-11 rounded-xl bg-gray-100 px-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/icon-search.svg" alt="" className="w-[18px] h-[18px] opacity-60" />
          <input
            name="q"
            placeholder="Cari RAM, SSD, GPU..."
            className="flex-1 bg-transparent text-sm text-ink placeholder:text-gray-500 focus:outline-none"
          />
        </form>
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-gray-700">
          <Link href="/katalog" className="hover:text-ink">Kategori</Link>
          <Link href="/katalog?promo=1" className="hover:text-ink">Promo</Link>
          <Link href="/titip-jual" className="hover:text-ink">Titip jual</Link>
        </nav>
        <div className="hidden lg:flex items-center gap-5">
          <Link href="/chat" aria-label="Chat">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/icon-chat.svg" alt="Chat" className="w-[22px] h-[22px]" />
          </Link>
          <Link href="/keranjang" aria-label="Keranjang">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/icon-cart.svg" alt="Keranjang" className="w-[22px] h-[22px]" />
          </Link>
        </div>
        <NavbarUser profile={profile} />
      </div>
    </header>
  );
}
