'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

/** Masuk atau daftar (keputusan desain A: email + kata sandi, gaya visual Figma). */
export function AuthForm() {
  const [mode, setMode] = useState<'masuk' | 'daftar'>('masuk');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next') ?? '/';

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const form = new FormData(e.currentTarget);
    const email = String(form.get('email') ?? '');
    const password = String(form.get('password') ?? '');
    const supabase = createClient();

    if (mode === 'daftar') {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama: form.get('nama'),
          email,
          password,
          whatsapp: form.get('whatsapp'),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Gagal mendaftar.');
        setLoading(false);
        return;
      }
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError(signInError.message === 'Invalid login credentials' ? 'Email atau kata sandi salah.' : signInError.message);
      setLoading(false);
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <div className="min-h-[70vh] px-5 lg:px-0">
      <div className="max-w-[420px] mx-auto pt-8 pb-16">
        <h1 className="text-h2 font-extrabold text-ink mb-2">Masuk atau daftar</h1>
        <p className="text-sm text-gray-500 mb-6">Gunakan email dan kata sandi untuk mengakses Hingo.</p>

        <div className="flex gap-2 mb-6">
          <button type="button" onClick={() => setMode('masuk')} className={`chip ${mode === 'masuk' ? 'chip-active' : ''}`}>
            Masuk
          </button>
          <button type="button" onClick={() => setMode('daftar')} className={`chip ${mode === 'daftar' ? 'chip-active' : ''}`}>
            Daftar akun baru
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          {mode === 'daftar' && (
            <>
              <div>
                <label className="field-label" htmlFor="nama">Nama lengkap</label>
                <input id="nama" name="nama" required className="field" placeholder="Nama sesuai KTP" />
              </div>
              <div>
                <label className="field-label" htmlFor="whatsapp">Nomor WhatsApp</label>
                <input id="whatsapp" name="whatsapp" required className="field" placeholder="+62 812 3456 7890" />
                <p className="text-xs text-gray-500 mt-1">Dipakai admin untuk menghubungimu secara manual.</p>
              </div>
            </>
          )}
          <div>
            <label className="field-label" htmlFor="email">Alamat email</label>
            <input id="email" name="email" type="email" required className="field" placeholder="nama@email.com" />
          </div>
          <div>
            <label className="field-label" htmlFor="password">Kata sandi</label>
            <input id="password" name="password" type="password" required minLength={8} className="field" placeholder="Minimal 8 karakter" />
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Memproses...' : mode === 'masuk' ? 'Masuk' : 'Daftar dan masuk'}
          </button>
        </form>

        <div className="rounded-tile bg-yellow-50 p-5 mt-6 flex gap-3">
          <span className="text-sm">🔑</span>
          <p className="text-[13px] leading-5 text-ink">
            Baru di Hingo? Satu akun bisa jadi consignor dan pembeli sekaligus. KTP dan bukti kepemilikan diunggah
            saat mengajukan barang (bukan saat daftar).
          </p>
        </div>
        <p className="text-xs text-gray-500 mt-6">
          Dengan melanjutkan, kamu menyetujui{' '}
          <Link href="/kebijakan#syarat" className="underline">Syarat &amp; Ketentuan</Link> serta{' '}
          <Link href="/kebijakan#privasi" className="underline">Kebijakan Privasi</Link> Hingo.
        </p>
      </div>
    </div>
  );
}
