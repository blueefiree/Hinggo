'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/consignor', label: 'Barang titipan saya' },
  { href: '/titip-jual', label: 'Ajukan titip jual' },
];

export function ConsignorNav({ nama }: { nama?: string }) {
  const pathname = usePathname();
  return (
    <div className="bg-yellow-50 border-b border-yellow-100">
      <div className="max-w-[1440px] mx-auto px-5 lg:px-20 py-2.5 flex flex-wrap items-center gap-x-6 gap-y-1 text-[13px]">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={pathname === t.href ? 'text-ink font-semibold underline underline-offset-4' : 'text-gray-500 hover:text-ink'}
          >
            {t.label}
          </Link>
        ))}
        {nama && <span className="text-gray-500">Ruang penjual · {nama}</span>}
      </div>
    </div>
  );
}
