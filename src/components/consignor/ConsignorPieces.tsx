import Link from 'next/link';
import { StatusBadge } from '@/components/StatusBadge';
import { artForCategory } from '@/lib/status';
import { rupiah } from '@/lib/format';
import type { Item } from '@/lib/types';

/** Info tahap tampilan untuk kartu barang consignor (mengikuti pola Figma "Barang titipan saya"). */
export function stageInfo(item: Item, hasProposal: boolean): { stage: string; note: string } {
  if (hasProposal) return { stage: 'Usulan penurunan harga menunggu jawabanmu', note: `Harga saat ini ${rupiah(item.list_price)}.` };
  switch (item.status) {
    case 'diajukan': return { stage: 'Tahap: Pengecekan online', note: 'Data sudah terkirim. Menunggu screening admin.' };
    case 'menunggu_kiriman': return { stage: 'Tahap: Isi resi pengiriman', note: 'Batas isi resi 2x24 jam sejak disetujui.' };
    case 'dalam_perjalanan': return { stage: 'Tahap: Dalam kiriman ke Hingo', note: `Resi: ${item.resi ?? '-'}` };
    case 'diterima_diuji': return { stage: 'Tahap: Cek kondisi fisik', note: 'Tim Hingo sedang menguji dengan checklist kategori.' };
    case 'tayang': return { stage: 'Tahap: Tayang di katalog', note: `Harga tayang ${rupiah(item.list_price)} · dilihat ${item.view_count} kali` };
    case 'ditahan': return { stage: 'Ditahan menunggu pembayaran', note: 'Ada pembeli checkout. Menunggu bukti transfer.' };
    case 'dibayar_dikemas': return { stage: 'Pembayaran terverifikasi', note: 'Barang dikemas dan didokumentasikan.' };
    case 'dikirim_pembeli': return { stage: 'Dikirim ke pembeli', note: 'Garansi berjalan setelah barang diterima.' };
    case 'diterima_pembeli': return { stage: 'Diterima pembeli', note: 'Garansi 7 hari berjalan.' };
    case 'klaim_diproses': return { stage: 'Klaim pembeli diproses', note: 'Admin sedang memeriksa klaim.' };
    case 'siap_dibayar': return { stage: 'Siap dibayar ke consignor', note: 'Dana masuk dan garansi lewat tanpa klaim.' };
    case 'consignor_dibayar': return { stage: 'Selesai — sudah dibayar', note: 'Transfer ke rekeningmu sudah dicatat.' };
    case 'masa_habis': return { stage: 'Masa penitipan habis', note: 'Pilih perpanjang atau ambil kembali dalam 3x24 jam.' };
    case 'menunggu_ongkir_kembali': return { stage: 'Menunggu ongkir kembali', note: 'Bayar ongkir kembali dan unggah bukti.' };
    case 'ditolak_pengecekan': return { stage: 'Ditolak setelah pengecekan', note: item.rejection_reason ?? '' };
    case 'ditolak_screening': return { stage: 'Ditolak saat screening', note: item.rejection_reason ?? '' };
    case 'dikembalikan': return { stage: 'Dikembalikan ke consignor', note: 'Barang sudah dikirim balik.' };
    default: return { stage: 'Klaim selesai', note: 'Lihat detail riwayat.' };
  }
}

export function ItemCards({ items, pendingProposalIds }: { items: Item[]; pendingProposalIds: string[] }) {
  if (items.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500">
        Tidak ada barang di kategori ini.
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {items.map((item) => {
        const info = stageInfo(item, pendingProposalIds.includes(item.id));
        return (
          <Link key={item.id} href={`/consignor/barang/${item.id}`} className="rounded-card border border-gray-200 p-5 hover:border-gray-300">
            <div className="flex gap-4">
              <div className="w-[88px] h-[88px] rounded-xl bg-yellow-50 flex items-center justify-center shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={artForCategory(item.kategori)} alt={item.model} className="w-full h-full object-contain p-1" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[15px] font-semibold text-ink">{item.merek} {item.model}</p>
                    <p className="text-xs text-gray-500">{item.kategori} · {rupiah(item.list_price ?? item.desired_price)}</p>
                  </div>
                  <StatusBadge status={item.status} size="sm" />
                </div>
                <p className="text-sm text-ink font-medium mt-2">{info.stage}</p>
                <p className="text-xs text-gray-500">{info.note}</p>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export function Sidebar({ estimasi, totalDiterima, siapCount }: { estimasi: number; totalDiterima: number; siapCount: number }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-card border border-gray-200 p-6">
        <h2 className="text-base font-bold text-ink mb-2">Ringkasan hasil titip jual</h2>
        <p className="text-xs text-gray-500">Estimasi dibayarkan</p>
        <p className="text-xl font-extrabold text-ink mb-1">{rupiah(estimasi)}</p>
        <p className="text-xs text-gray-500 mb-4">Dari {siapCount} barang siap dibayar.</p>
        <p className="text-xs text-gray-500">Pencairan sudah diterima</p>
        <p className="text-xl font-extrabold text-success">{rupiah(totalDiterima)}</p>
        <p className="text-xs text-gray-500 mt-1">Fee dipotong sesuai ketentuan (Rp10.000 atau 5%).</p>
        <Link href="/profil" className="btn-secondary w-full mt-4">Atur rekening pembayaran</Link>
      </div>
      <div className="rounded-card bg-yellow-50 p-5">
        <p className="text-sm font-bold text-ink mb-1">Admin Hingo siap membantumu</p>
        <p className="text-[13px] leading-5 text-gray-700 mb-3">
          Bahas revisi, hasil inspeksi, harga, atau pengembalian langsung dengan admin. Semua komunikasi melalui Hingo.
        </p>
        <Link href="/chat" className="btn-secondary w-full">Chat admin Hingo</Link>
      </div>
    </div>
  );
}
