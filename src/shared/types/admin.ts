export interface TpsInput {
  name: string;
  type: 'tps' | 'bank_sampah';
  address: string;
  city: string;
  phone: string;
  latitude: string;
  longitude: string;
  openHours: string;
  acceptedWaste: string;
  geofenceRadiusM: string;
  isActive: boolean;
}

export interface AdminTpsDto {
  id: number;
  name: string;
  type: 'tps' | 'bank_sampah';
  address: string;
  city: string;
  isActive: boolean;
}

export interface AdminUserDto {
  id: string;
  email: string;
  fullName: string;
  username: string | null;
  role: 'admin' | 'user';
  status: 'active' | 'suspended';
  shopName: string | null;
  shopActive: boolean;
  createdAt: string;
}
