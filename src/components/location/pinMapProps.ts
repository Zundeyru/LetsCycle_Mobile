import type { Ref } from 'react';
import type { ViewStyle } from 'react-native';

import type { PinDto } from '@/shared/types/cities';

export interface PinMapHandle {
  /** Geser peta ke satu titik (mis. setelah "Pakai lokasi saya"). */
  focusOn(pin: PinDto): void;
}

export interface PinMapProps {
  ref?: Ref<PinMapHandle>;
  /** Titik awal: pin tersimpan, atau pusat kota yang dipilih. */
  initial: PinDto;
  /** Dipanggil setiap peta selesai digeser: titik tengah peta = posisi pin. */
  onCenterChange(pin: PinDto): void;
  style?: ViewStyle;
}
