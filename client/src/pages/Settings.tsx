import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale/id';
import {
  AlertTriangle,
  BellRing,
  Bot,
  CalendarPlus,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Link2,
  Moon,
  RefreshCw,
  Send,
  ShieldCheck,
  Sun,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../components/ui/Button';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { Modal } from '../components/ui/Modal';
import { ErrorState, Skeleton } from '../components/ui/States';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { REMINDER_STAGE_LABELS, TIMEZONES } from '../lib/constants';
import { formatDateTime } from '../lib/date';
import { getErrorMessage } from '../lib/errors';
import { authApi, calendarApi, telegramApi } from '../services/api';

function Section({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-indigo-50 p-2 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold sm:text-base">{title}</h2>
          {description && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{description}</p>
          )}
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function Settings() {
  const { user, updateUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();

  const [name, setName] = useState(user?.name ?? '');
  const [reminderEnabled, setReminderEnabled] = useState(user?.reminder_enabled ?? true);
  const [timezone, setTimezone] = useState(user?.timezone ?? 'Asia/Jakarta');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [botToken, setBotToken] = useState('');
  const [botUsername, setBotUsername] = useState('');

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const [now, setNow] = useState(() => Date.now());

  const telegramQuery = useQuery({
    queryKey: ['telegram-status'],
    queryFn: telegramApi.status,
    enabled: !!user,
  });
  const calendarQuery = useQuery({
    queryKey: ['calendar-status'],
    queryFn: calendarApi.status,
    enabled: !!user,
  });

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const profileMutation = useMutation({
    mutationFn: () => authApi.updateProfile(name.trim()),
    onSuccess: (updated) => {
      updateUser(updated);
      toast.success('Profil diperbarui.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const settingsMutation = useMutation({
    mutationFn: () => authApi.updateSettings({ reminder_enabled: reminderEnabled, timezone }),
    onSuccess: (updated) => {
      updateUser(updated);
      toast.success('Preferensi pengingat disimpan.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const passwordMutation = useMutation({
    mutationFn: () => authApi.changePassword(currentPassword, newPassword),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordError('');
      toast.success('Password berhasil diganti.');
    },
    onError: (error) => setPasswordError(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => authApi.deleteAccount(deletePassword),
    onSuccess: () => {
      toast.success('Akun dihapus. Sampai jumpa!');
      logout();
    },
    onError: (error) => setDeleteError(getErrorMessage(error)),
  });

  const linkMutation = useMutation({
    mutationFn: telegramApi.linkToken,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['telegram-status'] });
      toast.success('Link Telegram dibuat. Berlaku 15 menit.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const unlinkMutation = useMutation({
    mutationFn: telegramApi.unlink,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['telegram-status'] });
      toast.success('Telegram dilepas dari akun ini.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const saveBotMutation = useMutation({
    mutationFn: () => telegramApi.saveBot(botToken.trim(), botUsername.trim() || undefined),
    onSuccess: (data) => {
      setBotToken('');
      setBotUsername('');
      qc.invalidateQueries({ queryKey: ['telegram-status'] });
      toast.success(`Bot @${data.bot_username} aktif. Buat link Telegram baru untuk menghubungkan ulang.`);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const removeBotMutation = useMutation({
    mutationFn: telegramApi.removeBot,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['telegram-status'] });
      toast.success(`Bot sendiri dihapus. Kembali ke @${data.bot_username}.`);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const testBotMutation = useMutation({
    mutationFn: telegramApi.testBot,
    onSuccess: (data) => toast.success(`Pesan tes terkirim via @${data.via}.`),
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const calendarCreateMutation = useMutation({
    mutationFn: calendarApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['calendar-status'] });
      toast.success('Tautan kalender dibuat.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const calendarRevokeMutation = useMutation({
    mutationFn: calendarApi.revoke,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['calendar-status'] });
      toast.success('Tautan kalender dicabut.');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  if (!user) return null;

  const status = telegramQuery.data;
  const pending =
    status?.pending_token ??
    (linkMutation.data
      ? {
          link_token: linkMutation.data.link_token,
          url: linkMutation.data.url,
          expires_at: linkMutation.data.expires_at,
        }
      : null);
  const pendingRemaining = pending?.expires_at
    ? Math.max(0, new Date(pending.expires_at).getTime() - now)
    : null;

  const calendar = calendarQuery.data;
  const timezonePreview = (() => {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'full',
        timeStyle: 'short',
        timeZone: timezone,
      }).format(new Date());
    } catch {
      return 'Timezone tidak valid';
    }
  })();

  const profileChanged = name.trim() !== user.name;
  const settingsChanged =
    reminderEnabled !== user.reminder_enabled || timezone !== user.timezone;

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} disalin.`);
    } catch {
      toast.error('Gagal menyalin otomatis. Pilih teks lalu salin manual.');
    }
  };

  const onProfileSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      toast.error('Nama tidak boleh kosong.');
      return;
    }
    profileMutation.mutate();
  };

  const onPasswordSubmit = (event: FormEvent) => {
    event.preventDefault();
    setPasswordError('');
    if (newPassword.length < 8) {
      setPasswordError('Password baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi password tidak sama.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('Password baru harus berbeda dari password lama.');
      return;
    }
    passwordMutation.mutate();
  };

  const handleUnlink = async () => {
    const ok = await confirm({
      title: 'Lepas Telegram?',
      message: 'Pengingat deadline tidak akan terkirim sampai kamu menghubungkan ulang.',
      confirmLabel: 'Lepas',
      danger: true,
    });
    if (ok) unlinkMutation.mutate();
  };

  const handleRemoveBot = async () => {
    const ok = await confirm({
      title: 'Hapus bot sendiri?',
      message:
        'Akun akan kembali memakai bot global dan link Telegram lama tidak berlaku. Kamu perlu menghubungkan ulang.',
      confirmLabel: 'Hapus bot',
      danger: true,
    });
    if (ok) removeBotMutation.mutate();
  };

  const handleRotateCalendar = async () => {
    if (calendar?.enabled) {
      const ok = await confirm({
        title: 'Buat tautan kalender baru?',
        message: 'Tautan lama akan langsung berhenti bekerja. Perbarui langganan di aplikasi kalendermu.',
        confirmLabel: 'Buat baru',
      });
      if (!ok) return;
    }
    calendarCreateMutation.mutate();
  };

  const handleRevokeCalendar = async () => {
    const ok = await confirm({
      title: 'Cabut tautan kalender?',
      message: 'Aplikasi kalender tidak akan bisa mengambil jadwal dari StudyHub lagi.',
      confirmLabel: 'Cabut',
      danger: true,
    });
    if (ok) calendarRevokeMutation.mutate();
  };

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold sm:text-2xl">Pengaturan</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Kelola profil, pengingat, integrasi Telegram, dan kalender.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section
          icon={<UserRound size={18} />}
          title="Profil"
          description="Nama tampilan dan alamat email akunmu."
        >
          <form onSubmit={onProfileSubmit} className="space-y-3">
            <div>
              <label htmlFor="profile-name" className="label">
                Nama lengkap
              </label>
              <input
                id="profile-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="input mt-1.5"
                maxLength={80}
                required
              />
            </div>
            <div>
              <label htmlFor="profile-email" className="label">
                Email
              </label>
              <input
                id="profile-email"
                value={user.email}
                readOnly
                disabled
                className="input mt-1.5 cursor-not-allowed opacity-70"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Email dipakai untuk login dan tidak dapat diubah dari halaman ini.
              </p>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Terdaftar {user.created_at ? formatDateTime(user.created_at) : '—'}
              </span>
              <Button type="submit" size="sm" loading={profileMutation.isPending} disabled={!profileChanged}>
                Simpan profil
              </Button>
            </div>
          </form>
        </Section>

        <Section
          icon={theme === 'dark' ? <Moon size={18} /> : <Sun size={18} />}
          title="Tampilan"
          description="Pilih tema yang paling nyaman untuk matamu."
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium transition ${
                theme === 'light'
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
              }`}
              aria-pressed={theme === 'light'}
            >
              <Sun size={16} /> Terang
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium transition ${
                theme === 'dark'
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
              }`}
              aria-pressed={theme === 'dark'}
            >
              <Moon size={16} /> Gelap
            </button>
          </div>
          <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
            Pilihan tema tersimpan di perangkat ini.
          </p>
        </Section>
      </div>

      <Section
        icon={<BellRing size={18} />}
        title="Pengingat deadline"
        description="Atur apakah pengingat Telegram dikirim dan timezone yang dipakai."
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="flex-1 space-y-3">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(event) => setReminderEnabled(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                <span className="block text-sm font-medium">Aktifkan pengingat Telegram</span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Eskalasi H-24 jam → H-5 menit → tenggat, lalu tiap 60 menit setelah lewat deadline.
                </span>
              </span>
            </label>

            <div>
              <label htmlFor="timezone" className="label">
                Timezone
              </label>
              <select
                id="timezone"
                value={timezone}
                onChange={(event) => setTimezone(event.target.value)}
                className="input mt-1.5"
              >
                {!TIMEZONES.includes(timezone as (typeof TIMEZONES)[number]) && (
                  <option value={timezone}>{timezone}</option>
                )}
                {TIMEZONES.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Sekarang: {timezonePreview}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                onClick={() => settingsMutation.mutate()}
                loading={settingsMutation.isPending}
                disabled={!settingsChanged}
              >
                Simpan preferensi
              </Button>
              {settingsChanged && (
                <span className="text-[11px] text-amber-600 dark:text-amber-400">Belum disimpan</span>
              )}
            </div>
          </div>

          <div className="w-full rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600 dark:bg-slate-800/60 dark:text-slate-300 sm:w-56">
            <p className="mb-1.5 font-semibold text-slate-700 dark:text-slate-200">Jadwal pengingat</p>
            <ol className="space-y-0.5">
              {REMINDER_STAGE_LABELS.map((label, index) => (
                <li key={label} className="flex justify-between gap-2">
                  <span>{index + 1}.</span>
                  <span className="flex-1">{label}</span>
                </li>
              ))}
            </ol>
            <p className="mt-2 border-t border-slate-200 pt-1.5 dark:border-slate-700">
              + tiap 60 menit setelah deadline sampai tugas selesai.
            </p>
          </div>
        </div>
      </Section>

      <Section
        icon={<Send size={18} />}
        title="Telegram"
        description="Hubungkan akun untuk menerima pengingat deadline."
      >
        {telegramQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : telegramQuery.isError ? (
          <ErrorState
            message={getErrorMessage(telegramQuery.error)}
            onRetry={() => telegramQuery.refetch()}
          />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 font-medium dark:bg-slate-800">
                <Bot size={13} aria-hidden /> @{status?.bot_username ?? '—'}
              </span>
              {status?.has_custom_bot ? (
                <span className="rounded-full bg-indigo-50 px-2 py-1 font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                  Bot sendiri
                </span>
              ) : (
                <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Bot global
                </span>
              )}
              {status?.linked ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 size={13} /> Terhubung
                </span>
              ) : (
                <span className="rounded-full bg-amber-50 px-2 py-1 font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                  Belum terhubung
                </span>
              )}
            </div>

            {!status?.bot_configured && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                BOT_TOKEN server belum diisi. Link tetap bisa dibuat, tetapi pesan tidak akan terkirim
                sampai administrator mengisi token bot.
              </p>
            )}

            {status?.linked ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Akun terhubung dengan chat ID <code className="text-xs">{status.telegram_chat_id}</code>.
                  Pengingat akan dikirim ke chat ini.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<Send size={14} />}
                    loading={testBotMutation.isPending}
                    onClick={() => testBotMutation.mutate()}
                  >
                    Kirim pesan tes
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    icon={<Trash2 size={14} />}
                    loading={unlinkMutation.isPending}
                    onClick={handleUnlink}
                  >
                    Lepas Telegram
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <ol className="list-decimal space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-300">
                  <li>Klik “Buat link Telegram”.</li>
                  <li>Buka tautan, lalu tekan <code>/start</code> di bot.</li>
                  <li>Status akan berubah menjadi “Terhubung” otomatis.</li>
                </ol>
                <Button
                  size="sm"
                  icon={<Link2 size={14} />}
                  loading={linkMutation.isPending}
                  onClick={() => linkMutation.mutate()}
                >
                  Buat link Telegram
                </Button>

                {pending && (
                  <div className="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Link sekali pakai
                      </span>
                      {pendingRemaining !== null && (
                        <span
                          className={`text-[11px] font-mono ${
                            pendingRemaining === 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {pendingRemaining === 0 ? 'kedaluwarsa' : `berlaku ${formatCountdown(pendingRemaining)}`}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        readOnly
                        value={pending.url}
                        onFocus={(event) => event.currentTarget.select()}
                        className="input min-w-0 flex-1 text-xs"
                        aria-label="Link Telegram"
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Copy size={13} />}
                        onClick={() => copyText(pending.url, 'Link Telegram')}
                      >
                        Salin
                      </Button>
                      <a href={pending.url} target="_blank" rel="noreferrer">
                        <Button variant="subtle" size="sm" icon={<ExternalLink size={13} />}>
                          Buka
                        </Button>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold">
                <Bot size={14} aria-hidden /> Bot Telegram sendiri (opsional)
              </h3>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Buat bot lewat <code>@BotFather</code>, lalu tempel tokennya. Kosongkan jika ingin tetap
                memakai bot global.
              </p>
              {status?.has_custom_bot && (
                <p className="mt-2 text-[11px] text-emerald-700 dark:text-emerald-300">
                  Aktif: @{status.custom_bot_username}
                </p>
              )}
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <input
                  type="password"
                  value={botToken}
                  onChange={(event) => setBotToken(event.target.value)}
                  placeholder="Token bot (123456:ABC…)"
                  className="input text-xs"
                  autoComplete="off"
                />
                <input
                  value={botUsername}
                  onChange={(event) => setBotUsername(event.target.value)}
                  placeholder="Username bot (opsional)"
                  className="input text-xs"
                  autoComplete="off"
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  loading={saveBotMutation.isPending}
                  disabled={!botToken.trim()}
                  onClick={() => saveBotMutation.mutate()}
                >
                  Simpan bot
                </Button>
                {status?.has_custom_bot && (
                  <Button
                    variant="danger"
                    size="sm"
                    loading={removeBotMutation.isPending}
                    onClick={handleRemoveBot}
                  >
                    Hapus bot
                  </Button>
                )}
              </div>
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                Mengganti atau menghapus bot akan memutus tautan Telegram. Hubungkan ulang setelahnya.
              </p>
            </div>
          </div>
        )}
      </Section>

      <Section
        icon={<CalendarPlus size={18} />}
        title="Kalender iCal"
        description="Langganan jadwal kuliah dan deadline dari aplikasi kalender favoritmu."
      >
        {calendarQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : calendarQuery.isError ? (
          <ErrorState
            message={getErrorMessage(calendarQuery.error)}
            onRetry={() => calendarQuery.refetch()}
          />
        ) : calendar?.enabled && calendar.url ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <CheckCircle2 size={13} /> Aktif
              </span>
              {calendar.updated_at && (
                <span className="text-slate-500 dark:text-slate-400">
                  Diperbarui {format(new Date(calendar.updated_at), 'd MMM yyyy, HH:mm', { locale: localeId })}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                readOnly
                value={calendar.url}
                onFocus={(event) => event.currentTarget.select()}
                className="input min-w-0 flex-1 text-xs"
                aria-label="URL kalender iCal"
              />
              <Button
                variant="secondary"
                size="sm"
                icon={<Copy size={13} />}
                onClick={() => copyText(calendar.url!, 'URL kalender')}
              >
                Salin
              </Button>
              <a href={calendar.url.replace(/^https?:\/\//, 'webcal://')}>
                <Button variant="subtle" size="sm" icon={<ExternalLink size={13} />}>
                  Buka di kalender
                </Button>
              </a>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={<RefreshCw size={13} />}
                loading={calendarCreateMutation.isPending}
                onClick={handleRotateCalendar}
              >
                Buat tautan baru
              </Button>
              <Button
                variant="danger"
                size="sm"
                icon={<Trash2 size={13} />}
                loading={calendarRevokeMutation.isPending}
                onClick={handleRevokeCalendar}
              >
                Cabut tautan
              </Button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Google Calendar: <em>Other calendars → From URL</em>. Apple Calendar: <em>File → New
              Calendar Subscription</em>. Jangan bagikan URL ini karena berisi token rahasia akunmu.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Buat tautan rahasia untuk berlangganan jadwal kuliah dan deadline di Google Calendar,
              Apple Calendar, Outlook, atau aplikasi lain yang mendukung iCal.
            </p>
            <Button
              size="sm"
              icon={<CalendarPlus size={14} />}
              loading={calendarCreateMutation.isPending}
              onClick={handleRotateCalendar}
            >
              Buat tautan kalender
            </Button>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Tautan hanya bisa dilihat oleh orang yang memilikinya. Kamu dapat mencabutnya kapan saja.
            </p>
          </div>
        )}
      </Section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section
          icon={<KeyRound size={18} />}
          title="Keamanan"
          description="Ganti password secara berkala untuk menjaga akun."
        >
          <form onSubmit={onPasswordSubmit} className="space-y-3">
            <div>
              <label htmlFor="current-password" className="label">
                Password saat ini
              </label>
              <input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className="input mt-1.5"
                autoComplete="current-password"
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="new-password" className="label">
                  Password baru
                </label>
                <input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className="input mt-1.5"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </div>
              <div>
                <label htmlFor="confirm-password" className="label">
                  Ulangi password baru
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="input mt-1.5"
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>
            {passwordError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {passwordError}
              </p>
            )}
            <Button
              type="submit"
              size="sm"
              icon={<ShieldCheck size={14} />}
              loading={passwordMutation.isPending}
              disabled={!currentPassword || !newPassword || !confirmPassword}
            >
              Ganti password
            </Button>
          </form>
        </Section>

        <Section
          icon={<AlertTriangle size={18} />}
          title="Zona berbahaya"
          description="Tindakan berikut tidak dapat dibatalkan."
        >
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Menghapus akun akan menghapus seluruh jadwal kuliah, tugas, pengaturan Telegram, dan tautan
            kalender secara permanen.
          </p>
          <Button
            variant="danger"
            size="sm"
            className="mt-3"
            icon={<Trash2 size={14} />}
            onClick={() => {
              setDeletePassword('');
              setDeleteError('');
              setDeleteOpen(true);
            }}
          >
            Hapus akun
          </Button>
        </Section>
      </div>

      {deleteOpen && (
        <Modal
          title="Hapus akun StudyHub"
          description="Masukkan password untuk mengonfirmasi. Tindakan ini permanen."
          onClose={() => setDeleteOpen(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={deleteMutation.isPending}>
                Batal
              </Button>
              <Button
                variant="danger"
                loading={deleteMutation.isPending}
                disabled={!deletePassword}
                onClick={() => deleteMutation.mutate()}
              >
                Hapus akun permanen
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              Semua data akun <strong>{user.email}</strong> akan dihapus dan tidak bisa dipulihkan.
            </div>
            <div>
              <label htmlFor="delete-password" className="label">
                Password
              </label>
              <input
                id="delete-password"
                type="password"
                value={deletePassword}
                onChange={(event) => setDeletePassword(event.target.value)}
                className="input mt-1.5"
                autoComplete="current-password"
                autoFocus
              />
            </div>
            {deleteError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {deleteError}
              </p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
