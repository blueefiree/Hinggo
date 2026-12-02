import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { getSettings, isDue, DAY } from '@/lib/settings';
import { artForCategory } from '@/lib/status';
import { formatDateTime, orderCode, rupiah } from '@/lib/format';
import { StatusBadge } from '@/components/StatusBadge';
import { PaymentUploader } from '@/components/pesanan/PaymentUploader';
import { ClaimForm } from '@/components/pesanan/ClaimForm';
import type { Claim, Item, Order, OrderItem, StatusHistoryRow } from '@/lib/types';

export const revalidate = 0;

const TITLES: Record<Order['status'], string> = {
  menunggu_pembayaran: 'Menunggu pembayaran.',
  menunggu_verifikasi: 'Bukti transfer sedang diverifikasi.',
  dibayar: 'Dibayar, sedang dikemas.',
  dikirim: 'Barang sudah dikirim.',
  selesai: 'Pesanan selesai.',
  dibatalkan: 'Pesanan dibatalkan.',
};

export default async function PesananDetailPage({ params }: { params: { id: string } }) {
  const session = await requireUser();
  const admin = createAdminClient();
  const { data: order } = await admin.from('orders').select('*').eq('id', params.id).single<Order>();
  if (!order || order.buyer_id !== session.userId) notFound();
  const settings = await getSettings();

  const [{ data: ois }, { data: claims }] = await Promise.all([
    admin.from('order_items').select('*').eq('order_id', order.id),
    admin.from('claims').select('*').eq('buyer_id', session.userId),
  ]);
  const itemIds = ((ois ?? []) as OrderItem[]).map((o) => o.item_id);
  const { data: itemsRaw } = itemIds.length
    ? await admin.from('items').select('*').in('id', itemIds)
    : { data: [] as Item[] };
  const items = (itemsRaw ?? []) as Item[];
  const { data: histories } = itemIds.length
    ? await admin.from('status_history').select('*').in('item_id', itemIds).order('created_at', { ascending: true })
    : { data: [] as StatusHistoryRow[] };

  const canPay = order.status === 'menunggu_pembayaran' || order.status === 'menunggu_verifikasi';
  const holdPassed = isDue(order.created_at, settings.hold_hours * 3600_000, settings);

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-20 py-6">
      <p className="text-xs text-gray-500 mb-2">TRANSAKSI / DETAIL PESANAN</p>
      <h1 className="text-h2 lg:text-h1 font-bold text-ink">{TITLES[order.status]}</h1>
      <p className="text-sm text-gray-500 mb-5">
        {orderCode(order.id, order.created_at)} · Dibuat {formatDateTime(order.created_at)}
      </p>

      <div className="rounded-card bg-yellow-50 px-5 py-4 flex gap-3 mb-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/icon-shield.svg" alt="" className="w-4 h-4 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-bold text-ink">
            {order.status === 'menunggu_pembayaran' ? 'Segera transfer sebelum penahanan berakhir' : 'Dana masih ditahan Hingo'}
          </p>
          <p className="text-[13px] leading-5 text-gray-700">
            {order.status === 'menunggu_pembayaran'
              ? `Batas pembayaran ${formatDateTime(order.hold_until)}${holdPassed ? ' (sudah lewat, menunggu pembatalan sistem)' : ''}. Transfer ${rupiah(order.total)} ke ${settings.bank_info.bank} ${settings.bank_info.number} a.n. ${settings.bank_info.holder}.`
              : 'Pembayaran tersimpan di platform sampai transaksi selesai sesuai ketentuan.'}
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="flex flex-col gap-6">
          {canPay && (
            <div className="rounded-card border border-gray-200 p-6">
              <h2 className="text-h3 font-semibold text-ink mb-3">Pembayaran</h2>
              <p className="text-sm text-gray-700 mb-3">
                Transfer manual ke {settings.bank_info.bank} {settings.bank_info.number} a.n. {settings.bank_info.holder}, nominal {rupiah(order.total)}.
              </p>
              <PaymentUploader orderId={order.id} />
            </div>
          )}

          <div className="rounded-card border border-gray-200 p-6">
            <h2 className="text-h3 font-semibold text-ink mb-4">Perjalanan transaksi</h2>
            <ol className="flex flex-col gap-4">
              {[
                { label: 'Pesanan dibuat & barang ditahan 24 jam', at: order.created_at, done: true },
                { label: 'Bukti transfer diunggah', at: order.payment_uploaded_at, done: !!order.payment_uploaded_at },
                { label: 'Pembayaran diverifikasi admin', at: order.payment_verified_at, done: !!order.payment_verified_at },
                { label: 'Barang dikirim', at: null, done: !!order.resi, detail: order.resi ? `Resi ${order.resi}` : undefined },
                { label: 'Barang diterima & garansi berjalan', at: null, done: order.status === 'selesai' },
              ].map((step, idx) => (
                <li key={idx} className="flex gap-3">
                  <span className={`mt-1 w-4 h-4 rounded-full shrink-0 ${step.done ? 'bg-success' : 'bg-gray-300'}`} />
                  <div>
                    <p className={`text-sm ${step.done ? 'text-ink font-medium' : 'text-gray-500'}`}>{step.label}</p>
                    {step.at && <p className="text-xs text-gray-500">{formatDateTime(step.at)}</p>}
                    {step.detail && <p className="text-xs text-gray-500">{step.detail}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-card border border-gray-200 p-6">
            <h2 className="text-h3 font-semibold text-ink mb-4">Detail barang</h2>
            <div className="flex flex-col divide-y divide-gray-100">
              {((ois ?? []) as OrderItem[]).map((oi) => {
                const item = items.find((i) => i.id === oi.item_id);
                if (!item) return null;
                const claim = ((claims ?? []) as Claim[]).find((c) => c.order_item_id === oi.id);
                const warrantyActive = oi.received_at && !isDue(oi.received_at, settings.warranty_days * DAY, settings);
                const history = ((histories ?? []) as StatusHistoryRow[]).filter((h) => h.item_id === item.id);
                return (
                  <div key={oi.id} className="py-4 flex flex-col gap-3">
                    <div className="flex gap-4">
                      <div className="w-[72px] h-[72px] rounded-xl bg-yellow-50 flex items-center justify-center shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={artForCategory(item.kategori)} alt={item.model} className="w-full h-full object-contain p-1" />
                      </div>
                      <div className="flex-1">
                        <p className="text-xs text-gray-500">{item.merek}</p>
                        <Link href={`/produk/${item.id}`} className="text-sm font-semibold text-ink hover:underline">{item.model}</Link>
                        <p className="text-xs text-gray-500">{item.kondisi} · 1 barang</p>
                        <div className="flex items-center gap-2 mt-1"><StatusBadge status={item.status} size="sm" /></div>
                      </div>
                      <p className="text-sm font-extrabold text-ink">{rupiah(oi.sale_price)}</p>
                    </div>
                    {history.length > 0 && (
                      <ul className="text-xs text-gray-500 pl-1">
                        {history.slice(-3).map((h) => (
                          <li key={h.id}>• {formatDateTime(h.created_at)} — {h.note ?? h.new_status}</li>
                        ))}
                      </ul>
                    )}
                    {item.status === 'diterima_pembeli' && (
                      <ClaimForm
                        orderItemId={oi.id}
                        warrantyEnd={oi.warranty_ends_at ? formatDateTime(oi.warranty_ends_at) : '-'}
                        disabledReason={
                          claim
                            ? claim.result
                              ? `Klaim sudah diproses: ${claim.result}.`
                              : 'Klaim sedang diproses admin.'
                            : !warrantyActive
                              ? `Masa garansi ${settings.warranty_days} hari sudah lewat.`
                              : undefined
                        }
                      />
                    )}
                    {item.status === 'klaim_diproses' && <p className="text-sm text-gray-500">Klaim sedang diperiksa admin Hingo.</p>}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-card border border-gray-200 p-6">
            <h2 className="text-h3 font-semibold text-ink mb-4">Pengiriman &amp; alamat</h2>
            <dl className="text-sm flex flex-col gap-3">
              <div className="flex justify-between"><dt className="text-gray-700">Kurir</dt><dd>Dummy (diatur admin)</dd></div>
              <div className="flex justify-between"><dt className="text-gray-700">Nomor resi</dt><dd>{order.resi ?? 'Belum ada'}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-700">Penahanan sampai</dt><dd>{formatDateTime(order.hold_until)}</dd></div>
            </dl>
            <div className="border-t border-gray-200 mt-4 pt-4 text-sm text-gray-700">
              <p className="text-ink font-semibold">{order.address_recipient} · {order.address_phone}</p>
              <p>{order.address_full}</p>
            </div>
            <Link href={`/chat?order=${order.id}`} className="btn-secondary w-full mt-4">Chat CS Hingo</Link>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-card border border-gray-200 p-6">
            <h2 className="text-h3 font-semibold text-ink mb-1">Status pembayaran</h2>
            <p className="text-2xl font-extrabold text-ink mb-4">{rupiah(order.total)}</p>
            <dl className="text-sm flex flex-col gap-2">
              <div className="flex justify-between"><dt className="text-gray-700">Pembayaran</dt>
                <dd>{order.status === 'menunggu_pembayaran' ? 'Belum' : order.status === 'menunggu_verifikasi' ? 'Menunggu verifikasi' : order.status === 'dibatalkan' ? 'Dibatalkan' : 'Lunas'}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-700">Metode</dt><dd>Transfer manual</dd></div>
              <div className="flex justify-between"><dt className="text-gray-700">Asuransi</dt><dd>{order.insurance_fee ? rupiah(order.insurance_fee) : '-'}</dd></div>
            </dl>
          </div>
          <div className="rounded-card border border-gray-200 p-6">
            <h2 className="text-h3 font-semibold text-ink mb-3">Ringkasan pembayaran</h2>
            <dl className="text-sm flex flex-col gap-2">
              <div className="flex justify-between"><dt className="text-gray-700">Harga barang</dt><dd>{rupiah(order.total - order.shipping_fee - order.insurance_fee)}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-700">Ongkir</dt><dd>{rupiah(order.shipping_fee)}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-700">Asuransi</dt><dd>{order.insurance_fee ? rupiah(order.insurance_fee) : '-'}</dd></div>
              <div className="flex justify-between border-t border-gray-200 pt-2 font-bold text-ink"><dt>Total</dt><dd>{rupiah(order.total)}</dd></div>
            </dl>
          </div>
          <div className="rounded-card bg-yellow-50 p-5">
            <p className="text-sm font-bold text-ink mb-1">Barang bermasalah? Kami bantu.</p>
            <p className="text-[13px] leading-5 text-gray-700">
              Ajukan klaim dengan bukti foto dan video maksimal {settings.warranty_days} hari setelah barang diterima.
            </p>
          </div>
          <Link href="/kebijakan" className="text-center text-xs text-gray-500 underline">Lihat kebijakan garansi dan retur</Link>
        </div>
      </div>
    </div>
  );
}
