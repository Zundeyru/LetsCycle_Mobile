/** Kabupaten/kota se-Jawa (tabel `cities`), dipakai CityPicker & ongkir per zona. */
export interface CityDto {
  code: string;
  name: string;
  province: string;
  latitude: number;
  longitude: number;
}

/** Titik lokasi yang dipilih di peta (pin). */
export interface PinDto {
  latitude: number;
  longitude: number;
}
