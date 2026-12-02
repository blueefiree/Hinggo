import { createAdminClient } from './supabase/server';

export const PUBLIC_BUCKET_PHOTOS = 'item-photos';
export const PUBLIC_BUCKET_TEST = 'test-photos';
export const PRIVATE_BUCKET_DOCS = 'private-docs';
export const PRIVATE_BUCKET_PAYMENT = 'payment-proofs';
export const PRIVATE_BUCKET_CLAIM = 'claim-photos';

export async function uploadFile(
  bucket: string,
  path: string,
  file: File
): Promise<string> {
  const admin = createAdminClient();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error } = await admin.storage.from(bucket).upload(path, bytes, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  });
  if (error) throw new Error(`Upload gagal: ${error.message}`);
  return path;
}

export function publicUrl(bucket: string, path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return `${base}/storage/v1/object/public/${bucket}/${path}`;
}

export async function signedUrl(bucket: string, path: string, expiresIn = 3600): Promise<string | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.storage.from(bucket).createSignedUrl(path, expiresIn);
  if (error) return null;
  return data.signedUrl;
}

/** URL foto barang: storage path -> public URL; path lokal ("/assets/..") dipakai langsung. */
export function photoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith('/') || path.startsWith('http')) return path;
  return publicUrl(PUBLIC_BUCKET_PHOTOS, path);
}

export function makePath(prefix: string, file: File): string {
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase();
  const safe = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  return `${prefix}/${safe}`;
}
