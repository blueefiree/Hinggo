import { NextRequest } from 'next/server';
import { requireAdmin, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { uploadFile, makePath, PUBLIC_BUCKET_TEST } from '@/lib/storage';

/** Simpan laporan uji (fitur 17): checklist per kategori, foto, tautan YouTube, hasil lolos/gagal. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireAdmin(req);
    const admin = createAdminClient();
    const form = await req.formData();
    const passed = String(form.get('passed') ?? '') === '1';
    const kelengkapan = String(form.get('kelengkapan') ?? '').trim();
    const youtubeUrl = String(form.get('youtubeUrl') ?? '').trim();
    const checklistRaw = String(form.get('checklist') ?? '[]');
    const photos = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);

    let checklist: { label: string; ok: boolean }[];
    try {
      checklist = JSON.parse(checklistRaw);
    } catch {
      return Response.json({ error: 'Format checklist tidak valid.' }, { status: 400 });
    }
    if (!Array.isArray(checklist) || checklist.length === 0) {
      return Response.json({ error: 'Checklist wajib diisi.' }, { status: 400 });
    }
    if (youtubeUrl && !/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(youtubeUrl)) {
      return Response.json({ error: 'Tautan video harus dari YouTube.' }, { status: 400 });
    }

    const paths: string[] = [];
    for (const f of photos.slice(0, 6)) {
      const path = makePath(`test-${params.id}`, f);
      await uploadFile(PUBLIC_BUCKET_TEST, path, f);
      paths.push(path);
    }

    const { error } = await admin.from('test_reports').insert({
      item_id: params.id,
      checklist,
      photos: paths,
      youtube_url: youtubeUrl || null,
      kelengkapan: kelengkapan || null,
      passed,
    });
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
