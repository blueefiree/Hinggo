import { getSettings } from '@/lib/settings';
import { SettingsForm } from '@/components/admin/AdminActions';
import { CalcTester } from '@/components/admin/CalcTester';

export const revalidate = 0;

export default async function PengaturanPage() {
  const settings = await getSettings();
  return (
    <div className="flex flex-col gap-6 max-w-[1000px]">
      <div>
        <h1 className="text-h2 font-bold text-ink">Pengaturan</h1>
        <p className="text-sm text-gray-500">
          Semua angka aturan bisnis disimpan di database (fitur 23) dan langsung dipakai perhitungan berikutnya.
          Perubahan harga hanya berlaku untuk transaksi baru.
        </p>
      </div>
      <div className="rounded-card border border-gray-200 bg-white p-6">
        <SettingsForm settings={settings} />
      </div>
      <div className="rounded-card border border-gray-200 bg-white p-6">
        <h2 className="text-h3 font-semibold text-ink mb-2">Uji perhitungan fee (PRD §6.1)</h2>
        <CalcTester feeFlat={settings.fee_flat} feePercent={settings.fee_percent} feeThreshold={settings.fee_threshold} />
      </div>
      <div className="rounded-card border border-gray-200 bg-white p-6">
        <h2 className="text-h3 font-semibold text-ink mb-2">Daftar alasan penolakan baku</h2>
        <ul className="list-disc pl-5 text-sm text-gray-700">
          {settings.rejection_reasons.map((r) => <li key={r}>{r}</li>)}
        </ul>
      </div>
    </div>
  );
}
