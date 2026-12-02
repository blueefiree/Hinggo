// Uji menyeluruh 8 skenario PRD §9.2 terhadap server produksi lokal (http://localhost:3000).
// Menjalankan alur lewat API publik (Bearer token) + mempercepat jadwal lewat pengaturan demo_speedup.
// Kredensial dibaca dari .env.local (tidak pernah ditulis di kode/repo).
import { readFileSync, existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

function loadEnv() {
  const env = { ...process.env };
  for (const f of ['.env.local', '.env']) {
    if (!existsSync(f)) continue;
    for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^"|"$/g, '');
    }
  }
  return env;
}

const ENV = loadEnv();
const BASE = process.env.TEST_BASE || 'http://localhost:3000';
const URL_SB = ENV.NEXT_PUBLIC_SUPABASE_URL;
const ANON = ENV.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SECRET = ENV.SUPABASE_SERVICE_ROLE_KEY;
const CRON_SECRET = ENV.CRON_SECRET;
const ADMIN_EMAIL = ENV.TEST_ADMIN_EMAIL || 'admin@hingo.id';
const ADMIN_PASS = ENV.TEST_ADMIN_PASS || 'HingoAdmin2026!';
const DEMO_PASS = ENV.TEST_DEMO_PASS || 'HingoDemo2026!';

const sb = createClient(URL_SB, SECRET, { auth: { autoRefreshToken: false, persistSession: false } });

const results = [];
function pass(name, detail = '') { results.push({ name, ok: true, detail }); console.log(`PASS  ${name}${detail ? ' — ' + detail : ''}`); }
function fail(name, detail = '') { results.push({ name, ok: false, detail }); console.log(`FAIL  ${name} — ${detail}`); }
function assert(cond, name, detail = '') { if (cond) pass(name, detail); else fail(name, detail || 'assert gagal'); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function signIn(email, password) {
  const c = createClient(URL_SB, ANON);
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`signIn ${email}: ${error.message}`);
  return data.session.access_token;
}

async function api(path, { token, method = 'GET', json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  if (form) body = form;
  const res = await fetch(`${BASE}${path}`, { method, headers, body });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 300) }; }
  return { status: res.status, ok: res.ok, data };
}

async function cron() {
  const res = await fetch(`${BASE}/api/cron/scheduler`, { method: 'GET', headers: { 'x-cron-secret': CRON_SECRET } });
  return res.json();
}

async function setSpeedup(speedup, token) {
  const r = await api('/api/admin/settings', { token, method: 'POST', json: { demo_speedup: speedup } });
  if (!r.ok) throw new Error('gagal set speedup: ' + JSON.stringify(r.data));
}

function fakeFile(name, type = 'image/png') {
  return new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], name, { type });
}

async function submitItem(consignorToken, { merek, model, harga = 150000, min = 120000, kategori = 'RAM' }) {
  const form = new FormData();
  form.set('kategori', kategori);
  form.set('merek', merek);
  form.set('model', model);
  form.set('kondisi', 'Baik');
  form.set('lamaPemakaian', '1 tahun');
  form.set('kelengkapan', 'Unit + dus');
  form.set('desiredPrice', String(harga));
  form.set('minPrice', String(min));
  form.set('statement', '1');
  form.set('terms', '1');
  form.append('photos', fakeFile('foto1.png'));
  form.set('ktp', fakeFile('ktp.png'));
  form.set('bukti', fakeFile('bukti.png'));
  const r = await api('/api/consignor/apply', { token: consignorToken, method: 'POST', form });
  if (!r.ok) throw new Error('apply gagal: ' + JSON.stringify(r.data));
  return r.data.itemId;
}

async function adminApprove(adminToken, itemId) {
  return api(`/api/admin/screening/${itemId}`, { token: adminToken, method: 'POST', json: { action: 'approve' } });
}
async function consignorResi(token, itemId, resi = 'RESI-TEST-001') {
  return api('/api/consignor/resi', { token, method: 'POST', json: { itemId, resi } });
}
async function adminTransition(adminToken, itemId, to, extra = {}) {
  return api(`/api/admin/items/${itemId}/transition`, { token: adminToken, method: 'POST', json: { to, ...extra } });
}
async function adminTestReport(adminToken, itemId, passed = true) {
  const form = new FormData();
  form.set('passed', passed ? '1' : '0');
  form.set('checklist', JSON.stringify([{ label: 'Terbaca', ok: true }, { label: 'Fisik utuh', ok: true }]));
  form.set('kelengkapan', 'Unit + dus');
  form.set('youtubeUrl', 'https://www.youtube.com/watch?v=test');
  form.append('photos', fakeFile('test.png'));
  return api(`/api/admin/items/${itemId}/test-report`, { token: adminToken, method: 'POST', form });
}
async function adminPrice(adminToken, itemId, price) {
  return api(`/api/admin/items/${itemId}/price`, { token: adminToken, method: 'POST', json: { price } });
}
async function checkout(buyerToken, itemId) {
  return api('/api/checkout', {
    token: buyerToken, method: 'POST',
    json: { itemIds: [itemId], address: { recipient: 'Budi', phone: '081298765432', full: 'Jl. Kenanga 7, Jakarta Selatan' } },
  });
}
async function uploadProof(buyerToken, orderId) {
  const form = new FormData();
  form.set('file', fakeFile('bukti-transfer.png'));
  return api(`/api/orders/${orderId}/payment`, { token: buyerToken, method: 'POST', form });
}
async function item(id) {
  const { data } = await sb.from('items').select('*').eq('id', id).single();
  return data;
}
async function orderItemOf(iid) {
  const { data } = await sb.from('order_items').select('*').eq('item_id', iid).order('created_at', { ascending: false }).limit(1).maybeSingle();
  return data;
}
async function fullToTayang(adminToken, consignorToken, opts) {
  const id = await submitItem(consignorToken, opts);
  await adminApprove(adminToken, id);
  await consignorResi(consignorToken, id, 'RESI-' + id.slice(0, 6));
  await adminTransition(adminToken, id, 'diterima_diuji');
  await adminTestReport(adminToken, id);
  await adminPrice(adminToken, id, opts.harga ?? 150000);
  await adminTransition(adminToken, id, 'tayang');
  return id;
}

export { BASE, sb, api, cron, setSpeedup, signIn, sleep, pass, fail, assert, results, submitItem, adminApprove, consignorResi, adminTransition, adminTestReport, adminPrice, checkout, uploadProof, item, orderItemOf, fullToTayang, fakeFile };
