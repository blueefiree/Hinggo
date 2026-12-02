import nodemailer, { type Transporter } from 'nodemailer';
import { createAdminClient } from './supabase/server';

let transporter: Transporter | null = null;
let smtpChecked = false;

function getTransporter(): Transporter | null {
  if (smtpChecked) return transporter;
  smtpChecked = true;
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
  return transporter;
}

export interface NotifyInput {
  recipientId: string;
  recipientEmail?: string;
  event: string;
  title: string;
  body: string;
  /** false = hanya penanda dasbor (tanpa email), mis. "barang di keranjang terjual" */
  email?: boolean;
}

/**
 * Kirim notifikasi (PRD §7): email SMTP + penanda dasbor.
 * Kegagalan kirim dicatat di notification_log (tanpa percobaan ulang otomatis).
 */
export async function notify(input: NotifyInput): Promise<void> {
  const admin = createAdminClient();
  const useEmail = input.email !== false;
  const t = useEmail ? getTransporter() : null;

  // Jika SMTP belum dikonfigurasi, catat kegagalan langsung tanpa query update tambahan.
  if (useEmail && !t) {
    await admin.from('notification_log').insert({
      recipient_id: input.recipientId,
      event: input.event,
      title: input.title,
      body: input.body,
      channel: 'email',
      email_status: 'gagal',
      error: 'SMTP belum dikonfigurasi (set SMTP_HOST/SMTP_USER/SMTP_PASS).',
    });
    return;
  }

  const { data: row, error: insertError } = await admin
    .from('notification_log')
    .insert({
      recipient_id: input.recipientId,
      event: input.event,
      title: input.title,
      body: input.body,
      channel: useEmail ? 'email' : 'dasbor',
      email_status: useEmail ? null : 'dilewati',
    })
    .select('id')
    .single();
  if (insertError || !row) {
    console.error('Gagal mencatat notifikasi:', insertError?.message);
    return;
  }

  if (!useEmail) return;

  let status: 'terkirim' | 'gagal' = 'gagal';
  let errorMsg: string | null = null;
  try {
    if (!input.recipientEmail) {
      errorMsg = 'Email penerima kosong.';
    } else {
      await t!.sendMail({
        from: process.env.SMTP_FROM || 'Hingo <no-reply@hingo.id>',
        to: input.recipientEmail,
        subject: `[Hingo] ${input.title}`,
        text: `${input.body}\n\n— Hingo\nDasbor: ${process.env.NEXT_PUBLIC_SITE_URL || ''}`,
      });
      status = 'terkirim';
    }
  } catch (e) {
    errorMsg = e instanceof Error ? e.message : String(e);
  }

  await admin
    .from('notification_log')
    .update({ email_status: status, error: errorMsg })
    .eq('id', row.id);
}
