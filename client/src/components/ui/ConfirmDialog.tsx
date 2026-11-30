import { AlertTriangle } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';

export interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmCtx = createContext<ConfirmFn | null>(null);

interface PendingConfirm {
  options: ConfirmOptions;
  resolve: (value: boolean) => void;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);

  const confirm = useCallback<ConfirmFn>(
    (options) =>
      new Promise<boolean>((resolve) => {
        setPending({ options, resolve });
      }),
    [],
  );

  const close = useCallback(
    (value: boolean) => {
      setPending((current) => {
        current?.resolve(value);
        return null;
      });
    },
    [],
  );

  useEffect(() => {
    if (!pending) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(false);
    };
    document.addEventListener('keydown', onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [pending, close]);

  const value = useMemo(() => confirm, [confirm]);

  return (
    <ConfirmCtx.Provider value={value}>
      {children}
      {pending &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/50 p-4 backdrop-blur-sm sm:items-center"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) close(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="confirm-title"
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl animate-dialog-in dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex items-start gap-3">
                <span
                  className={`rounded-full p-2 ${
                    pending.options.danger
                      ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
                      : 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300'
                  }`}
                >
                  <AlertTriangle size={20} aria-hidden />
                </span>
                <div className="min-w-0">
                  <h2 id="confirm-title" className="text-base font-semibold">
                    {pending.options.title}
                  </h2>
                  {pending.options.message && (
                    <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {pending.options.message}
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="secondary" onClick={() => close(false)}>
                  {pending.options.cancelLabel ?? 'Batal'}
                </Button>
                <Button
                  variant={pending.options.danger ? 'danger' : 'primary'}
                  onClick={() => close(true)}
                  autoFocus
                >
                  {pending.options.confirmLabel ?? 'Lanjutkan'}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </ConfirmCtx.Provider>
  );
}

// oxlint-disable-next-line react/only-export-components
export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmCtx);
  if (!ctx) throw new Error('useConfirm harus dipakai di dalam ConfirmProvider');
  return ctx;
}
