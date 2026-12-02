import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createServerSupabase, createAdminClient } from '@/lib/supabase/server';
import { getSettings } from '@/lib/settings';
import { artForCategory } from '@/lib/status';
import { rupiah, formatDate, itemCode } from '@/lib/format';
import { photoUrl } from '@/lib/storage';
import { AddToCartButton } from '@/components/produk/AddToCartButton';
import type { Item, TestReport } from '@/lib/types';

export const revalidate = 0;

export default async function ProdukPage({ params }: { params: { id: string } }) {
  const supabase = createServerSupabase();
  const { data } = await supabase.from('items').select('*').eq('id', params.id).single<Item>();
  if (!data) notFound();
  const item = data;

  const available = item.status === 'tayang';
  if (available) {
    // fitur 27: jumlah pembeli yang melihat bertambah saat halaman produk dibuka
    const admin = createAdminClient();
    await admin.from('items').update({ view_count: (item.view_count ?? 0) + 1 }).eq('id', item.id);
  }

  const [{ data: reports }, settings] = await Promise.all([
    supabase.from('test_reports').select('*').eq('item_id', item.id).order('created_at', { ascending: false }).limit(1),
    getSettings(),
  ]);
  const report = (reports?.[0] ?? null) as TestReport | null;
  const photos = (item.photos ?? []).map((p) => photoUrl(p)).filter(Boolean) as string[];
  const cover = photos[0] ?? artForCategory(item.kategori);
  const insurance = (item.list_price ?? 0) > settings.insurance_threshold;

  return (
    <div>
      <div className="max-w-[1440px] mx-auto px-5 lg:px-20 py-5">
        <nav className="text-xs text-gray-500 mb-4">
          <Link href="/katalog" className="hover:underline">Jelajah</Link>
          <span> / </span>
          <Link href={`/katalog?kategori=${item.kategori}`} className="hover:underline">{item.kategori}</Link>
          <span> / </span>
          <span className="text-gray-700">{item.model}</span>
        </nav>

        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12">
          {/* Galeri */}
          <div>
            <div className="w-full aspect-[4/3] rounded-tile overflow-hidden bg-yellow-50 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cover} alt={item.model} className="w-full h-full object-contain" />
            </div>
            {photos.length > 1 && (
              <div className="grid grid-cols-4 gap-3 mt-3">
                {photos.slice(0, 4).map((p, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={p} alt={`Foto ${i + 1}`} className="w-full aspect-square object-cover rounded-xl border border-gray-200" />
                ))}
              </div>
            )}
            <p className="text-xs text-gray-500 mt-3">Foto barang titipan · {photos.length || 0} foto</p>
          </div>

          {/* Info & aksi */}
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap gap-2">
              <span className="chip pointer-events-none chip-active">{item.kondisi}</span>
              <span className="chip pointer-events-none">{available ? 'Stok 1 barang' : 'Tidak tersedia'}</span>
            </div>
            <div>
              <h1 className="text-[28px] lg:text-h1 font-bold text-ink">{item.merek} {item.model}</h1>
              <p className="text-gray-500 mt-2">
                {item.kategori} · {item.kondisi} · Bekas teruji
              </p>
            </div>
            <p className="text-h2 font-extrabold text-ink">{rupiah(item.list_price)}</p>

            <div className="border-t border-gray-200 pt-4 flex flex-col gap-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-700">Dikirim dari</span>
                <span className="text-ink">{settings.shipping_origin}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-700">Ongkir (dummy)</span>
                <span className="text-ink">{rupiah(settings.shipping_fee_dummy)}</span>
              </div>
              {insurance && (
                <div className="flex justify-between">
                  <span className="text-gray-700">Asuransi pengiriman (otomatis)</span>
                  <span className="text-ink">{rupiah(settings.insurance_fee_dummy)}</span>
                </div>
              )}
            </div>

            <div className="rounded-card bg-yellow-50 px-5 py-4 flex gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/icon-shield.svg" alt="" className="w-4 h-4 mt-0.5" />
              <p className="text-[13px] leading-5 text-ink">
                Dicek dan dikirim tim kami. Barang titipan dicek dan disimpan tim Hingo sebelum dijual. Kami mengemas
                dan mengirim pesananmu.
              </p>
            </div>

            <div className="flex flex-col lg:flex-row gap-3">
              <Link href={`/chat?item=${item.id}`} className="btn-secondary flex-1">Chat admin</Link>
              <AddToCartButton itemId={item.id} disabled={!available} />
            </div>
          </div>
        </div>

        {/* Tentang barang + laporan uji */}
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 mt-8">
          <div className="flex flex-col gap-6">
            <div className="rounded-card border border-gray-200 p-6">
              <h2 className="text-h3 font-semibold text-ink mb-4">Tentang barang ini</h2>
              <dl className="text-sm divide-y divide-gray-100">
                <Row label="Kondisi" value={item.kondisi} />
                <Row label="Pemakaian" value={item.lama_pemakaian || '-'} />
                <Row label="Kelengkapan" value={item.kelengkapan || '-'} />
              </dl>
              {item.notes && <p className="text-sm text-gray-700 mt-4">{item.notes}</p>}
              <p className="text-xs text-gray-500 mt-4">
                Diunggah {formatDate(item.created_at)} · Kode barang {itemCode(item.id, item.kategori)}
              </p>
            </div>

            <div className="rounded-card border border-gray-200 p-6">
              <h2 className="text-h3 font-semibold text-ink mb-4">Laporan uji &amp; garansi</h2>
              {report ? (
                <>
                  <dl className="text-sm divide-y divide-gray-100">
                    <Row label="Hasil uji" value={report.passed ? 'Lolos' : 'Tidak lolos'} />
                    {report.checklist.map((c) => (
                      <Row key={c.label} label={c.label} value={c.ok ? 'Lolos' : 'Tidak lolos'} />
                    ))}
                  </dl>
                  <p className="text-xs text-gray-500 mt-4">
                    Diuji {formatDate(report.tested_at)} oleh tim Hingo.
                    {report.youtube_url ? (
                      <>
                        {' '}Video pengujian:{' '}
                        <a href={report.youtube_url} target="_blank" rel="noreferrer" className="underline text-ink">
                          tonton di YouTube
                        </a>
                      </>
                    ) : null}
                  </p>
                </>
              ) : (
                <p className="text-sm text-gray-500">Laporan uji belum tersedia.</p>
              )}
              <p className="text-sm text-gray-700 mt-4">
                Garansi {settings.warranty_days} hari sejak barang diterima pembeli, berlaku untuk cacat tersembunyi
                dan kesalahan Hingo. Klaim diproses admin Hingo.
              </p>
              <p className="text-sm text-gray-700 mt-2">
                Ajukan klaim: unggah foto kerusakan dan tautan video, maksimal {settings.warranty_days} hari setelah
                barang diterima lewat halaman pesanan.
              </p>
            </div>
          </div>
          <div className="hidden lg:block" />
        </div>

        <div className="rounded-card bg-yellow-50 px-5 py-4 flex gap-3 mt-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/icon-shield.svg" alt="" className="w-4 h-4 mt-0.5" />
          <p className="text-[13px] leading-5 text-ink">
            Gunakan pembayaran resmi. Bayar melalui Hingo agar pesanan tercatat. Pengecekan dan pengiriman ditangani
            tim kami. Ada kendala? Hubungi Pusat Bantuan.
          </p>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="text-gray-700">{label}</dt>
      <dd className="text-ink text-right">{value}</dd>
    </div>
  );
}