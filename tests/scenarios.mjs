import {
  sb, api, cron, setSpeedup, signIn, sleep, pass, fail, assert, results,
  submitItem, adminApprove, consignorResi, adminTransition, adminTestReport, adminPrice,
  checkout, uploadProof, item, orderItemOf, fullToTayang, fakeFile,
} from './helpers.mjs';

const ADMIN_EMAIL = 'admin@hingo.id';
const ADMIN_PASS = 'HingoAdmin2026!';
const CONSIGNOR_EMAIL = 'consignor@hingo.id';
const BUYER_EMAIL = 'pembeli@hingo.id';
const DEMO_PASS = 'HingoDemo2026!';
const SPEED = 28800; // 1 hari = 3 detik

let adminToken, consignorToken, buyerToken, buyer2Token;

async function registerBuyer2() {
  const email = `buyer2-test-${Date.now()}@hingo.id`;
  const reg = await api('/api/auth/register', {
    method: 'POST',
    json: { nama: 'Buyer Dua', email, password: 'Buyer2Test2026!', whatsapp: '081200001111' },
  });
  if (!reg.ok && !/sudah terdaftar/i.test(JSON.stringify(reg.data))) throw new Error('register buyer2 gagal');
  return signIn(email, 'Buyer2Test2026!');
}

