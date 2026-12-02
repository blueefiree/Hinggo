import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { ConsignorNav } from '@/components/consignor/ConsignorNav';
import { ItemCards, Sidebar } from '@/components/consignor/ConsignorPieces';
import { StatusBadge } from '@/components/StatusBadge';
import { artForCategory } from '@/lib/status';
import { rupiah } from '@/lib/format';
import type { Item, ItemStatus } from '@/lib/types';

export const revalidate = 0;

const PERLU: ItemStatus[] = [
  'menunggu_kiriman', 'masa_habis', 'menunggu_ongkir_kembali', 'ditolak_pengecekan',
  'diterima_diuji', 'klaim_cacat_tersembunyi', 'klaim_kesalahan_hingo', 'klaim_kesalahan_pengiriman',
];
const DIPROSES: ItemStatus[] = [
  'diajukan', 'dalam_perjalanan', 'ditahan', 'dibayar_dikemas', 'dikirim_pembeli', 'diterima_pembeli',
  'klaim_diproses', 'siap_dibayar',
];
const SELESAI: ItemStatus[] = ['consignor_dibayar', 'dikembalikan', 'ditolak_screening'];

function Stat({ label, value, desc, highlight }: { label: string; value: number; desc: string; highlight?: boolean }) {
  return (
    <div className={`rounded-card border p-5 ${highlight ? 'border-yellow-200 bg-yellow-50' : 'border-gray-200 bg-white'}`}>
      <p className="text-2xl font-extrabold text-ink">{value}</p>
      <p className="text-sm font-semibold text-ink mt-1">{label}</p>
      <p className="text-xs text-gray-500">{desc}</p>
    </div>
  );
}


export default async function ConsignorDashboardPage({ searchParams }: { searchParams: { status?: string } }) {
  const session = await getSession();
  if (!session) redirect('/masuk?next=/consignor');
  const admin = createAdminClient();

  const { data: itemsRaw } = await admin.from('items').select('*').eq('consignor_id', session.userId).order('created_at', { ascending: false });
  const items = (itemsRaw ?? []) as Item[];
  const ids = items.map((i) => i.id);

  const [{ data: proposals }, { data: payouts }, { data: sales }] = await Promise.all([
    ids.length ? admin.from('price_proposals').select('item_id').eq('answer', 'menunggu').in('item_id', ids) : Promise.resolve({ data: [] as { item_id: string }[] }),
    admin.from('consignor_payouts').select('amount').eq('consignor_id', session.userId),
    ids.length ? admin.from('order_items').select('item_id,sale_price,consignor_amount').in('item_id', ids) : Promise.resolve({ data: [] as { item_id: string; sale_price: number; consignor_amount: number }[] }),
  ]);
  const pendingProposalIds = (proposals ?? []).map((p) => String(p.item_id));
  const totalDiterima = (payouts ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const estimasi = items
    .filter((i) => i.status === 'siap_dibayar')
    .reduce((s, i) => s + Number((sales ?? []).find((x) => x.item_id === i.id)?.consignor_amount ?? 0), 0);

  const perlu = items.filter((i) => PERLU.includes(i.status) || (pendingProposalIds.includes(i.id) && i.status === 'tayang')).length;
  const diproses = items.filter((i) => DIPROSES.includes(i.status) && !pendingProposalIds.includes(i.id)).length;
  const selesai = items.filter((i) => SELESAI.includes(i.status)).length;

  const filter = searchParams.status ?? 'semua';
  const visible = items.filter((i) => {
    if (filter === 'perlu') return PERLU.includes(i.status) || (pendingProposalIds.includes(i.id) && i.status === 'tayang');
    if (filter === 'diproses') return DIPROSES.includes(i.status);
    if (filter === 'selesai') return SELESAI.includes(i.status);
    return true;
  });

  return (
    <div>
      <ConsignorNav nama={session.profile?.nama} />
      <div className="max-w-[1440px] mx-auto px-5 lg:px-20 py-6">
        <p className="text-xs text-gray-500 mb-2">RUANG PENJUAL / DASHBOARD</p>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-h2 lg:text-h1 font-bold text-ink">Barang titipan saya</h1>
            <p className="text-sm text-gray-500">
              Halo, {session.profile?.nama?.split(' ')[0] ?? 'Consignor'}! Pantau gear kamu dan pengajuan sampai hasil penjualan.
            </p>
          </div>
          <Link href="/titip-jual" className="btn-primary">+ Ajukan titip jual</Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          <Stat label="Total barang" value={items.length} desc="Seluruh pengajuan" />
          <Stat label="Perlu tindakan" value={perlu} desc="Persetujuan, kirim, retur" highlight />
          <Stat label="Diproses" value={diproses} desc="Ditangani tim Hingo" />
          <Stat label="Selesai" value={selesai} desc="Pencairan sudah diterima" />
        </div>

        {perlu > 0 && (
          <div className="rounded-card bg-yellow-50 px-5 py-4 flex gap-3 mt-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/icon-shield.svg" alt="" className="w-4 h-4 mt-0.5" />
            <p className="text-[13px] leading-5 text-ink">{perlu} barang butuh tindakanmu. Buka detail barang untuk melanjutkan.</p>
          </div>
        )}

        <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start mt-6">
          <div>
            <h2 className="text-h3 font-semibold text-ink mb-3">Semua barang titipan</h2>
            <div className="flex flex-wrap gap-2 mb-4">
              {[
                { key: 'semua', label: `Semua ${items.length}` },
                { key: 'perlu', label: `Perlu tindakan ${perlu}` },
                { key: 'diproses', label: `Diproses ${diproses}` },
                { key: 'selesai', label: `Selesai ${selesai}` },
              ].map((f) => (
                <Link key={f.key} href={`/consignor?status=${f.key}`} className={`chip ${filter === f.key ? 'chip-active' : ''}`}>
                  {f.label}
                </Link>
              ))}
            </div>
            <ItemCards items={visible} pendingProposalIds={pendingProposalIds} />
          </div>
          <Sidebar estimasi={estimasi} totalDiterima={totalDiterima} siapCount={items.filter((i) => i.status === 'siap_dibayar').length} />
        </div>
      </div>
    </div>
  );
}
