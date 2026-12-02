import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { notify } from '@/lib/notify';

/** Pendaftaran akun (PRD §5 fitur 1 & 8): email + kata sandi, tanpa verifikasi email. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const nama = String(body.nama ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const whatsapp = String(body.whatsapp ?? '').trim();

    if (!nama || !email || !password || !whatsapp) {
      return Response.json({ error: 'Nama, email, WhatsApp, dan kata sandi wajib diisi.' }, { status: 400 });
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return Response.json({ error: 'Format email tidak valid.' }, { status: 400 });
    }
    if (password.length < 8) {
      return Response.json({ error: 'Kata sandi minimal 8 karakter.' }, { status: 400 });
    }
    if (!/^[0-9+\-\s]{9,18}$/.test(whatsapp)) {
      return Response.json({ error: 'Format nomor WhatsApp tidak valid.' }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // PRD: pendaftaran tanpa verifikasi email
      user_metadata: { nama, whatsapp },
    });
    if (error) {
      const msg = /already/i.test(error.message) ? 'Email sudah terdaftar.' : error.message;
      return Response.json({ error: msg }, { status: 400 });
    }
    if (data.user) {
      await admin.from('profiles').update({ nama, whatsapp, email }).eq('id', data.user.id);
    }
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : 'Gagal mendaftar.' }, { status: 400 });
  }
}
