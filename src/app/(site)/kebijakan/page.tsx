import Link from 'next/link';
import { getSettings } from '@/lib/settings';
import { rupiah } from '@/lib/format';

export const revalidate = 0;

export default async function KebijakanPage() {
  const s = await getSettings();
  return (
    <div className="max-w-[900px] mx-auto px-5 lg:px-0 py-8">
      <p className="text-xs text-gray-500 mb-2">BANTUAN / KEBIJAKAN</p>
      <h1 className="text-h2 lg:text-h1 font-bold text-ink mb-6">Kebijakan Hingo</h1>

      <nav className="flex flex-wrap gap-2 mb-8">
        <a href="#garansi" className="chip chip-active">Garansi &amp; retur</a>
        <a href="#syarat" className="chip">Syarat &amp; ketentuan</a>
        <a href="#privasi" className="chip">Kebijakan privasi</a>
        <a href="#titip" className="chip">Titip jual</a>
      </nav>

      <section id="garansi" className="mb-8">
        <h2 className="text-h3 font-semibold text-ink mb-3">Garansi dan retur</h2>
        <div className="text-sm text-gray-700 flex flex-col gap-2">
          <p>Pembeli mendapat garansi {s.warranty_days} hari sejak barang diterima. Garansi berlaku untuk barang yang mati atau tidak sesuai laporan uji, bukan untuk kerusakan akibat salah pasang atau pemakaian.</p>
          <p>Klaim wajib disertai bukti: foto kerusakan dan tautan video saat barang dibuka serta saat gagal berfungsi. Klaim diajukan lewat halaman pesanan selama masa garansi.</p>
          <p>Cacat tersembunyi menjadi tanggung jawab consignor: barang kembali ke consignor dan consignor tidak dibayar untuk penjualan itu.</p>
          <p>Cacat yang seharusnya terdeteksi, atau laporan uji yang tidak sesuai kondisi barang, menjadi tanggung jawab Hingo: pembeli menerima refund, barang disimpan, diuji ulang, dan dijual lagi.</p>
          <p>Barang yang rusak dalam perjalanan ke pembeli berstatus Klaim: kesalahan pengiriman; Hingo mengurus masalah ini dengan ekspedisi.</p>
        </div>
      </section>

      <section id="syarat" className="mb-8">
        <h2 className="text-h3 font-semibold text-ink mb-3">Syarat dan ketentuan</h2>
        <div className="text-sm text-gray-700 flex flex-col gap-2">
          <p>Hingo adalah layanan konsinyasi. Hingo tidak memiliki barang: barang milik consignor dijual lewat website Hingo.</p>
          <p>Fee Hingo: {rupiah(s.fee_flat)} untuk harga jual sampai {rupiah(s.fee_threshold)}, atau {s.fee_percent}% untuk harga di atasnya. Fee dihitung dari harga jual akhir setelah penurunan harga.</p>
          <p>Ongkir pengiriman ke Hingo ditanggung consignor. Ongkir Hingo ke pembeli ditanggung pembeli dengan nilai dummy yang diatur admin. Ongkir kembali ke consignor selalu ditanggung consignor.</p>
          <p>Penarikan barang sebelum masa penitipan habis dikenai biaya penarikan {rupiah(s.withdrawal_fee)}, dibayar lebih dulu sebelum barang dikirim balik.</p>
          <p>Pembayaran memakai transfer manual dengan bukti yang diverifikasi admin. Tidak ada payment gateway di MVP.</p>
          <p>Masa penitipan {s.consignment_days} hari sejak pertama tayang, perpanjangan 1x {s.extension_days} hari. Tanpa keputusan dalam {s.final_decision_hours} jam setelah masa habis, barang dianggap diambil kembali.</p>
          <p>Usulan penurunan harga: {s.proposal_schedule_high.join(', ')} hari untuk barang ≥ {rupiah(s.fee_threshold)} (turun {s.proposal_percent_high}%), hari ke-{s.proposal_day_low} untuk barang di bawahnya (turun {s.proposal_percent_low}%). Harga tidak pernah turun di bawah harga minimum consignor dan hanya berubah atas persetujuan consignor.</p>
        </div>
      </section>

      <section id="privasi" className="mb-8">
        <h2 className="text-h3 font-semibold text-ink mb-3">Kebijakan privasi</h2>
        <div className="text-sm text-gray-700 flex flex-col gap-2">
          <p>KTP dan bukti kepemilikan disimpan di penyimpanan privat. Hanya admin Hingo dan pemilik dokumen yang bisa membukanya. Identitas consignor tidak ditampilkan ke pembeli.</p>
          <p>Dokumen identitas dihapus {s.ktp_retention_days} hari setelah barang berstatus akhir, kecuali ada sengketa.</p>
          <p>Nomor WhatsApp dipakai admin untuk menghubungi pengguna secara manual; tidak ada pengiriman WhatsApp otomatis.</p>
          <p>Riwayat status dan riwayat harga hanya bisa ditambah, tidak bisa diubah atau dihapus. Koreksi dilakukan lewat catatan baru.</p>
        </div>
      </section>

      <section id="titip">
        <h2 className="text-h3 font-semibold text-ink mb-3">Titip jual</h2>
        <div className="text-sm text-gray-700 flex flex-col gap-2">
          <p>Consignor mengajukan barang dengan foto, KTP, dan bukti kepemilikan. Pengajuan melewati screening online; setelah disetujui consignor mengisi resi dalam {s.resi_deadline_hours} jam.</p>
          <p>Barang diuji dengan checklist kategori (RAM/SSD/GPU). Laporan uji Hingo menjadi acuan final dan disetujui consignor di awal; bila hasil uji lebih buruk dari klaim, consignor memilih harga disesuaikan atau barang diambil kembali.</p>
          <p>Barang yang tidak berstatus Tayang tidak muncul di katalog. Konsinyasi dikelola tim Hingo; komunikasi berjalan lewat Hingo.</p>
        </div>
      </section>

      <div className="mt-10">
        <Link href="/katalog" className="btn-secondary">← Kembali ke katalog</Link>
      </div>
    </div>
  );
}
