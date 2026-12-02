import type { ItemStatus } from './types';

export type Actor = 'admin' | 'consignor' | 'pembeli' | 'sistem';

interface TransitionDef {
  from: ItemStatus;
  to: ItemStatus;
  actors: Actor[];
  trigger: string;
}

/** Tabel transisi persis PRD §4.2. Tidak ada jalur lain. */
export const TRANSITIONS: TransitionDef[] = [
  { from: 'diajukan', to: 'ditolak_screening', actors: ['admin'], trigger: 'Data/foto tidak memenuhi syarat' },
  { from: 'diajukan', to: 'menunggu_kiriman', actors: ['admin'], trigger: 'Screening lolos' },
  { from: 'menunggu_kiriman', to: 'dalam_perjalanan', actors: ['consignor'], trigger: 'Consignor mengisi resi' },
  { from: 'menunggu_kiriman', to: 'ditolak_screening', actors: ['sistem'], trigger: 'Resi tidak diisi dalam 2x24 jam' },
  { from: 'dalam_perjalanan', to: 'diterima_diuji', actors: ['admin'], trigger: 'Paket tiba dan dibuka' },
  { from: 'diterima_diuji', to: 'tayang', actors: ['admin'], trigger: 'Lolos uji, harga tayang ditetapkan' },
  { from: 'diterima_diuji', to: 'ditolak_pengecekan', actors: ['admin'], trigger: 'Gagal uji / tidak sesuai pengajuan / rusak' },
  { from: 'diterima_diuji', to: 'menunggu_ongkir_kembali', actors: ['admin'], trigger: 'Hasil uji lebih buruk, consignor ambil kembali' },
  { from: 'ditolak_pengecekan', to: 'menunggu_ongkir_kembali', actors: ['admin'], trigger: 'Alasan penolakan dicatat' },
  { from: 'menunggu_ongkir_kembali', to: 'dikembalikan', actors: ['admin'], trigger: 'Ongkir kembali lunas dan barang dikirim balik' },
  { from: 'tayang', to: 'ditahan', actors: ['sistem'], trigger: 'Pembeli menyelesaikan checkout' },
  { from: 'ditahan', to: 'tayang', actors: ['sistem'], trigger: '24 jam tanpa bukti transfer' },
  { from: 'ditahan', to: 'dibayar_dikemas', actors: ['admin'], trigger: 'Bukti transfer terverifikasi' },
  { from: 'dibayar_dikemas', to: 'dikirim_pembeli', actors: ['admin'], trigger: 'Resi diisi' },
  { from: 'dikirim_pembeli', to: 'diterima_pembeli', actors: ['admin'], trigger: 'Tanggal terima diisi' },
  { from: 'diterima_pembeli', to: 'klaim_diproses', actors: ['pembeli'], trigger: 'Klaim dalam masa garansi 7 hari' },
  { from: 'klaim_diproses', to: 'klaim_cacat_tersembunyi', actors: ['admin'], trigger: 'Klaim valid, cacat tidak mungkin terdeteksi' },
  { from: 'klaim_diproses', to: 'klaim_kesalahan_hingo', actors: ['admin'], trigger: 'Klaim valid, cacat seharusnya terdeteksi' },
  { from: 'klaim_diproses', to: 'klaim_kesalahan_pengiriman', actors: ['admin'], trigger: 'Klaim valid, rusak dalam perjalanan' },
  { from: 'klaim_diproses', to: 'diterima_pembeli', actors: ['admin'], trigger: 'Klaim tidak valid, garansi tetap berjalan' },
  { from: 'klaim_cacat_tersembunyi', to: 'menunggu_ongkir_kembali', actors: ['admin'], trigger: 'Barang kembali ke Hingo, consignor tidak dibayar' },
  { from: 'klaim_kesalahan_hingo', to: 'tayang', actors: ['admin'], trigger: 'Refund selesai, barang diuji ulang dan tayang lagi' },
  { from: 'diterima_pembeli', to: 'siap_dibayar', actors: ['sistem'], trigger: 'Dana masuk dan garansi lewat tanpa klaim' },
  { from: 'siap_dibayar', to: 'consignor_dibayar', actors: ['admin'], trigger: 'Transfer ke consignor dan bukti dicatat' },
  { from: 'tayang', to: 'masa_habis', actors: ['sistem'], trigger: 'Hari ke-60 sejak pertama tayang' },
  { from: 'masa_habis', to: 'tayang', actors: ['consignor'], trigger: 'Perpanjang dengan harga baru yang disepakati' },
  { from: 'masa_habis', to: 'menunggu_ongkir_kembali', actors: ['consignor', 'sistem'], trigger: 'Ambil kembali / tanpa respons 3x24 jam' },
  { from: 'tayang', to: 'menunggu_ongkir_kembali', actors: ['consignor', 'admin'], trigger: 'Penarikan sebelum masa habis (biaya Rp25.000)' },
];

export function allowedTransitions(from: ItemStatus, actor: Actor): TransitionDef[] {
  return TRANSITIONS.filter((t) => t.from === from && t.actors.includes(actor));
}

export function findTransition(from: ItemStatus, to: ItemStatus): TransitionDef | undefined {
  return TRANSITIONS.find((t) => t.from === from && t.to === to);
}

/** Validasi mutasi status: tolak transisi di luar tabel 4.2 dan peran tak berwenang. */
export function assertTransition(from: ItemStatus, to: ItemStatus, actor: Actor): void {
  const t = findTransition(from, to);
  if (!t) throw new Error(`Transisi tidak valid: ${from} -> ${to} (tidak ada di tabel PRD 4.2)`);
  if (!t.actors.includes(actor)) throw new Error(`Peran ${actor} tidak berwenang untuk transisi ${from} -> ${to}`);
}
