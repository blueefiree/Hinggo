'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function ApplyForm({ email, nama, whatsapp }: { email: string; nama: string; whatsapp: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [photos, setPhotos] = useState<FileList | null>(null);
  const router = useRouter();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const form = new FormData(e.currentTarget);
    const res = await fetch('/api/consignor/apply', { method: 'POST', body: form });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? 'Gagal mengirim pengajuan.');
      return;
    }
    router.push('/consignor');
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="grid lg:grid-cols-[1fr_360px] gap-6 items-start">
      <div className="flex flex-col gap-6">
        <div className="rounded-card border border-gray-200 p-6">
          <h2 className="text-h3 font-semibold text-ink mb-1">01 · Tentang barangmu</h2>
          <p className="text-xs text-gray-500 mb-4">Isian bertanda * wajib diisi.</p>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="field-label" htmlFor="kategori">Kategori *</label>
              <select id="kategori" name="kategori" required className="field">
                <option value="">Pilih kategori</option>
                <option value="RAM">RAM</option>
                <option value="SSD">SSD</option>
                <option value="GPU">GPU</option>
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="merek">Merek *</label>
              <input id="merek" name="merek" required className="field" placeholder="Contoh: Corsair" />
            </div>
            <div>
              <label className="field-label" htmlFor="model">Nama / model *</label>
              <input id="model" name="model" required className="field" placeholder="Contoh: Vengeance 16GB DDR4" />
            </div>
            <div>
              <label className="field-label" htmlFor="lamaPemakaian">Lama pemakaian *</label>
              <input id="lamaPemakaian" name="lamaPemakaian" required className="field" placeholder="Contoh: 10 bulan" />
            </div>
          </div>
        </div>

        <div className="rounded-card border border-gray-200 p-6 flex flex-col gap-4">
          <div>
            <h2 className="text-h3 font-semibold text-ink mb-1">02 · Kondisi &amp; kelengkapan</h2>
            <label className="field-label mt-3" htmlFor="kondisi">Kondisi saat ini *</label>
            <select id="kondisi" name="kondisi" required className="field">
              <option value="">Pilih kondisi</option>
              <option value="Sangat baik">Sangat baik</option>
              <option value="Baik">Baik</option>
              <option value="Layak pakai">Layak pakai</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="notes">Kondisi aktual &amp; catatan</label>
            <textarea id="notes" name="notes" className="field h-24 py-3" placeholder="Jelaskan kondisi aktual, cacat/lecet, kelengkapan yang disertakan." />
          </div>
          <div>
            <label className="field-label" htmlFor="kelengkapan">Kelengkapan yang ikut dititipkan *</label>
            <textarea id="kelengkapan" name="kelengkapan" required className="field h-20 py-3" placeholder="Contoh: unit RAM, dus, nota pembelian" />
          </div>
        </div>

        <div className="rounded-card border border-gray-200 p-6">
          <h2 className="text-h3 font-semibold text-ink mb-1">03 · Foto barang asli</h2>
          <p className="text-xs text-gray-500 mb-4">Tampilkan keseluruhan, detail, kelengkapan. Maks. 6 foto.</p>
          <input
            name="photos" type="file" accept="image/*" multiple required
            onChange={(e) => setPhotos(e.target.files)} className="field py-2.5 text-sm"
          />
          <p className="text-xs text-gray-500 mt-2">{photos?.length ?? 0} foto terpilih · Pastikan gores terlihat jelas sebelum mengirim.</p>
        </div>

        <div className="rounded-card border border-gray-200 p-6">
          <h2 className="text-h3 font-semibold text-ink mb-1">04 · Harga yang kamu harapkan</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="field-label" htmlFor="desiredPrice">Harga yang diinginkan *</label>
              <input id="desiredPrice" name="desiredPrice" inputMode="numeric" required className="field" placeholder="Rp850.000" />
            </div>
            <div>
              <label className="field-label" htmlFor="minPrice">Harga minimum *</label>
              <input id="minPrice" name="minPrice" inputMode="numeric" required className="field" placeholder="Rp750.000" />
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Ini usulan, bukan harga final. Harga jual disepakati dengan admin; usulan penurunan harga tidak akan pernah
            melewati harga minimummu.
          </p>
        </div>

        <div className="rounded-card border border-gray-200 p-6 flex flex-col gap-4">
          <h2 className="text-h3 font-semibold text-ink">05 · Dokumen &amp; persetujuan</h2>
          <div>
            <label className="field-label" htmlFor="ktp">Unggah foto KTP *</label>
            <input id="ktp" name="ktp" type="file" accept="image/*" required className="field py-2.5 text-sm" />
            <p className="text-xs text-gray-500 mt-1">Hanya admin dan kamu yang bisa melihat KTP. Disimpan di penyimpanan privat.</p>
          </div>
          <div>
            <label className="field-label" htmlFor="bukti">Unggah bukti kepemilikan *</label>
            <input id="bukti" name="bukti" type="file" accept="image/*,application/pdf" required className="field py-2.5 text-sm" />
            <p className="text-xs text-gray-500 mt-1">Nota/tangkapan layar pembelian, foto serial number bersama kertas bertulis nama &amp; tanggal, atau foto dus.</p>
          </div>
          <label className="flex gap-3 text-sm text-gray-700 cursor-pointer">
            <input type="checkbox" name="statement" value="1" required className="w-4 h-4 mt-1 accent-yellow-500" />
            <span>Saya pemilik sah barang ini, informasi kondisi, cacat, serta foto yang saya berikan benar, dan barang tidak sedang dijual di tempat lain.</span>
          </label>
          <label className="flex gap-3 text-sm text-gray-700 cursor-pointer">
            <input type="checkbox" name="terms" value="1" required className="w-4 h-4 mt-1 accent-yellow-500" />
            <span>
              Saya menyetujui syarat penitipan Hingo: fee Rp10.000 untuk harga jual sampai Rp200.000 atau 5% di atasnya;
              ongkir pengiriman ke Hingo dan ongkir kembali ditanggung consignor; pembayaran setelah garansi 7 hari lewat;
              usulan penurunan harga perlu persetujuan saya; masa penitipan 60 hari, perpanjangan 1x 30 hari, dan tanpa
              keputusan dalam 3x24 jam setelah masa habis barang dianggap diambil kembali.
            </span>
          </label>
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex flex-col lg:flex-row gap-3">
          <button type="button" className="btn-secondary flex-1" disabled>Simpan draf (tidak tersedia di MVP)</button>
          <button type="submit" disabled={loading} className="btn-primary flex-1">
            {loading ? 'Mengirim...' : 'Kirim untuk review'}
          </button>
        </div>
        <p className="text-xs text-gray-500">Pengajuan dikirim ke admin, bukan langsung ditayangkan di katalog.</p>
      </div>

      <div className="flex flex-col gap-4">
        <div className="rounded-card border border-yellow-500 bg-yellow-50 p-6">
          <h2 className="text-base font-bold text-ink mb-3">Setelah kamu mengajukan</h2>
          <ol className="text-[13px] leading-5 text-gray-700 flex flex-col gap-2">
            <li><span className="font-semibold text-ink">1. Pengecekan online</span> — admin meninjau data, foto, dan harga.</li>
            <li><span className="font-semibold text-ink">2. Pengiriman ke Hingo</span> — setelah disetujui, kamu mengisi resi dalam 2x24 jam.</li>
            <li><span className="font-semibold text-ink">3. Cek kondisi fisik</span> — tim Hingo menguji dengan checklist kategori.</li>
            <li><span className="font-semibold text-ink">4. Hasil akhir</span> — disetujui/tayang, ditolak, atau diambil kembali.</li>
          </ol>
        </div>

        <div className="rounded-card border border-gray-200 p-6">
          <h2 className="text-base font-bold text-ink mb-2">Belum cocok? Tetap jelas.</h2>
          <p className="text-[13px] leading-5 text-gray-700 mb-4">
            Pengajuan bisa ditolak dengan alasan. Jika barang sudah di Hingo dan tidak dilanjutkan, pengembalian
            dibahas dengan admin; bukan otomatis dijual.
          </p>
          <a href="/chat" className="btn-secondary w-full">Tanya admin Hingo</a>
        </div>

        <div className="rounded-card border border-gray-200 p-5 text-xs text-gray-500">
          Kontak pemilik: <span className="text-ink font-medium">{nama || '-'}</span> · {whatsapp || '-'} · {email}
        </div>
      </div>
    </form>
  );
}
