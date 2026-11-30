import { Compass, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center dark:bg-slate-950">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
        <Compass size={30} aria-hidden />
      </span>
      <div>
        <p className="text-4xl font-bold">404</p>
        <h1 className="mt-1 text-lg font-semibold">Halaman tidak ditemukan</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Alamat yang kamu buka tidak tersedia atau sudah dipindahkan.
        </p>
      </div>
      <Link
        to="/"
        className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white transition hover:bg-indigo-500"
      >
        <Home size={16} /> Kembali ke Dashboard
      </Link>
    </div>
  );
}
