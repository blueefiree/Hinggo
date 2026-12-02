/** Perhitungan fee sesuai PRD §6.1:
 *  - harga jual <= ambang (Rp200.000): fee tetap Rp10.000
 *  - harga jual > ambang: fee 5%
 *  Semua angka berasal dari pengaturan (fitur 23), tidak di-hardcode.
 */
export interface FeeConfig {
  fee_flat: number;
  fee_percent: number;
  fee_threshold: number;
}

export function calcFee(salePrice: number, cfg: FeeConfig): number {
  if (salePrice <= cfg.fee_threshold) return cfg.fee_flat;
  return Math.round((salePrice * cfg.fee_percent) / 100);
}

export function calcConsignorAmount(salePrice: number, cfg: FeeConfig): number {
  return salePrice - calcFee(salePrice, cfg);
}
