/** Rupiah tanpa desimal, mis. 10000 -> "Rp 10.000". */
export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
}

/** Berat dengan koma desimal Indonesia, mis. 2.5 -> "2,5 kg". */
export function formatKg(value: number): string {
  return `${value.toLocaleString('id-ID', { maximumFractionDigits: 2 })} kg`;
}