async function main() {
  console.log('== Setup ==');
  adminToken = await signIn(ADMIN_EMAIL, ADMIN_PASS);
  consignorToken = await signIn(CONSIGNOR_EMAIL, DEMO_PASS);
  buyerToken = await signIn(BUYER_EMAIL, DEMO_PASS);
  buyer2Token = await registerBuyer2();
  await setSpeedup(SPEED, adminToken);
  pass('Setup akun & percepatan jadwal', `demo_speedup=${SPEED}`);

  // ===== Fitur 26: contoh fee §6.1 =====
  const { data: settingsRows } = await sb.from('settings').select('key,value').in('key', ['fee_flat', 'fee_percent', 'fee_threshold']);
  const cfg = Object.fromEntries((settingsRows ?? []).map((r) => [r.key, Number(r.value)]));
  const fee = (p) => (p <= cfg.fee_threshold ? cfg.fee_flat : Math.round((p * cfg.fee_percent) / 100));
  assert(
    fee(150000) === 10000 && fee(200000) === 10000 && fee(500000) === 25000 && fee(1500000) === 75000,
    'Fitur 26 — perhitungan fee sesuai tabel §6.1',
    `150k=${fee(150000)} 200k=${fee(200000)} 500k=${fee(500000)} 1.5jt=${fee(1500000)}`
  );

  // ===== Skenario 1: Jalur lancar =====
  console.log('\n== Skenario 1: jalur lancar ==');
  const itemA = await fullToTayang(adminToken, consignorToken, { merek: 'TestFlow', model: 'RAM Lancar 8GB', harga: 150000, min: 120000 });
  let st = await item(itemA);
  assert(st.status === 'tayang', 'S1 barang tayang setelah uji + harga', st.status);

  const co = await checkout(buyerToken, itemA);
  assert(co.ok, 'S1 checkout berhasil', JSON.stringify(co.data).slice(0, 120));
  const orderId = co.data.orderId;
  st = await item(itemA);
  assert(st.status === 'ditahan', 'S1 barang ditahan setelah checkout', st.status);

  await uploadProof(buyerToken, orderId);
  const verify = await api(`/api/admin/orders/${orderId}/verify`, { token: adminToken, method: 'POST', json: {} });
  assert(verify.ok, 'S1 admin verifikasi bukti transfer', JSON.stringify(verify.data).slice(0, 120));
  st = await item(itemA);
  assert(st.status === 'dibayar_dikemas', 'S1 status Dibayar, dikemas', st.status);

  const ship = await api(`/api/admin/orders/${orderId}/ship`, { token: adminToken, method: 'POST', json: { resi: 'JNE-TEST-1', courier: 'JNE REG' } });
  assert(ship.ok, 'S1 admin isi resi', JSON.stringify(ship.data).slice(0, 120));
  st = await item(itemA);
  assert(st.status === 'dikirim_pembeli', 'S1 status Dikirim ke pembeli', st.status);

  const recv = await api(`/api/admin/orders/${orderId}/received`, { token: adminToken, method: 'POST', json: {} });
  assert(recv.ok, 'S1 admin isi tanggal terima (garansi mulai)', JSON.stringify(recv.data).slice(0, 120));
  st = await item(itemA);
  assert(st.status === 'diterima_pembeli', 'S1 status Diterima pembeli', st.status);

  await sleep(22000); // garansi 7 hari = 21 detik pada speedup ini
  await cron();
  st = await item(itemA);
  assert(st.status === 'siap_dibayar', 'S1 garansi lewat -> Siap dibayar ke consignor', st.status);

  const oiA = await orderItemOf(itemA);
  assert(Number(oiA.fee) === 10000 && Number(oiA.consignor_amount) === 140000, 'S1 fee & jumlah consignor benar', `fee=${oiA.fee} amount=${oiA.consignor_amount}`);

  const payoutForm = new FormData();
  payoutForm.set('orderItemId', oiA.id);
  payoutForm.set('file', fakeFile('bukti-payout.png'));
  const payout = await api('/api/admin/payouts', { token: adminToken, method: 'POST', form: payoutForm });
  assert(payout.ok, 'S1 admin mencatat pembayaran consignor', JSON.stringify(payout.data).slice(0, 120));
  st = await item(itemA);
  assert(st.status === 'consignor_dibayar', 'S1 status Consignor sudah dibayar', st.status);

  // ===== Skenario 3: penahanan =====
  console.log('\n== Skenario 3: penahanan ==');
  const itemE = await fullToTayang(adminToken, consignorToken, { merek: 'TestHold', model: 'SSD Tahan 240GB', harga: 300000, min: 250000, kategori: 'SSD' });
  const coE = await checkout(buyerToken, itemE);
  assert(coE.ok, 'S3 checkout untuk uji penahanan', '');
  const orderE = coE.data.orderId;
  await sleep(5000); // penahanan 24 jam = 3 detik
  await cron();
  st = await item(itemE);
  assert(st.status === 'tayang', 'S3 tanpa bukti transfer 24 jam -> barang kembali Tayang', st.status);
  const { data: ordE } = await sb.from('orders').select('status').eq('id', orderE).single();
  assert(ordE.status === 'dibatalkan', 'S3 pesanan dibatalkan otomatis', ordE.status);

  const itemF = await fullToTayang(adminToken, consignorToken, { merek: 'TestRace', model: 'RAM Rebutan 8GB', harga: 200000, min: 150000 });
  const first = await checkout(buyerToken, itemF);
  const second = await checkout(buyer2Token, itemF);
  assert(first.ok && second.status === 409, 'S3 dua pembeli checkout barang sama: hanya pertama berhasil', `first=${first.status} second=${second.status}`);

  // ===== Skenario 2: penolakan =====
  console.log('\n== Skenario 2: penolakan ==');
  const itemB = await submitItem(consignorToken, { merek: 'TestReject', model: 'RAM Ditolak Screening', harga: 100000, min: 90000 });
  const reject = await api(`/api/admin/screening/${itemB}`, { token: adminToken, method: 'POST', json: { action: 'reject', reason: 'Barang tidak berfungsi', note: 'Tidak menyala' } });
  assert(reject.ok, 'S2a admin menolak pengajuan saat screening', JSON.stringify(reject.data).slice(0, 100));
  st = await item(itemB);
  assert(st.status === 'ditolak_screening' && st.rejection_reason === 'Barang tidak berfungsi', 'S2a status Ditolak saat screening + alasan baku', st.status);

  const itemC = await submitItem(consignorToken, { merek: 'TestExpire', model: 'SSD Resi Telat', harga: 110000, min: 100000, kategori: 'SSD' });
  await adminApprove(adminToken, itemC);
  await sleep(9000);
  await cron();
  st = await item(itemC);
  assert(st.status === 'ditolak_screening', 'S2b resi tidak diisi 2x24 jam -> pengajuan kedaluwarsa', st.status);

  const itemD = await submitItem(consignorToken, { merek: 'TestCheck', model: 'GPU Gagal Uji 2GB', harga: 400000, min: 300000, kategori: 'GPU' });
  await adminApprove(adminToken, itemD);
  await consignorResi(consignorToken, itemD, 'RESI-D-1');
  await adminTransition(adminToken, itemD, 'diterima_diuji');
  const rejD = await adminTransition(adminToken, itemD, 'ditolak_pengecekan', { rejectionReason: 'Barang tidak berfungsi', note: 'Artefak saat uji' });
  assert(rejD.ok, 'S2c admin menolak setelah pengecekan', JSON.stringify(rejD.data).slice(0, 100));
  const retD = await adminTransition(adminToken, itemD, 'menunggu_ongkir_kembali', { returnReason: 'ditolak' });
  assert(retD.ok, 'S2c masuk Menunggu ongkir kembali', JSON.stringify(retD.data).slice(0, 100));
  const { data: retRowD } = await sb.from('item_returns').select('*').eq('item_id', itemD).order('created_at', { ascending: false }).limit(1).single();
  const retFormD = new FormData();
  retFormD.set('itemId', itemD);
  retFormD.set('file', fakeFile('ongkir-balik.png'));
  const paidD = await api('/api/consignor/return-payment', { token: consignorToken, method: 'POST', form: retFormD });
  assert(paidD.ok, 'S2c consignor mengunggah bukti ongkir kembali', JSON.stringify(paidD.data).slice(0, 100));
  const lunasD = await api(`/api/admin/returns/${retRowD.id}`, { token: adminToken, method: 'POST', json: { action: 'lunas' } });
  assert(lunasD.ok, 'S2c admin verifikasi ongkir lunas', '');
  const kirimD = await adminTransition(adminToken, itemD, 'dikembalikan', { returnResi: 'RESI-BALIK-D' });
  assert(kirimD.ok, 'S2c barang dikirim balik -> Dikembalikan ke consignor', JSON.stringify(kirimD.data).slice(0, 100));
  st = await item(itemD);
  assert(st.status === 'dikembalikan', 'S2c status akhir Dikembalikan ke consignor', st.status);

  // ===== Skenario 4: klaim =====
  console.log('\n== Skenario 4: klaim ==');
  async function toDelivered(opts) {
    const id = await fullToTayang(adminToken, consignorToken, opts);
    const c = await checkout(buyerToken, id);
    await uploadProof(buyerToken, c.data.orderId);
    await api(`/api/admin/orders/${c.data.orderId}/verify`, { token: adminToken, method: 'POST', json: {} });
    await api(`/api/admin/orders/${c.data.orderId}/ship`, { token: adminToken, method: 'POST', json: { resi: 'JNE-CLAIM-1', courier: 'JNE' } });
    await api(`/api/admin/orders/${c.data.orderId}/received`, { token: adminToken, method: 'POST', json: {} });
    return { id, orderId: c.data.orderId };
  }
  const G = await toDelivered({ merek: 'TestClaim', model: 'GPU Cacat Tersembunyi', harga: 500000, min: 400000, kategori: 'GPU' });
  const clForm = new FormData();
  clForm.set('orderItemId', (await orderItemOf(G.id)).id);
  clForm.set('reason', 'Barang mati setelah dipasang sesuai panduan');
  clForm.set('videoUrl', 'https://www.youtube.com/watch?v=klaim-test');
  clForm.append('photos', fakeFile('bukti-klaim.png'));
  const claim1 = await api('/api/claims', { token: buyerToken, method: 'POST', form: clForm });
  assert(claim1.ok, 'S4 pembeli mengajukan klaim dalam masa garansi', JSON.stringify(claim1.data).slice(0, 140));
  st = await item(G.id);
  assert(st.status === 'klaim_diproses', 'S4 status Klaim diproses', st.status);
  const { data: claimRow1 } = await sb.from('claims').select('*').eq('order_item_id', (await orderItemOf(G.id)).id).single();
  const res1 = await api(`/api/admin/claims/${claimRow1.id}/resolve`, { token: adminToken, method: 'POST', json: { result: 'cacat_tersembunyi', note: 'Cacat konsinyasi' } });
  assert(res1.ok, 'S4 klaim diputus cacat tersembunyi', JSON.stringify(res1.data).slice(0, 100));
  st = await item(G.id);
  assert(st.status === 'klaim_cacat_tersembunyi', 'S4 status Klaim: cacat tersembunyi', st.status);
  await adminTransition(adminToken, G.id, 'menunggu_ongkir_kembali', { returnReason: 'cacat_tersembunyi' });
  st = await item(G.id);
  assert(st.status === 'menunggu_ongkir_kembali', 'S4 barang cacat kembali ke consignor', st.status);

  const H = await toDelivered({ merek: 'TestHingo', model: 'RAM Salah Laporan Uji', harga: 350000, min: 280000 });
  const cl2 = new FormData();
  cl2.set('orderItemId', (await orderItemOf(H.id)).id);
  cl2.set('reason', 'Tidak sesuai laporan uji (kecepatan jauh di bawah)');
  cl2.set('videoUrl', 'https://www.youtube.com/watch?v=klaim-test-2');
  cl2.append('photos', fakeFile('bukti-klaim2.png'));
  const claim2 = await api('/api/claims', { token: buyerToken, method: 'POST', form: cl2 });
  assert(claim2.ok, 'S4 klaim kedua diajukan', JSON.stringify(claim2.data).slice(0, 140));
  const { data: claimRow2 } = await sb.from('claims').select('*').eq('order_item_id', (await orderItemOf(H.id)).id).single();
  const res2 = await api(`/api/admin/claims/${claimRow2.id}/resolve`, { token: adminToken, method: 'POST', json: { result: 'kesalahan_hingo', note: 'Refund disetujui' } });
  assert(res2.ok, 'S4 klaim diputus kesalahan Hingo', JSON.stringify(res2.data).slice(0, 100));
  st = await item(H.id);
  assert(st.status === 'klaim_kesalahan_hingo', 'S4 status Klaim: kesalahan Hingo', st.status);
  await adminTransition(adminToken, H.id, 'tayang');
  st = await item(H.id);
  assert(st.status === 'tayang', 'S4 setelah refund barang tayang lagi', st.status);

  // ===== Skenario 5: penurunan harga =====
  console.log('\n== Skenario 5: penurunan harga ==');
  await api('/api/admin/settings', { token: adminToken, method: 'POST', json: { proposal_response_days: 30 } });
  const itemI = await fullToTayang(adminToken, consignorToken, { merek: 'TestPropose', model: 'GPU Harga Tinggi', harga: 500000, min: 400000, kategori: 'GPU' });
  await sleep(67000); // hari ke-21
  await cron();
  const { data: propI } = await sb.from('price_proposals').select('*').eq('item_id', itemI).eq('stage', 1).maybeSingle();
  assert(propI && Number(propI.proposed_price) === 475000, 'S5 usulan 5% dibuat pada hari ke-21 (barang ≥ Rp200.000)', propI ? `usulan ${propI.proposed_price}` : 'tidak ada');
  if (propI) {
    const ans = await api('/api/consignor/proposal', { token: consignorToken, method: 'POST', json: { proposalId: propI.id, action: 'setuju' } });
    assert(ans.ok, 'S5 consignor menyetujui usulan', JSON.stringify(ans.data).slice(0, 100));
    st = await item(itemI);
    assert(Number(st.list_price) === 475000, 'S5 harga berubah setelah disetujui', String(st.list_price));
  }

  const itemJ = await fullToTayang(adminToken, consignorToken, { merek: 'TestProposeLow', model: 'RAM Harga Rendah', harga: 150000, min: 120000 });
  await sleep(95000); // sampai hari ke-30
  await cron();
  const { data: propJ } = await sb.from('price_proposals').select('*').eq('item_id', itemJ).eq('stage', 1).maybeSingle();
  assert(propJ && Number(propJ.proposed_price) === 135000, 'S5 usulan 10% dibuat pada hari ke-30 (barang < Rp200.000)', propJ ? `usulan ${propJ.proposed_price}` : 'tidak ada');
  if (propJ) {
    const ans = await api('/api/consignor/proposal', { token: consignorToken, method: 'POST', json: { proposalId: propJ.id, action: 'tolak' } });
    assert(ans.ok, 'S5 consignor menolak usulan', JSON.stringify(ans.data).slice(0, 100));
    st = await item(itemJ);
    assert(Number(st.list_price) === 150000, 'S5 harga tetap setelah ditolak', String(st.list_price));
  }

  // ===== Skenario 6: akhir masa penitipan =====
  console.log('\n== Skenario 6: akhir masa ==');
  // speedup tetap 28800
  const K = await fullToTayang(adminToken, consignorToken, { merek: 'TestEndK', model: 'SSD Perpanjang', harga: 250000, min: 200000, kategori: 'SSD' });
  const L = await fullToTayang(adminToken, consignorToken, { merek: 'TestEndL', model: 'RAM Ambil Kembali', harga: 220000, min: 180000 });
  const M = await fullToTayang(adminToken, consignorToken, { merek: 'TestEndM', model: 'GPU Tanpa Respons', harga: 600000, min: 500000, kategori: 'GPU' });
  await sleep(183000);
  await cron();
  st = await item(K);
  assert(st.status === 'masa_habis', 'S6 hari ke-60 -> Masa penitipan habis (K)', st.status);

  const extend = await api('/api/consignor/decision', { token: consignorToken, method: 'POST', json: { itemId: K, action: 'perpanjang', newPrice: 240000 } });
  assert(extend.ok, 'S6 consignor memilih perpanjang dengan harga baru', JSON.stringify(extend.data).slice(0, 100));
  st = await item(K);
  assert(st.status === 'tayang' && st.extended === true && Number(st.list_price) === 240000, 'S6 perpanjangan 1x 30 hari tercatat', `${st.status}/${st.extended}/${st.list_price}`);

  const takeBack = await api('/api/consignor/decision', { token: consignorToken, method: 'POST', json: { itemId: L, action: 'ambil_kembali' } });
  assert(takeBack.ok, 'S6 consignor memilih ambil kembali', JSON.stringify(takeBack.data).slice(0, 100));
  st = await item(L);
  assert(st.status === 'menunggu_ongkir_kembali', 'S6 ambil kembali -> Menunggu ongkir kembali', st.status);

  await sleep(12000);
  await cron();
  st = await item(M);
  assert(st.status === 'menunggu_ongkir_kembali', 'S6 tanpa respons 3x24 jam -> Menunggu ongkir kembali', st.status);

  // ===== Skenario 7: akses =====
  console.log('\n== Skenario 7: akses ==');
  const { createClient } = await import('@supabase/supabase-js');
  const c2Email = `consignor2-test-${Date.now()}@hingo.id`;
  await api('/api/auth/register', { method: 'POST', json: { nama: 'Consignor Dua', email: c2Email, password: 'Cons2Test2026!', whatsapp: '081277778888' } });
  const consignor2Token = await signIn(c2Email, 'Cons2Test2026!');
  const itemX = await submitItem(consignor2Token, { merek: 'TestOther', model: 'RAM Milik Consignor Lain', harga: 180000, min: 150000 });

  const consignorSb = createClient('https://obdczozspvkdebhtyhoh.supabase.co', 'sb_publishable_qYJsxxD04jDxX2WXPPysTg_vf8IY1AN');
  await consignorSb.auth.signInWithPassword({ email: CONSIGNOR_EMAIL, password: DEMO_PASS });
  const { data: otherItems } = await consignorSb.from('items').select('id').eq('id', itemX);
  assert((otherItems ?? []).length === 0, 'S7 consignor tidak bisa melihat barang consignor lain', `rows=${(otherItems ?? []).length}`);

  const { data: ktpRows } = await consignorSb.from('item_documents').select('id').eq('item_id', itemX);
  assert((ktpRows ?? []).length === 0, 'S7 consignor lain tidak bisa membuka dokumen KTP', `rows=${(ktpRows ?? []).length}`);

  const buyerSb = createClient('https://obdczozspvkdebhtyhoh.supabase.co', 'sb_publishable_qYJsxxD04jDxX2WXPPysTg_vf8IY1AN');
  await buyerSb.auth.signInWithPassword({ email: BUYER_EMAIL, password: DEMO_PASS });
  const { data: buyerKtp } = await buyerSb.from('item_documents').select('id').limit(5);
  assert((buyerKtp ?? []).length === 0, 'S7 pembeli tidak bisa membuka KTP', `rows=${(buyerKtp ?? []).length}`);

  const { data: buyerProfiles } = await buyerSb.from('profiles').select('id').neq('email', BUYER_EMAIL);
  assert((buyerProfiles ?? []).length === 0, 'S7 identitas consignor tidak tampil ke pembeli', `rows=${(buyerProfiles ?? []).length}`);

  // ===== Skenario 8: pengembalian =====
  console.log('\n== Skenario 8: pengembalian ==');
  const N = await fullToTayang(adminToken, consignorToken, { merek: 'TestWithdraw', model: 'RAM Ditarik', harga: 320000, min: 250000 });
  const wd = await api('/api/consignor/withdraw', { token: consignorToken, method: 'POST', json: { itemId: N } });
  assert(wd.ok, 'S8 consignor menarik barang sebelum masa habis', JSON.stringify(wd.data).slice(0, 100));
  const { data: retN } = await sb.from('item_returns').select('*').eq('item_id', N).order('created_at', { ascending: false }).limit(1).single();
  assert(Number(retN.withdrawal_fee) === 25000, 'S8 biaya penarikan Rp25.000 dicatat', String(retN.withdrawal_fee));
  const rFormN = new FormData();
  rFormN.set('itemId', N);
  rFormN.set('file', fakeFile('ongkir-tarik.png'));
  const payN = await api('/api/consignor/return-payment', { token: consignorToken, method: 'POST', form: rFormN });
  assert(payN.ok, 'S8 consignor membayar ongkir kembali lebih dulu', JSON.stringify(payN.data).slice(0, 100));
  await api(`/api/admin/returns/${retN.id}`, { token: adminToken, method: 'POST', json: { action: 'lunas' } });
  const backN = await adminTransition(adminToken, N, 'dikembalikan', { returnResi: 'RESI-TARIK-N' });
  assert(backN.ok, 'S8 barang dikirim balik setelah biaya lunas', JSON.stringify(backN.data).slice(0, 100));

  const O = await submitItem(consignorToken, { merek: 'TestLate', model: 'SSD Ongkir Telat', harga: 260000, min: 220000, kategori: 'SSD' });
  await adminApprove(adminToken, O);
  await consignorResi(consignorToken, O, 'RESI-O-1');
  await adminTransition(adminToken, O, 'diterima_diuji');
  await adminTransition(adminToken, O, 'ditolak_pengecekan', { rejectionReason: 'Kondisi tidak sesuai pengajuan' });
  await adminTransition(adminToken, O, 'menunggu_ongkir_kembali', { returnReason: 'ditolak' });
  await sleep(5000);
  await cron();
  st = await item(O);
  assert(st.status === 'menunggu_ongkir_kembali', 'S8 ongkir tidak dibayar 1x24 jam -> barang tetap disimpan (Tidak tersedia di katalog)', st.status);
  const { data: overdueLogs } = await sb.from('notification_log').select('id,event').eq('event', `return_overdue:${O}`);
  assert((overdueLogs ?? []).length >= 1, 'S8 pengingat pembayaran ongkir tercatat di log notifikasi', `rows=${(overdueLogs ?? []).length}`);

  // ===== Ringkasan & pemulihan pengaturan =====
  await api('/api/admin/settings', { token: adminToken, method: 'POST', json: { proposal_response_days: 3 } });
  await setSpeedup(1, adminToken);
  console.log('\n== Ringkasan ==');
  const okCount = results.filter((r) => r.ok).length;
  console.log(`${okCount}/${results.length} pemeriksaan PASS`);
  const failed = results.filter((r) => !r.ok);
  if (failed.length) {
    console.log('Gagal:');
    for (const f of failed) console.log(` - ${f.name} (${f.detail})`);
    process.exitCode = 1;
  }
}

main().catch(async (e) => {
  console.error('ERROR:', e.message);
  fail('Uji berhenti karena error', e.message);
  try { await setSpeedup(1, await signIn(ADMIN_EMAIL, ADMIN_PASS)); } catch {}
  process.exitCode = 1;
});




