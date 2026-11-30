import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, GraduationCap, Lock, Mail } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../lib/errors';
import { Button } from '../components/ui/Button';
import { PageLoader } from '../components/ui/States';

export function Login() {
  const { login, user, token, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (loading && token && !user) return <PageLoader label="Memeriksa sesi…" />;
  if (user) return <Navigate to="/" replace />;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-slate-50 dark:bg-slate-950 lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 p-10 text-white lg:flex lg:flex-col">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-violet-400/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
            <GraduationCap size={24} aria-hidden />
          </span>
          <span className="text-xl font-bold">StudyHub</span>
        </div>
        <div className="relative my-auto max-w-md">
          <h1 className="text-3xl font-bold leading-tight">
            Kuliah lebih teratur,
            <br />
            deadline tidak terlewat.
          </h1>
          <p className="mt-3 text-sm text-indigo-100">
            Satu tempat untuk jadwal kuliah, tugas, pengingat Telegram, dan kalender digital.
          </p>
          <ul className="mt-7 space-y-3 text-sm">
            {[
              'Jadwal mingguan yang mudah dibaca',
              'Pengingat deadline bertingkat via Telegram',
              'Sinkronisasi kalender lewat tautan iCal',
              'Bisa dipasang sebagai aplikasi (PWA)',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckCircle2 size={17} className="shrink-0 text-emerald-300" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-indigo-200">
          StudyHub · Proyek Pemrograman Web 1
        </p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-7 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
              <GraduationCap size={21} aria-hidden />
            </span>
            <span className="text-lg font-bold">StudyHub</span>
          </div>

          <h2 className="text-2xl font-bold">Selamat datang kembali</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Masuk untuk melihat jadwal dan tugasmu.
          </p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="label">
                Email
              </label>
              <div className="relative mt-1.5">
                <Mail
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden
                />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nama@email.com"
                  className="input pl-9"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="label">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden
                />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Masukkan password"
                  className="input pl-9 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
              >
                {error}
              </p>
            )}

            <Button
              type="submit"
              loading={submitting}
              className="w-full"
              icon={<ArrowRight size={16} />}
            >
              {submitting ? 'Memproses…' : 'Masuk'}
            </Button>
          </form>

          {import.meta.env.DEV && (
            <div className="mt-5 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Akun demo: <code>demo@studyhub.test</code> / <code>demo1234</code>
            </div>
          )}

          <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            Belum punya akun?{' '}
            <Link to="/register" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
              Daftar gratis
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
