import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { ConsignorNav } from '@/components/consignor/ConsignorNav';
import { ApplyForm } from '@/components/consignor/ApplyForm';

export const revalidate = 0;

export default async function TitipJualPage() {
  const session = await getSession();
  if (!session) redirect('/masuk?next=/titip-jual');

  return (
    <div>
      <ConsignorNav nama={session.profile?.nama} />
      <div className="max-w-[1440px] mx-auto px-5 lg:px-20 py-6">
        <p className="text-xs text-gray-500 mb-2">RUANG PENJUAL / PENGAJUAN BARU</p>
        <h1 className="text-h2 lg:text-h1 font-extrabold text-ink">Gear menganggur? Titip jual aja.</h1>
        <p className="text-sm text-gray-500 mb-5">Ceritakan barangmu apa adanya. Hingo yang cek, simpan, pasarkan, dan kirim ke pembeli.</p>

        <div className="flex flex-wrap gap-2 mb-5">
          <span className="chip chip-active pointer-events-none">1 Pengecekan online</span>
          <span className="chip pointer-events-none">2 Pengiriman ke Hingo</span>
          <span className="chip pointer-events-none">3 Cek kondisi fisik</span>
          <span className="chip pointer-events-none">4 Hasil akhir</span>
        </div>

        <div className="rounded-card bg-yellow-50 px-5 py-4 mb-6 flex gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/icon-shield.svg" alt="" className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold text-ink">Tahap saat ini: Pengecekan online</p>
            <p className="text-[13px] leading-5 text-gray-700">
              Admin meninjau data, foto, dan harga. Kirim barang hanya setelah pengajuan disetujui dan kamu menerima
              instruksi pengiriman.
            </p>
          </div>
        </div>

        <ApplyForm
          email={session.email}
          nama={session.profile?.nama ?? ''}
          whatsapp={session.profile?.whatsapp ?? ''}
        />
      </div>
    </div>
  );
}
