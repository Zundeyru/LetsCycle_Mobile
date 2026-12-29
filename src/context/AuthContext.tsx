import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { PropsWithChildren } from 'react';

import { AuthService, SUSPENDED_MESSAGE } from '@/lib/supabase/authService';
import { setUnauthorizedHandler, supabase } from '@/lib/supabase/client';
import { SESSION_EXPIRED_MESSAGE } from '@/lib/supabase/errors';
import { errorMessage, isAuthError } from '@/shared/errors';
import { useAppStore } from '@/store/appStore';
import { unregisterThisDevice } from '@/lib/notifications/pushRegistration';
import type { AppUser, RegisterResult } from '@/shared/types/auth';

interface AuthContextValue {
  user: AppUser | null;
  /** Hanya untuk tampilan (menu admin). Keamanan tetap ditegakkan RLS di database. */
  isAdmin: boolean;
  isReady: boolean;
  initializationError: string | null;
  /** Alasan pengguna dikeluarkan otomatis (sesi berakhir / akun ditangguhkan), untuk layar login. */
  sessionMessage: string | null;
  clearSessionMessage(): void;
  /** Pesan untuk kotak info di halaman masuk (mis. tautan konfirmasi kedaluwarsa). */
  showSessionMessage(message: string): void;
  login(email: string, password: string): Promise<void>;
  register(name: string, email: string, password: string, confirmation: string): Promise<RegisterResult>;
  /** Konfirmasi akun dengan kode dari email -> sesi aktif -> layar Selamat datang. */
  verifySignupCode(email: string, code: string): Promise<void>;
  resendSignupCode(email: string): Promise<void>;
  /** Tautan konfirmasi (deep link) dibuka -> sesi aktif -> layar Selamat datang. */
  completeEmailLink(url: string): Promise<void>;
  logout(): Promise<void>;
  /** Mengganti data user setelah profil berubah (mis. foto profil), tanpa memuat ulang. */
  updateUser(user: AppUser): void;
  /** Memuat ulang profil dari database. */
  refreshUser(): Promise<void>;
  retryInitialization(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/** Sesi tersimpan -> profil. Akun yang ditangguhkan admin langsung dikeluarkan. */
async function loadSession(): Promise<{ user: AppUser | null; message: string | null }> {
  const authUser = await AuthService.currentAuthUser();
  if (!authUser) return { user: null, message: null };

  let user: AppUser;
  try {
    user = await AuthService.loadUser(authUser);
  } catch (error) {
    // Sesi tersimpan sudah tidak berlaku (401): keluar dengan tenang, bukan layar galat.
    if (isAuthError(error) && error.code === 'UNAUTHORIZED') {
      await AuthService.logout();
      return { user: null, message: SESSION_EXPIRED_MESSAGE };
    }
    throw error;
  }
  if (user.status === 'suspended') {
    await AuthService.logout();
    return { user: null, message: SUSPENDED_MESSAGE };
  }
  return { user, message: null };
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [initializationError, setInitializationError] = useState<string | null>(null);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);
  /** true saat pengguna sendiri yang menekan Keluar (bukan sesi yang berakhir). */
  const manualLogout = useRef(false);

  const retryInitialization = useCallback(async () => {
    setIsReady(false);
    setInitializationError(null);
    try {
      const session = await loadSession();
      setUser(session.user);
      setSessionMessage(session.message);
    } catch (error) {
      setInitializationError(errorMessage(error, 'Gagal memuat data akun.'));
    } finally {
      setIsReady(true);
    }
  }, []);

  // Pemulihan sesi saat aplikasi dibuka (Week 12: state dipulihkan dari penyimpanan aman).
  useEffect(() => {
    let isMounted = true;
    void loadSession()
      .then((session) => {
        if (!isMounted) return;
        setUser(session.user);
        setSessionMessage(session.message);
      })
      .catch((error: unknown) => {
        if (isMounted) setInitializationError(errorMessage(error, 'Gagal memuat data akun.'));
      })
      .finally(() => {
        if (isMounted) setIsReady(true);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Sesi berakhir di luar kendali pengguna (refresh token dicabut/kedaluwarsa) -> keluar + pesan.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT') return;
      setUser(null);
      useAppStore.getState().resetSession(); // Badge keranjang/notifikasi milik akun sebelumnya.
      if (!manualLogout.current) setSessionMessage((current) => current ?? SESSION_EXPIRED_MESSAGE);
      manualLogout.current = false;
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Response interceptor (lib/supabase/client.ts) memanggil ini saat database menjawab 401.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setSessionMessage(SESSION_EXPIRED_MESSAGE);
      void AuthService.logout();
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    // Akun ditangguhkan dikeluarkan lagi di dalam login(); itu bukan "sesi berakhir".
    manualLogout.current = true;
    try {
      const signedIn = await AuthService.login(email, password);
      setSessionMessage(null);
      setUser(signedIn);
    } finally {
      manualLogout.current = false;
    }
  }, []);

  const register = useCallback(async (name: string, email: string, password: string, confirmation: string) => {
    const result = await AuthService.register(name, email, password, confirmation);
    if (!result.needsEmailConfirmation) {
      // Tanpa konfirmasi email, Supabase langsung membuat sesi: muat profilnya.
      const authUser = await AuthService.currentAuthUser();
      if (authUser) setUser(await AuthService.loadUser(authUser));
    }
    return result;
  }, []);

  /** Akun baru saja terkonfirmasi: aktifkan sesi dan tandai layar Selamat datang (sekali per akun). */
  const activateConfirmed = useCallback((confirmed: AppUser) => {
    setSessionMessage(null);
    useAppStore.getState().setWelcomePendingFor(confirmed.id);
    setUser(confirmed);
  }, []);

  const verifySignupCode = useCallback(
    async (email: string, code: string) => activateConfirmed(await AuthService.verifySignupCode(email, code)),
    [activateConfirmed],
  );

  const resendSignupCode = useCallback((email: string) => AuthService.resendSignupCode(email), []);

  const completeEmailLink = useCallback(
    async (url: string) => activateConfirmed(await AuthService.sessionFromLink(url)),
    [activateConfirmed],
  );

  const logout = useCallback(async () => {
    manualLogout.current = true;
    try {
      // Hapus token push perangkat ini SELAGI masih login (RPC butuh sesi), baru keluar.
      await unregisterThisDevice();
      await AuthService.logout();
    } finally {
      setUser(null);
      setSessionMessage(null);
      useAppStore.getState().resetSession();
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const authUser = await AuthService.currentAuthUser();
    setUser(authUser ? await AuthService.loadUser(authUser) : null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAdmin: user?.role === 'admin',
      isReady,
      initializationError,
      sessionMessage,
      clearSessionMessage: () => setSessionMessage(null),
      showSessionMessage: (message: string) => setSessionMessage(message),
      login,
      register,
      verifySignupCode,
      resendSignupCode,
      completeEmailLink,
      logout,
      updateUser: setUser,
      refreshUser,
      retryInitialization,
    }),
    [
      completeEmailLink,
      initializationError,
      isReady,
      login,
      logout,
      refreshUser,
      register,
      resendSignupCode,
      retryInitialization,
      sessionMessage,
      user,
      verifySignupCode,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return context;
}
