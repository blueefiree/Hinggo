import Link from 'next/link';
import { Logo } from './Logo';

const COLS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: 'Belanja',
    links: [
      { label: 'RAM', href: '/katalog?kategori=RAM' },
      { label: 'SSD', href: '/katalog?kategori=SSD' },
      { label: 'GPU', href: '/katalog?kategori=GPU' },
    ],
  },
  {
    title: 'Bantuan',
    links: [
      { label: 'Pusat Bantuan', href: '/kebijakan' },
      { label: 'Chat CS', href: '/chat' },
      { label: 'Cara titip jual', href: '/titip-jual' },
      { label: 'Pengembalian', href: '/kebijakan#retur' },
    ],
  },
  {
    title: 'Hingo',
    links: [
      { label: 'Tentang Kami', href: '/kebijakan' },
      { label: 'Titip jual di Hingo', href: '/titip-jual' },
      { label: 'Kebijakan Privasi', href: '/kebijakan#privasi' },
      { label: 'Syarat & Ketentuan', href: '/kebijakan#syarat' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="bg-ink">
      <div className="max-w-[1440px] mx-auto px-5 py-10 lg:px-20 lg:py-14 flex flex-col gap-10 lg:flex-row lg:gap-20">
        <div className="lg:w-[360px] flex flex-col gap-3">
          <Logo variant="light" />
          <p className="text-[13px] leading-5 text-gray-300">
            Layanan konsinyasi peripheral komputer. Kami cek, simpan, pasarkan lewat media sosial, dan kirim barang
            titipan ke pembeli.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-12 gap-y-8 lg:gap-20">
          {COLS.map((col) => (
            <div key={col.title} className="flex flex-col gap-3 min-w-[120px]">
              <p className="text-sm font-bold text-yellow-500">{col.title}</p>
              {col.links.map((l) => (
                <Link key={l.label} href={l.href} className="text-[13px] leading-5 text-gray-300 hover:text-white">
                  {l.label}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}
