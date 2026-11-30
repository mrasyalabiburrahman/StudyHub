import axios from 'axios';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi, TOKEN_KEY, type User } from '../services/api';
import { clearAppCache } from '../lib/queryClient';
import { useToast } from '../components/ui/Toast';

const USER_KEY = 'studyhub_user';

/** Profil ringkas untuk membuka app saat offline. Tidak berisi token/password. */
function readCachedUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as User;
    return typeof parsed?.id === 'number' ? parsed : null;
  } catch {
    return null;
  }
}

function persistUser(user: User | null) {
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_KEY);
}

interface AuthCtx {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<User>;
  updateUser: (patch: Partial<User>) => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(() => {
    // Hanya percayai profil cache jika token masih ada.
    return localStorage.getItem(TOKEN_KEY) ? readCachedUser() : null;
  });
  // Profil cache membuat app bisa langsung terbuka offline; validasi tetap
  // dijalankan di latar belakang saat ada koneksi.
  const [loading, setLoading] = useState(() => {
    const hasToken = !!localStorage.getItem(TOKEN_KEY);
    return hasToken && !readCachedUser();
  });
  const navigate = useNavigate();
  const toast = useToast();

  // Sinkronisasi sesi dengan localStorage/server memang butuh setState di effect.
  // oxlint-disable react/set-state-in-effect
  useEffect(() => {
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    authApi
      .me()
      .then((data) => {
        if (cancelled) return;
        setUser(data);
        persistUser(data);
      })
      .catch((error: unknown) => {
        if (cancelled) return;

        const status = axios.isAxiosError(error) ? error.response?.status : undefined;

        // Hanya 401/403 yang berarti sesi benar-benar tidak valid. Gangguan
        // jaringan atau error server tidak boleh menghapus sesi pengguna.
        if (status !== 401 && status !== 403) {
          console.warn('[auth] verifikasi sesi gagal, memakai profil cache:', error);
          return;
        }

        localStorage.removeItem(TOKEN_KEY);
        persistUser(null);
        setToken(null);
        setUser(null);
        clearAppCache();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // Cukup revalidasi saat token berubah; perubahan profil tidak perlu memicu
    // request /auth/me berulang.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  // oxlint-enable react/set-state-in-effect

  useEffect(() => {
    const onUnauthorized = () => {
      const hadToken = !!localStorage.getItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY);
      persistUser(null);
      setToken(null);
      setUser(null);
      clearAppCache();
      if (hadToken) {
        toast.info('Sesi kamu berakhir. Silakan masuk kembali.');
      }
      if (window.location.pathname !== '/login') {
        navigate('/login', { replace: true });
      }
    };
    window.addEventListener('studyhub:unauthorized', onUnauthorized);
    return () => window.removeEventListener('studyhub:unauthorized', onUnauthorized);
  }, [navigate, toast]);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await authApi.login(email, password);
      // Cache query bisa berasal dari sesi akun lain di browser yang sama.
      clearAppCache();
      localStorage.setItem(TOKEN_KEY, data.token);
      persistUser(data.user);
      setUser(data.user);
      setToken(data.token);
      setLoading(false);
      navigate('/', { replace: true });
    },
    [navigate],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const data = await authApi.register(name, email, password);
      clearAppCache();
      localStorage.setItem(TOKEN_KEY, data.token);
      persistUser(data.user);
      setUser(data.user);
      setToken(data.token);
      setLoading(false);
      navigate('/', { replace: true });
    },
    [navigate],
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    persistUser(null);
    setToken(null);
    setUser(null);
    clearAppCache();
    navigate('/login', { replace: true });
  }, [navigate]);

  const refreshUser = useCallback(async () => {
    const data = await authApi.me();
    persistUser(data);
    setUser(data);
    return data;
  }, []);

  const updateUser = useCallback((patch: Partial<User>) => {
    setUser((current) => {
      if (!current) return current;
      const next = { ...current, ...patch };
      persistUser(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout, refreshUser, updateUser }),
    [user, token, loading, login, register, logout, refreshUser, updateUser],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth harus di dalam AuthProvider');
  return ctx;
}
