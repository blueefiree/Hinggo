import Link from 'next/link';
import { createServerSupabase } from '@/lib/supabase/server';
import { ProductCard } from '@/components/ProductCard';
import type { Item } from '@/lib/types';

const TRUST = [
  { icon: '/assets/icon-wallet.svg', title: 'Garansi 7 hari', desc: 'Perlindungan untuk pembeli' },
  { icon: '/assets/icon-shield.svg', title: 'Fee Rp10.000 atau 5 persen', desc: 'Biaya layanan titip jual' },
  { icon: '/assets/icon-chat.svg', title: 'Penitipan 60 hari', desc: 'Masa penitipan barang di Hingo' },
  { icon: '/assets/icon-truck.svg', title: 'Pengiriman terlacak', desc: 'Resi otomatis di setiap pesanan' },
];

const STEPS = [
  { n: 1, title: 'Ajukan barang', desc: 'Ajukan barang, harga yang diinginkan, dan harga minimum.' },
  { n: 2, title: 'Screening dan uji oleh Hingo', desc: 'Hingo melakukan screening dan menguji kondisi barang titipan.' },
  { n: 3, title: 'Tayang di katalog', desc: 'Barang yang lolos uji difoto dan ditayangkan di katalog Hingo.' },
  { n: 4, title: 'Dibayar setelah garansi 7 hari', desc: 'Dana consignor cair jika tidak ada klaim pembeli.' },
];

export const revalidate = 0;

