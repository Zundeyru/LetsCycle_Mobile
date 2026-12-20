import { Avatar } from '@/components/common/Avatar';
import { useAuth } from '@/context/AuthContext';

interface UserAvatarProps {
  size: number;
}

/** Foto profil user yang sedang login. Foto yang sama (profiles.avatar_path) juga dilihat pengguna lain lewat `Avatar`. */
export function UserAvatar({ size }: UserAvatarProps) {
  const { user } = useAuth();
  return <Avatar name={user?.name ?? '?'} url={user?.avatarUrl ?? null} size={size} />;
}
