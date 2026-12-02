'use client';

import { useState } from 'react';
import { calcFee, calcConsignorAmount } from '@/lib/fee';
import { rupiah } from '@/lib/format';

/** Uji cepat perhitungan fee sesuai contoh PRD §6.1. */
export function CalcTester({ feeFlat, feePercent, feeThreshold }: { feeFlat: number; feePercent: number; feeThreshold: number }) {
  const [price, setPrice] = useState('150000');
  const cfg = { fee_flat: feeFlat, fee_percent: feePercent, fee_threshold: feeThreshold };
  const n = Number(price) || 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2 items-center">
        <input className="field max-w-[240px]" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} />
        <span className="text-sm text-gray-700">fee = {rupiah(calcFee(n, cfg))} · diterima consignor = {rupiah(calcConsignorAmount(n, cfg))}</span>
      </div>
      <p className="text-xs text-gray-500">
        Contoh: 150.000 → 10.000; 200.000 → 10.000; 500.000 → 25.000; 1.500.000 → 75.000.
      </p>
    </div>
  );
}
