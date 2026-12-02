import type { ItemStatus } from './types';

/** Label 20 status persis PRD §4.1 */
export const STATUS_LABELS: Record<ItemStatus, string> = {
  diajukan: 'Diajukan',
  ditolak_screening: 'Ditolak saat screening',
  menunggu_kiriman: 'Disetujui, menunggu kiriman',
  dalam_perjalanan: 'Dalam perjalanan ke Hingo',
  diterima_diuji: 'Diterima, sedang diuji',
  ditolak_pengecekan: 'Ditolak setelah pengecekan',
  menunggu_ongkir_kembali: 'Menunggu ongkir kembali',
  dikembalikan: 'Dikembalikan ke consignor',
  tayang: 'Tayang',
  ditahan: 'Ditahan menunggu pembayaran',
  dibayar_dikemas: 'Dibayar, dikemas',
  dikirim_pembeli: 'Dikirim ke pembeli',
  diterima_pembeli: 'Diterima pembeli',
  klaim_diproses: 'Klaim diproses',
  klaim_cacat_tersembunyi: 'Klaim: cacat tersembunyi',
  klaim_kesalahan_hingo: 'Klaim: kesalahan Hingo',
  siap_dibayar: 'Siap dibayar ke consignor',
  consignor_dibayar: 'Consignor sudah dibayar',
  masa_habis: 'Masa penitipan habis',
  klaim_kesalahan_pengiriman: 'Klaim: kesalahan pengiriman',
};

/** Status akhir (tidak bisa berubah lagi, PRD §4.4) */
export const FINAL_STATUSES: ItemStatus[] = ['ditolak_screening', 'dikembalikan', 'consignor_dibayar'];

export function statusBadgeClass(status: ItemStatus): string {
  if (status === 'tayang') return 'bg-success-bg text-success';
  if (FINAL_STATUSES.includes(status) && status !== 'consignor_dibayar') return 'bg-danger-bg text-danger';
  if (status === 'consignor_dibayar') return 'bg-success-bg text-success';
  if (['diajukan', 'menunggu_kiriman', 'dalam_perjalanan', 'diterima_diuji', 'masa_habis'].includes(status))
    return 'bg-yellow-100 text-ink';
  if (['menunggu_ongkir_kembali', 'ditolak_pengecekan', 'ditahan'].includes(status))
    return 'bg-danger-bg text-danger';
  if (['klaim_diproses', 'klaim_cacat_tersembunyi', 'klaim_kesalahan_hingo', 'klaim_kesalahan_pengiriman'].includes(status))
    return 'bg-danger-bg text-danger';
  if (['siap_dibayar', 'dibayar_dikemas', 'dikirim_pembeli', 'diterima_pembeli'].includes(status))
    return 'bg-success-bg text-success';
  return 'bg-gray-100 text-gray-700';
}

export const KONDISI_OPTIONS = ['Sangat baik', 'Baik', 'Layak pakai'] as const;

export const CHECKLISTS: Record<string, string[]> = {
  RAM: [
    'Terbaca di BIOS/UEFI',
    'Kapasitas sesuai label',
    'Lolos MemTest86 (1 pass)',
    'Tidak ada error/artefak',
    'Fisik: pin & heatspreader utuh',
  ],
  SSD: [
    'Terdeteksi di sistem',
    'Kapasitas sesuai label',
    'SMART health baik',
    'Baca/tulis sesuai spesifikasi',
    'Bad sector: tidak ada',
  ],
  GPU: [
    'Terdeteksi di sistem',
    'Output display normal',
    'Lolos stress test 10 menit',
    'Suhu & kipas normal',
    'Fisik: PCB & konektor utuh',
  ],
};

export function artForCategory(kategori: string): string {
  if (kategori === 'RAM') return '/assets/art-ram.svg';
  if (kategori === 'SSD') return '/assets/art-ssd.svg';
  return '/assets/art-gpu.svg';
}
