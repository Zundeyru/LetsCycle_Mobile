/**
 * Nama channel Realtime yang unik. supabase.channel(nama) mengembalikan channel lama bila namanya sudah
 * terdaftar (termasuk yang sedang dihapus), jadi setiap langganan memakai nama sendiri.
 */
let counter = 0;
export function uniqueTopic(base: string): string {
  counter += 1;
  return `${base}-${counter}`;
}
