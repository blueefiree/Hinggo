import { createServerSupabase, createAdminClient } from './supabase/server';
import type { NextRequest } from 'next/server';
import type { Profile } from './types';

export interface SessionInfo {
  userId: string;
  email: string;
  profile: Profile | null;
}

/** Sesi dari header Authorization: Bearer <access_token> (dipakai klien API & skrip uji). */
async function bearerSession(req?: NextRequest): Promise<SessionInfo | null> {
  const header = req?.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return null;
    const { data: profile } = await admin.from('profiles').select('*').eq('id', data.user.id).single();
    return { userId: data.user.id, email: data.user.email ?? '', profile: profile as Profile | null };
  } catch {
    return null;
  }
}

/** Ambil sesi dari cookie (RLS berlaku) atau Bearer token. */
export async function getSession(req?: NextRequest): Promise<SessionInfo | null> {
  const bearer = await bearerSession(req);
  if (bearer) return bearer;
  const supabase = createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  return { userId: user.id, email: user.email ?? '', profile: profile as Profile | null };
}

/** Untuk API route: sesi + cek akun aktif. */
export async function requireUser(req?: NextRequest): Promise<SessionInfo> {
  const s = await getSession(req);
  if (!s) throw new AuthError('Silakan masuk terlebih dahulu.', 401);
  if (s.profile && !s.profile.aktif) throw new AuthError('Akun Anda dinonaktifkan.', 403);
  return s;
}

export async function requireAdmin(req?: NextRequest): Promise<SessionInfo> {
  const s = await requireUser(req);
  if (!s.profile?.is_admin) throw new AuthError('Hanya admin yang boleh melakukan tindakan ini.', 403);
  return s;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function errorResponse(e: unknown): Response {
  const status = e instanceof AuthError ? e.status : 400;
  const message = e instanceof Error ? e.message : 'Terjadi kesalahan.';
  return Response.json({ error: message }, { status });
}

/** Cek akun masih aktif walau sesi cookie ada (akun nonaktif tidak bisa masuk). */
export async function isActiveUser(userId: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data } = await admin.from('profiles').select('aktif').eq('id', userId).single();
  return data?.aktif === true;
}
