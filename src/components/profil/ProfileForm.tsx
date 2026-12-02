'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function ProfileForm({
  profile,
}: {
  profile: {
    nama: string; whatsapp: string; bank_name: string | null; bank_account: string | null; bank_holder: string | null;
    address_label: string | null; address_recipient: string | null; address_phone: string | null; address_full: string | null;
  };
}) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const router = useRouter();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true); setMessage(''); setError('');
    const fd = new FormData(e.currentTarget);
    const body = Object.fromEntries(fd.entries());
    const res = await fetch('/api/profile', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) setError(data.error ?? 'Gagal menyimpan.');
    else { setMessage('Profil tersimpan.'); router.refresh(); }
  }

  return (
    <form onSubmit={submit} className="grid lg:grid-cols-2 gap-6">
      <div className="rounded-card border border-gray-200 p-6 flex flex-col gap-4">
        <h2 className="text-h3 font-semibold text-ink">Data diri</h2>
        <div>
          <label className="field-label">Nama</label>
          <input name="nama" defaultValue={profile.nama} className="field" />
        </div>
        <div>
          <label className="field-label">Nomor WhatsApp</label>
          <input name="whatsapp" defaultValue={profile.whatsapp} className="field" placeholder="0812xxxx" />
        </div>
      </div>

      <div className="rounded-card border border-gray-200 p-6 flex flex-col gap-4">
        <h2 className="text-h3 font-semibold text-ink">Rekening pembayaran consignor</h2>
        <div>
          <label className="field-label">Nama bank</label>
          <input name="bank_name" defaultValue={profile.bank_name ?? ''} className="field" placeholder="BCA" />
        </div>
        <div>
          <label className="field-label">Nomor rekening</label>
          <input name="bank_account" defaultValue={profile.bank_account ?? ''} className="field" placeholder="1234567890" />
        </div>
        <div>
          <label className="field-label">Nama pemilik rekening</label>
          <input name="bank_holder" defaultValue={profile.bank_holder ?? ''} className="field" placeholder="Nama sesuai rekening" />
        </div>
      </div>

      <div className="rounded-card border border-gray-200 p-6 flex flex-col gap-4 lg:col-span-2">
        <h2 className="text-h3 font-semibold text-ink">Alamat pengiriman</h2>
        <div className="grid lg:grid-cols-2 gap-4">
          <div><label className="field-label">Label alamat</label><input name="address_label" defaultValue={profile.address_label ?? ''} className="field" placeholder="Rumah" /></div>
          <div><label className="field-label">Nama penerima</label><input name="address_recipient" defaultValue={profile.address_recipient ?? ''} className="field" /></div>
          <div><label className="field-label">Nomor HP</label><input name="address_phone" defaultValue={profile.address_phone ?? ''} className="field" /></div>
        </div>
        <div><label className="field-label">Alamat lengkap</label><textarea name="address_full" defaultValue={profile.address_full ?? ''} className="field h-24 py-3" /></div>
      </div>

      <div className="lg:col-span-2 flex items-center gap-4">
        <button disabled={loading} className="btn-primary">{loading ? 'Menyimpan...' : 'Simpan profil'}</button>
        {message && <span className="text-sm text-success">{message}</span>}
        {error && <span className="text-sm text-danger">{error}</span>}
      </div>
    </form>
  );
}
