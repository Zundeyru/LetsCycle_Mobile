/**
 * Jam buka TPS di database berupa teks bebas yang diisi admin, mis.
 * "Setiap hari 07.00–17.00", "Senin–Jumat 08.00–15.00", "Sabtu 08.00–12.00".
 * Bila format tidak dikenali, kembalikan null agar UI menampilkan teks aslinya (tidak menebak).
 */
const DAYS = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];

export type OpenState = { open: true; label: string } | { open: false; label: 'Tutup' };

function dayIndex(name: string): number {
  return DAYS.indexOf(name.toLowerCase().replace(/[^a-z]/g, ''));
}

function openOnDay(daysText: string, day: number): boolean | null {
  const text = daysText.trim().toLowerCase();
  if (!text || /setiap hari|tiap hari|senin\s*[–-]\s*minggu/.test(text)) return true;
  const range = text.match(/^([a-z']+)\s*[–-]\s*([a-z']+)$/);
  if (range) {
    const from = dayIndex(range[1]);
    const to = dayIndex(range[2]);
    if (from < 0 || to < 0) return null;
    return from <= to ? day >= from && day <= to : day >= from || day <= to;
  }
  const single = dayIndex(text);
  return single < 0 ? null : single === day;
}

export function openState(openHours: string, now = new Date()): OpenState | null {
  const match = openHours.match(/^(.*?)\s*(\d{1,2})[.:](\d{2})\s*[–-]\s*(\d{1,2})[.:](\d{2})\s*$/);
  if (!match) return null;
  const [, daysText, openH, openM, closeH, closeM] = match;
  const openToday = openOnDay(daysText, now.getDay());
  if (openToday === null) return null;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const start = Number(openH) * 60 + Number(openM);
  const end = Number(closeH) * 60 + Number(closeM);
  if (openToday && minutes >= start && minutes < end) {
    return { open: true, label: `Buka s.d. ${closeH.padStart(2, '0')}.${closeM}` };
  }
  return { open: false, label: 'Tutup' };
}
