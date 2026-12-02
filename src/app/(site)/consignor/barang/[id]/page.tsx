import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { getSettings } from '@/lib/settings';
import { ConsignorNav } from '@/components/consignor/ConsignorNav';
import { ItemActionPanel } from '@/components/consignor/ItemActionPanel';
import { StatusBadge } from '@/components/StatusBadge';
import { STATUS_LABELS, artForCategory } from '@/lib/status';
import { formatDateTime, itemCode, rupiah } from '@/lib/format';
import { photoUrl } from '@/lib/storage';
import type { Item, ItemReturn, PriceHistoryRow, PriceProposal, StatusHistoryRow } from '@/lib/types';

export const revalidate = 0;

export default async function ConsignorItemPage({ params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) redirect('/masuk');
  const admin = createAdminClient();
  const settings = await getSettings();

  const { data: item } = await admin.from('items').select('*').eq('id', params.id).single<Item>();
  if (!item || item.consignor_id !== session.userId) notFound();

  const [{ data: history }, { data: prices }, { data: proposals }, { data: returns }] = await Promise.all([
    admin.from('status_history').select('*').eq('item_id', item.id).order('created_at', { ascending: true }),
    admin.from('price_history').select('*').eq('item_id', item.id).order('created_at', { ascending: true }),
    admin.from('price_proposals').select('*').eq('item_id', item.id).order('proposed_at', { ascending: true }),
    admin.from('item_returns').select('*').eq('item_id', item.id).order('created_at', { ascending: false }),
  ]);

  const photos = (item.photos ?? []).map((p) => photoUrl(p)).filter(Boolean) as string[];
  const latestReturn = ((returns ?? [])[0] ?? null) as ItemReturn | null;
  const pendingProposals = ((proposals ?? []) as PriceProposal[]);

  return (
    <div>
      <ConsignorNav nama={session.profile?.nama} />
      <div className="max-w-[1440px] mx-auto px-5 lg:px-20 py-6">
        <nav className="text-xs text-gray-500 mb-3">
          <Link href="/consignor" className="hover:underline">Barang titipan saya</Link>
          <span> / </span>
          <span className="text-gray-700">{item.merek} {item.model}</span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div>
            <h1 className="text-h2 font-bold text-ink">{item.merek} {item.model}</h1>
            <p className="text-sm text-gray-500">{itemCode(item.id, item.kategori)} · Diajukan {formatDateTime(item.created_at)}</p>
          </div>
          <StatusBadge status={item.status} />
        </div>

        <div className="grid lg:grid-cols-[1fr_380px] gap-6 items-start">
          <div className="flex flex-col gap-5">
            <div className="rounded-card border border-gray-200 p-6">
              <div className="flex gap-5">
                <div className="w-[140px] h-[110px] rounded-xl bg-yellow-50 flex items-center justify-center shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photos[0] ?? artForCategory(item.kategori)} alt={item.model} className="w-full h-full object-contain p-1" />
                </div>
                <div className="text-sm flex flex-col gap-1">
                  <p className="text-gray-700">Kategori · <span className="text-ink">{item.kategori}</span></p>
                  <p className="text-gray-700">Kondisi · <span className="text-ink">{item.kondisi}</span></p>
                  <p className="text-gray-700">Pemakaian · <span className="text-ink">{item.lama_pemakaian || '-'}</span></p>
                  <p className="text-gray-700">Kelengkapan · <span className="text-ink">{item.kelengkapan || '-'}</span></p>
                  <p className="text-gray-700">Harga diinginkan · <span className="text-ink">{rupiah(item.desired_price)}</span></p>
                  <p className="text-gray-700">Harga minimum · <span className="text-ink">{rupiah(item.min_price)}</span></p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 mt-4 text-sm">
                <span className="rounded-full bg-gray-100 px-3 py-1">Harga tayang: <b>{rupiah(item.list_price)}</b></span>
                <span className="rounded-full bg-gray-100 px-3 py-1">Dilihat: <b>{item.view_count}</b> kali</span>
                {item.first_listed_at && (
                  <span className="rounded-full bg-gray-100 px-3 py-1">
                    Masa penitipan sampai: <b>{formatDateTime(item.consignment_ends_at)}</b>
                  </span>
                )}
              </div>
              {item.status === 'tayang' && <Link href={`/produk/${item.id}`} className="btn-secondary mt-4">Lihat di katalog</Link>}
            </div>

            <div className="rounded-card border border-gray-200 p-6">
              <h2 className="text-h3 font-semibold text-ink mb-4">Riwayat status</h2>
              <ol className="flex flex-col gap-3">
                {((history ?? []) as StatusHistoryRow[]).map((h) => (
                  <li key={h.id} className="flex gap-3">
                    <span className="mt-1.5 w-2 h-2 rounded-full bg-yellow-500 shrink-0" />
                    <div className="text-sm">
                      <p className="text-ink font-medium">
                        {h.old_status ? `${STATUS_LABELS[h.old_status]} → ` : ''}{STATUS_LABELS[h.new_status]}
                      </p>
                      <p className="text-xs text-gray-500">{formatDateTime(h.created_at)} · oleh {h.actor}{h.note ? ` — ${h.note}` : ''}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-card border border-gray-200 p-6">
              <h2 className="text-h3 font-semibold text-ink mb-4">Riwayat harga</h2>
              {((prices ?? []) as PriceHistoryRow[]).length === 0 ? (
                <p className="text-sm text-gray-500">Belum ada perubahan harga.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-500">
                      <th className="pb-2 font-medium">Waktu</th>
                      <th className="pb-2 font-medium">Harga</th>
                      <th className="pb-2 font-medium">Alasan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {((prices ?? []) as PriceHistoryRow[]).map((p) => (
                      <tr key={p.id} className="border-t border-gray-100">
                        <td className="py-2 text-gray-700">{formatDateTime(p.created_at)}</td>
                        <td className="py-2 text-ink">{p.old_price ? `${rupiah(p.old_price)} → ` : ''}{rupiah(p.new_price)}</td>
                        <td className="py-2 text-gray-700">{p.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="rounded-card border border-gray-200 p-6">
              <h2 className="text-h3 font-semibold text-ink mb-4">Usulan penurunan harga</h2>
              {pendingProposals.length === 0 ? (
                <p className="text-sm text-gray-500">Belum ada usulan penurunan harga.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {pendingProposals.map((p) => (
                    <div key={p.id} className="rounded-xl border border-gray-200 p-4 text-sm">
                      <p className="text-ink font-medium">{rupiah(p.base_price)} → {rupiah(p.proposed_price)} (tahap {p.stage})</p>
                      <p className="text-xs text-gray-500">
                        Usulan {formatDateTime(p.proposed_at)} · batas respons {formatDateTime(p.response_deadline)} · jawaban:{' '}
                        <b>{p.answer === 'menunggu' ? 'menunggu' : p.answer === 'tanpa_jawaban' ? 'tanpa jawaban (dianggap ditolak)' : p.answer}</b>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <ItemActionPanel
              item={item}
              proposals={pendingProposals}
              latestReturn={latestReturn}
              withdrawalFee={settings.withdrawal_fee}
            />
            <div className="rounded-card border border-gray-200 p-6 text-sm">
              <h2 className="text-base font-bold text-ink mb-3">Rincian pembayaran</h2>
              <p className="text-gray-700">Fee: <b>{rupiah(settings.fee_flat)}</b> untuk harga jual sampai {rupiah(settings.fee_threshold)}, atau <b>{settings.fee_percent}%</b> di atasnya.</p>
              <p className="text-gray-700 mt-2">Dana dicairkan setelah garansi {settings.warranty_days} hari lewat tanpa klaim.</p>
              <Link href="/profil" className="btn-secondary w-full mt-4">Atur rekening</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}