export default async function HomePage() {
  const supabase = createServerSupabase();
  const { data } = await supabase
    .from('items')
    .select('id,merek,model,kondisi,list_price,kategori,view_count,created_at')
    .eq('status', 'tayang')
    .order('created_at', { ascending: false })
    .limit(12);
  const items = (data ?? []) as Pick<Item, 'id' | 'merek' | 'model' | 'kondisi' | 'list_price' | 'kategori' | 'view_count' | 'created_at'>[];
  const best = items.slice(0, 4);
  const recommended = items.slice(4, 8);
  const counts: Record<string, number> = { RAM: 0, SSD: 0, GPU: 0 };
  for (const it of items) counts[it.kategori] = (counts[it.kategori] ?? 0) + 1;

  return (
    <div>
      {/* ===== Hero ===== */}
      <section className="px-5 pt-4 pb-4 lg:px-20 lg:pt-8 lg:pb-6">
        <div className="rounded-tile lg:rounded-hero bg-yellow-500 p-5 lg:p-14 flex flex-col lg:flex-row lg:items-center gap-6 lg:gap-12">
          <div className="flex-1 flex flex-col gap-3 lg:gap-5">
            <span className="inline-flex self-start items-center gap-1.5 rounded-full bg-white pl-2.5 pr-3 py-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/icon-shield-16.svg" alt="" className="w-4 h-4" />
              <span className="text-xs font-semibold text-ink">Konsinyasi dikelola tim kami</span>
            </span>
            <h1 className="text-[28px] leading-9 lg:text-[52px] lg:leading-[60px] font-extrabold text-ink">
              Titip jual RAM, SSD, dan GPU bekas, kami yang urus.
            </h1>
            <p className="text-sm lg:text-body-l text-gray-700 max-w-[560px]">
              Jual RAM, SSD, dan GPU bekas tanpa ribet. Kami uji, foto, dan pasarkan sampai tayang. Dana consignor cair
              setelah garansi 7 hari pembeli lewat tanpa klaim.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/katalog" className="btn-dark">Belanja sekarang</Link>
              <Link href="/titip-jual" className="btn-secondary">Cara titip jual</Link>
            </div>
          </div>
          <div className="w-full lg:w-[480px] flex flex-col gap-4">
            <div className="h-[150px] lg:h-[210px] rounded-2xl lg:rounded-3xl bg-white flex items-center justify-center overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/art-ram-tile.svg" alt="RAM" className="w-[220px] lg:w-[300px] h-auto" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="h-[110px] lg:h-[150px] rounded-2xl lg:rounded-3xl bg-white flex items-center justify-center overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/assets/art-ssd-tile.svg" alt="SSD" className="w-[110px] lg:w-[130px] h-auto" />
              </div>
              <div className="h-[110px] lg:h-[150px] rounded-2xl lg:rounded-3xl bg-white flex items-center justify-center overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/assets/art-gpu-tile.svg" alt="GPU" className="w-[110px] lg:w-[130px] h-auto" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Trust ===== */}
      <section className="px-5 py-3 lg:px-20 lg:py-2">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 rounded-tile border border-gray-200 px-4 py-4 lg:px-6 lg:py-5">
          {TRUST.map((t) => (
            <div key={t.title} className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-full bg-yellow-100 flex items-center justify-center shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.icon} alt="" className="w-[22px] h-[22px]" />
              </span>
              <div>
                <p className="text-sm font-bold text-ink">{t.title}</p>
                <p className="text-xs text-gray-500">{t.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ===== Kategori populer ===== */}
      <section className="px-5 pt-6 pb-4 lg:px-20 lg:pt-8 lg:pb-4">
        <div className="flex items-end justify-between mb-5">
          <div>
            <h2 className="text-[22px] lg:text-h2 font-bold text-ink">Kategori populer</h2>
            <p className="text-sm text-gray-500">Mulai dari yang paling dicari</p>
          </div>
          <Link href="/katalog" className="text-sm font-semibold text-ink hover:underline">Lihat semua</Link>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5">
          {(['RAM', 'SSD', 'GPU'] as const).map((k) => (
            <Link
              key={k}
              href={`/katalog?kategori=${k}`}
              className="flex flex-col items-center gap-3 rounded-tile border border-yellow-200 bg-yellow-50 p-5 hover:border-yellow-500 transition-colors"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/assets/art-${k.toLowerCase()}.svg`} alt={k} className="w-[170px] h-[119px] object-contain" />
              <div className="text-center">
                <p className="text-base font-bold text-ink">{k}</p>
                <p className="text-xs text-gray-500">{counts[k] ?? 0} produk</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ===== Produk terlaris ===== */}
      <section className="px-5 pt-6 pb-8 lg:px-20 lg:pt-8 lg:pb-8">
        <div className="flex items-end justify-between mb-5">
          <div>
            <h2 className="text-[22px] lg:text-h2 font-bold text-ink">Produk terlaris</h2>
            <p className="text-sm text-gray-500">Paling banyak dilihat minggu ini</p>
          </div>
          <Link href="/katalog" className="text-sm font-semibold text-ink hover:underline">Lihat semua</Link>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
          {best.map((it) => <ProductCard key={it.id} item={it} />)}
        </div>
      </section>

      {/* ===== Cara kerja ===== */}
      <section className="px-5 pb-8 lg:px-20 lg:pb-8">
        <div className="rounded-tile lg:rounded-hero border border-yellow-200 bg-yellow-50 p-6 lg:p-12 flex flex-col gap-6 lg:gap-8">
          <div className="flex flex-col gap-2">
            <h2 className="text-[22px] lg:text-[30px] font-extrabold text-ink">Titip jual, kami urus sampai terjual</h2>
            <p className="text-sm lg:text-[15px] leading-6 text-gray-700 max-w-[640px]">
              Kamu menitipkan barang ke Hingo. Tim kami menangani pengecekan, penyimpanan, pemasaran media sosial, dan
              pengiriman ke pembeli.
            </p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 lg:gap-5">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-tile bg-white p-5 flex flex-col gap-3">
                <span className="w-9 h-9 rounded-full bg-yellow-500 flex items-center justify-center text-base font-extrabold text-ink">
                  {s.n}
                </span>
                <p className="text-base font-bold text-ink">{s.title}</p>
                <p className="text-[13px] leading-5 text-gray-700">{s.desc}</p>
              </div>
            ))}
          </div>
          <Link href="/titip-jual" className="btn-dark self-start">Mulai pengajuan online</Link>
        </div>
      </section>

      {/* ===== Rekomendasi ===== */}
      {recommended.length > 0 && (
        <section className="px-5 pb-10 lg:px-20 lg:pb-12">
          <div className="flex items-end justify-between mb-5">
            <div>
              <h2 className="text-[22px] lg:text-h2 font-bold text-ink">Rekomendasi untukmu</h2>
              <p className="text-sm text-gray-500">Barang titipan yang dikelola tim kami</p>
            </div>
            <Link href="/katalog" className="text-sm font-semibold text-ink hover:underline">Lihat semua</Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
            {recommended.map((it) => <ProductCard key={it.id} item={it} />)}
          </div>
        </section>
      )}
    </div>
  );
}
