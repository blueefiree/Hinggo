import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/server';
import { getSettings } from '@/lib/settings';
import { StatusBadge } from '@/components/StatusBadge';
import { PriceForm, ReturnVerify, TestReportForm, TransitionPanel, ClaimResolve, OrderActions } from '@/components/admin/AdminActions';
import { STATUS_LABELS, artForCategory } from '@/lib/status';
import { formatDateTime, itemCode, rupiah } from '@/lib/format';
import { signedUrl, photoUrl, PRIVATE_BUCKET_DOCS } from '@/lib/storage';
import type { Item, ItemReturn, Order, OrderItem, StatusHistoryRow, TestReport } from '@/lib/types';

export const revalidate = 0;

export default async function AdminItemPage({ params }: { params: { id: string } }) {
  const admin = createAdminClient();
  const settings = await getSettings();
  const { data: item } = await admin.from('items').select('*').eq('id', params.id).single<Item>();
  if (!item) notFound();

  const [{ data: profile }, { data: docs }, { data: reports }, { data: history }, { data: returns }, { data: oiRaw }] =
    await Promise.all([
      admin.from('profiles').select('nama,email,whatsapp,bank_name,bank_account,bank_holder').eq('id', item.consignor_id).single(),
      admin.from('item_documents').select('*').eq('item_id', item.id).maybeSingle(),
      admin.from('test_reports').select('*').eq('item_id', item.id).order('created_at', { ascending: false }),
      admin.from('status_history').select('*').eq('item_id', item.id).order('created_at', { ascending: true }),
      admin.from('item_returns').select('*').eq('item_id', item.id).order('created_at', { ascending: false }),
      admin.from('order_items').select('*').eq('item_id', item.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ]);
  const oi = oiRaw as OrderItem | null;
  const { data: order } = oi
    ? await admin.from('orders').select('*').eq('id', oi.order_id).single<Order>()
    : { data: null as Order | null };
  const { data: itemClaims } = oi
    ? await admin.from('claims').select('*').eq('order_item_id', oi.id).order('created_at', { ascending: false })
    : { data: [] as unknown[] };

  const ktpUrl = docs ? await signedUrl(PRIVATE_BUCKET_DOCS, (docs as { ktp_path: string }).ktp_path, 600) : null;
  const buktiUrl = docs ? await signedUrl(PRIVATE_BUCKET_DOCS, (docs as { ownership_proof_path: string }).ownership_proof_path, 600) : null;
  const photos = (item.photos ?? []).map((p) => photoUrl(p)).filter(Boolean) as string[];

  return (
    <div className="flex flex-col gap-6 max-w-[1200px]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/admin" className="text-xs text-gray-500 underline">← Dasbor admin</Link>
          <h1 className="text-h2 font-bold text-ink">{item.merek} {item.model}</h1>
          <p className="text-sm text-gray-500">{itemCode(item.id, item.kategori)} · {item.kategori} · {item.kondisi} · Diajukan {formatDateTime(item.created_at)}</p>
        </div>
        <StatusBadge status={item.status} />
      </div>

      <div className="grid lg:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="flex flex-col gap-5">
          <div className="rounded-card border border-gray-200 bg-white p-5">
            <div className="flex gap-4">
              <div className="w-[120px] h-[100px] rounded-xl bg-yellow-50 flex items-center justify-center shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photos[0] ?? artForCategory(item.kategori)} alt={item.model} className="w-full h-full object-contain p-1" />
              </div>
              <div className="text-sm flex flex-col gap-1">
                <p className="text-gray-700">Pemakaian · <b>{item.lama_pemakaian || '-'}</b></p>
                <p className="text-gray-700">Kelengkapan · <b>{item.kelengkapan || '-'}</b></p>
                <p className="text-gray-700">Harga diinginkan · <b>{rupiah(item.desired_price)}</b></p>
                <p className="text-gray-700">Harga minimum · <b>{rupiah(item.min_price)}</b></p>
                <p className="text-gray-700">Harga tayang · <b>{rupiah(item.list_price)}</b> · dilihat {item.view_count}x</p>
                {item.rejection_reason && <p className="text-danger">Alasan penolakan: {item.rejection_reason} {item.rejection_note ? `(${item.rejection_note})` : ''}</p>}
              </div>
            </div>
            {item.notes && <p className="text-sm text-gray-700 mt-3">{item.notes}</p>}
            <div className="flex flex-wrap gap-2 mt-3">
              {photos.slice(0, 4).map((p, idx) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={idx} src={p} alt={`Foto ${idx + 1}`} className="w-20 h-20 object-cover rounded-lg border border-gray-200" />
              ))}
            </div>

            <div className="rounded-card border border-gray-200 bg-white p-5">
              <h2 className="text-base font-bold text-ink mb-2">Consignor &amp; dokumen</h2>
              <p className="text-sm text-gray-700">{profile?.nama} · {profile?.whatsapp} · {profile?.email}</p>
              <p className="text-xs text-gray-500">Rekening: {profile?.bank_name ?? '-'} {profile?.bank_account ?? ''} a.n. {profile?.bank_holder ?? '-'}</p>
              <div className="flex flex-wrap gap-3 mt-3 text-sm">
                {ktpUrl ? <a href={ktpUrl} target="_blank" rel="noreferrer" className="underline text-ink">Buka KTP (privat, 10 menit)</a> : <span className="text-gray-500">KTP belum ada</span>}
                {buktiUrl ? <a href={buktiUrl} target="_blank" rel="noreferrer" className="underline text-ink">Buka bukti kepemilikan</a> : <span className="text-gray-500">Bukti kepemilikan belum ada</span>}
              </div>
            </div>

            <div className="rounded-card border border-gray-200 bg-white p-5">
              <h2 className="text-base font-bold text-ink mb-3">Laporan uji</h2>
              {((reports ?? []) as TestReport[]).length === 0 ? (
                <p className="text-sm text-gray-500">Belum ada laporan uji.</p>
              ) : (
                ((reports ?? []) as TestReport[]).map((r) => (
                  <div key={r.id} className="rounded-xl border border-gray-200 p-3 mb-2 text-sm">
                    <p className="font-medium text-ink">{r.passed ? 'Lolos' : 'Tidak lolos'} · {formatDateTime(r.tested_at)}</p>
                    <ul className="text-xs text-gray-700 mt-1">
                      {r.checklist.map((c) => <li key={c.label}>{c.ok ? '✓' : '✗'} {c.label}</li>)}
                    </ul>
                    {r.youtube_url && <a href={r.youtube_url} target="_blank" rel="noreferrer" className="text-xs underline">Video YouTube</a>}
                  </div>
                ))
              )}
              <div className="border-t border-gray-200 pt-4 mt-2">
                <p className="text-sm font-semibold text-ink mb-2">Isi laporan uji baru</p>
                <TestReportForm itemId={item.id} kategori={item.kategori} />
              </div>
            </div>

            <div className="rounded-card border border-gray-200 bg-white p-5">
              <h2 className="text-base font-bold text-ink mb-3">Riwayat status</h2>
              <ol className="text-sm flex flex-col gap-2">
                {((history ?? []) as StatusHistoryRow[]).map((h) => (
                  <li key={h.id} className="text-gray-700">
                    • {formatDateTime(h.created_at)} — {h.old_status ? `${STATUS_LABELS[h.old_status]} → ` : ''}<b>{STATUS_LABELS[h.new_status]}</b> ({h.actor}){h.note ? ` — ${h.note}` : ''}
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="rounded-card border border-gray-200 bg-white p-5">
              <h2 className="text-base font-bold text-ink mb-2">Ubah status (tabel 4.2)</h2>
              <TransitionPanel itemId={item.id} status={item.status} />
            </div>

            <div className="rounded-card border border-gray-200 bg-white p-5">
              <h2 className="text-base font-bold text-ink mb-2">Penetapan harga</h2>
              <PriceForm itemId={item.id} current={item.list_price} />
            </div>

            {((returns ?? []) as ItemReturn[]).length > 0 && (
              <div className="rounded-card border border-gray-200 bg-white p-5">
                <h2 className="text-base font-bold text-ink mb-2">Pengembalian</h2>
                {((returns ?? []) as ItemReturn[]).map((r) => (
                  <div key={r.id} className="text-sm mb-3">
                    <p className="text-gray-700">
                      {r.reason} · ongkir {rupiah(r.shipping_fee)}{r.withdrawal_fee ? ` + penarikan ${rupiah(r.withdrawal_fee)}` : ''} · bukti: <b>{r.proof_status.replace('_', ' ')}</b>
                      {r.return_resi ? ` · resi balik ${r.return_resi}` : ''}
                    </p>
                    {r.proof_status === 'menunggu_verifikasi' && <ReturnVerify returnId={r.id} />}
                  </div>
                ))}
              </div>
            )}

            {order && (
              <div className="rounded-card border border-gray-200 bg-white p-5">
                <h2 className="text-base font-bold text-ink mb-2">Pesanan terkait</h2>
                <p className="text-sm text-gray-700">{order.address_recipient} · {order.status}</p>
                {oi && <p className="text-xs text-gray-500">Harga jual {rupiah(oi.sale_price)} · fee {rupiah(oi.fee)} · untuk consignor {rupiah(oi.consignor_amount)}</p>}
                <div className="mt-3"><OrderActions orderId={order.id} status={order.status} /></div>
              </div>
            )}

            {((itemClaims ?? []) as unknown as { id: string; reason: string; result: string | null }[]).map((c) => (
              <div key={c.id} className="rounded-card border border-gray-200 bg-white p-5">
                <h2 className="text-base font-bold text-ink mb-1">Klaim</h2>
                <p className="text-sm text-gray-700">{c.reason}</p>
                <p className="text-xs text-gray-500">Hasil: {c.result ?? 'belum diputuskan'}</p>
                {!c.result && <ClaimResolve claimId={c.id} />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
