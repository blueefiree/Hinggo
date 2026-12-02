'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  { href: '/', label: 'Beranda', icon: '/assets/icon-house.svg' },
  { href: '/katalog', label: 'Jelajah', icon: '/assets/icon-search-20.svg' },
  { href: '/pesanan', label: 'Transaksi', icon: '/assets/icon-receipt.svg' },
  { href: '/profil', label: 'Akun', icon: '/assets/icon-user.svg' },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 lg:hidden">
      <div className="flex items-center justify-around h-[74px] px-5">
        {ITEMS.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} className="flex flex-col items-center gap-1.5 pt-4 pb-3 min-w-[44px]">
              <span
                className={`w-5 h-5 ${active ? 'opacity-100' : 'opacity-60'}`}
                style={{
                  backgroundColor: active ? '#FFC629' : '#1A1A1A',
                  maskImage: `url(${item.icon})`,
                  WebkitMaskImage: `url(${item.icon})`,
                  maskSize: 'contain',
                  WebkitMaskSize: 'contain',
                  maskRepeat: 'no-repeat',
                  WebkitMaskRepeat: 'no-repeat',
                  maskPosition: 'center',
                  WebkitMaskPosition: 'center',
                }}
              />
              <span className={`text-xs ${active ? 'text-ink font-semibold' : 'text-gray-700 font-medium'}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
