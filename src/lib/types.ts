export type ItemStatus =
  | 'diajukan'
  | 'ditolak_screening'
  | 'menunggu_kiriman'
  | 'dalam_perjalanan'
  | 'diterima_diuji'
  | 'ditolak_pengecekan'
  | 'menunggu_ongkir_kembali'
  | 'dikembalikan'
  | 'tayang'
  | 'ditahan'
  | 'dibayar_dikemas'
  | 'dikirim_pembeli'
  | 'diterima_pembeli'
  | 'klaim_diproses'
  | 'klaim_cacat_tersembunyi'
  | 'klaim_kesalahan_hingo'
  | 'siap_dibayar'
  | 'consignor_dibayar'
  | 'masa_habis'
  | 'klaim_kesalahan_pengiriman';

export type Kategori = 'RAM' | 'SSD' | 'GPU';

export interface Profile {
  id: string;
  nama: string;
  email: string;
  whatsapp: string;
  is_admin: boolean;
  aktif: boolean;
  bank_name: string | null;
  bank_account: string | null;
  bank_holder: string | null;
  address_label: string | null;
  address_recipient: string | null;
  address_phone: string | null;
  address_full: string | null;
  created_at: string;
}

export interface Item {
  id: string;
  consignor_id: string;
  kategori: Kategori;
  merek: string;
  model: string;
  kondisi: string;
  lama_pemakaian: string;
  kelengkapan: string;
  photos: string[];
  desired_price: number;
  min_price: number;
  list_price: number | null;
  status: ItemStatus;
  first_listed_at: string | null;
  consignment_ends_at: string | null;
  extended: boolean;
  view_count: number;
  rejection_reason: string | null;
  rejection_note: string | null;
  notes: string | null;
  resi?: string | null;
  hidden?: boolean;
  created_at: string;
  updated_at: string;
}

export interface TestReport {
  id: string;
  item_id: string;
  tested_at: string;
  checklist: { label: string; ok: boolean; value?: string }[];
  photos: string[];
  youtube_url: string | null;
  kelengkapan: string | null;
  passed: boolean;
  notes: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  buyer_id: string;
  address_recipient: string;
  address_phone: string;
  address_full: string;
  shipping_fee: number;
  insurance_fee: number;
  total: number;
  status: 'menunggu_pembayaran' | 'menunggu_verifikasi' | 'dibayar' | 'dikirim' | 'selesai' | 'dibatalkan';
  hold_until: string;
  payment_proof_path: string | null;
  payment_uploaded_at: string | null;
  payment_verified_at: string | null;
  resi: string | null;
  courier: string | null;
  note: string | null;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  item_id: string;
  sale_price: number;
  fee: number;
  consignor_amount: number;
  received_at: string | null;
  warranty_ends_at: string | null;
  created_at: string;
}

export interface Claim {
  id: string;
  order_item_id: string;
  buyer_id: string;
  reason: string;
  photo_paths: string[];
  video_url: string;
  result: 'cacat_tersembunyi' | 'kesalahan_hingo' | 'kesalahan_pengiriman' | 'tidak_valid' | null;
  admin_note: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface PriceProposal {
  id: string;
  item_id: string;
  base_price: number;
  proposed_price: number;
  stage: number;
  proposed_at: string;
  response_deadline: string;
  answer: 'menunggu' | 'setuju' | 'tolak' | 'tanpa_jawaban';
  answered_at: string | null;
  reminded_at: string | null;
  created_at: string;
}

export interface ItemReturn {
  id: string;
  item_id: string;
  reason: 'ditolak' | 'ditarik' | 'tidak_diperpanjang' | 'cacat_tersembunyi';
  shipping_fee: number;
  withdrawal_fee: number;
  proof_path: string | null;
  proof_status: 'belum_bayar' | 'menunggu_verifikasi' | 'lunas';
  paid_at: string | null;
  return_resi: string | null;
  created_at: string;
}

export interface StatusHistoryRow {
  id: string;
  item_id: string;
  old_status: ItemStatus | null;
  new_status: ItemStatus;
  actor_id: string | null;
  actor: 'consignor' | 'pembeli' | 'admin' | 'sistem';
  note: string | null;
  created_at: string;
}

export interface PriceHistoryRow {
  id: string;
  item_id: string;
  old_price: number | null;
  new_price: number;
  reason: string;
  actor_id: string | null;
  created_at: string;
}

export interface NotificationRow {
  id: string;
  recipient_id: string;
  event: string;
  title: string;
  body: string;
  channel: 'email' | 'dasbor';
  email_status: 'terkirim' | 'gagal' | 'dilewati' | null;
  error: string | null;
  read_at: string | null;
  created_at: string;
}

export interface ChatThread {
  id: string;
  user_id: string;
  item_id: string | null;
  order_id: string | null;
  kind: 'admin' | 'cs';
  created_at: string;
}

export interface ChatMessage {
  id: string;
  thread_id: string;
  sender_id: string;
  is_admin: boolean;
  body: string;
  created_at: string;
}

export interface SettingsMap {
  fee_flat: number;
  fee_percent: number;
  fee_threshold: number;
  shipping_fee_dummy: number;
  insurance_threshold: number;
  insurance_fee_dummy: number;
  withdrawal_fee: number;
  hold_hours: number;
  hold_reminder_hours: number;
  proposal_schedule_high: number[];
  proposal_percent_high: number;
  proposal_day_low: number;
  proposal_percent_low: number;
  proposal_response_days: number;
  consignment_days: number;
  extension_days: number;
  final_decision_hours: number;
  resi_deadline_hours: number;
  return_payment_hours: number;
  warranty_days: number;
  consignment_reminder_days: number;
  demo_speedup: number;
  ktp_retention_days: number;
  rejection_reasons: string[];
  bank_info: { bank: string; number: string; holder: string };
  shipping_origin: string;
}
