import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { back } from '../router';

export function cx(...xs: (string | false | null | undefined)[]) {
  return xs.filter(Boolean).join(' ');
}

type Tone = 'amber' | 'sky' | 'emerald' | 'slate' | 'rose';
const TONES: Record<Tone, string> = {
  amber: 'bg-amber-500 text-slate-950 active:bg-amber-400',
  sky: 'bg-sky-500 text-slate-950 active:bg-sky-400',
  emerald: 'bg-emerald-500 text-slate-950 active:bg-emerald-400',
  slate: 'bg-slate-800 text-slate-100 active:bg-slate-700 border border-slate-700',
  rose: 'bg-rose-600 text-white active:bg-rose-500',
};

export function BigButton({
  tone = 'amber',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      {...rest}
      className={cx(
        'min-h-16 w-full rounded-2xl px-4 py-3 text-lg font-bold shadow-sm transition disabled:opacity-40',
        TONES[tone],
        className,
      )}
    >
      {children}
    </button>
  );
}

export function SmallButton({
  tone = 'slate',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      {...rest}
      className={cx('min-h-11 rounded-xl px-3 text-sm font-semibold disabled:opacity-40', TONES[tone], className)}
    >
      {children}
    </button>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-2xl border border-slate-800 bg-slate-900/80 p-4', className)}>{children}</div>;
}

export function SafetyNote({ className }: { className?: string }) {
  return (
    <div
      className={cx(
        'flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200',
        className,
      )}
      role="note"
    >
      <span aria-hidden>⚠️</span>
      <span>
        運転していいかは、<b>乗る前の実測</b>で判断
      </span>
    </div>
  );
}

export function Banner({ children, onClick, tone = 'amber' }: { children: ReactNode; onClick?: () => void; tone?: 'amber' | 'sky' | 'rose' }) {
  const c = {
    amber: 'border-amber-500/50 bg-amber-500/15 text-amber-100',
    sky: 'border-sky-500/50 bg-sky-500/15 text-sky-100',
    rose: 'border-rose-500/50 bg-rose-500/15 text-rose-100',
  }[tone];
  return (
    <button onClick={onClick} className={cx('w-full rounded-xl border px-3 py-3 text-left text-sm', c)}>
      {children}
    </button>
  );
}

export function Header({ title, right, showBack = true }: { title: string; right?: ReactNode; showBack?: boolean }) {
  return (
    <div className="sticky top-0 z-10 -mx-4 mb-3 flex items-center gap-2 border-b border-slate-800 bg-ink/95 px-4 py-3 backdrop-blur">
      {showBack && (
        <button onClick={back} className="-ml-2 min-h-11 min-w-11 rounded-xl text-xl text-slate-300" aria-label="戻る">
          ←
        </button>
      )}
      <h1 className="flex-1 text-lg font-bold">{title}</h1>
      {right}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  allowNone = false,
}: {
  options: { value: T; label: string }[];
  value: T | null | undefined;
  onChange: (v: T | undefined) => void;
  allowNone?: boolean;
}) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(allowNone && value === o.value ? undefined : o.value)}
          className={cx(
            'min-h-12 rounded-xl border text-base font-semibold',
            value === o.value
              ? 'border-amber-400 bg-amber-500 text-slate-950'
              : 'border-slate-700 bg-slate-800 text-slate-200',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-slate-400">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export const inputCls =
  'min-h-12 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 text-base text-slate-100 outline-none focus:border-amber-400';

export function Stepper({
  value,
  onChange,
  step,
  min = 0,
  max = 999,
  unit,
  digits = 1,
}: {
  value: number;
  onChange: (v: number) => void;
  step: number;
  min?: number;
  max?: number;
  unit?: string;
  digits?: number;
}) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v / step) * step)));
  return (
    <div className="flex items-center gap-2">
      <SmallButton onClick={() => set(value - step)} className="min-w-12 text-xl" aria-label="減らす">
        −
      </SmallButton>
      <div className="num flex-1 text-center text-xl font-bold">
        {value.toFixed(digits)}
        {unit && <span className="ml-1 text-sm font-normal text-slate-400">{unit}</span>}
      </div>
      <SmallButton onClick={() => set(value + step)} className="min-w-12 text-xl" aria-label="増やす">
        ＋
      </SmallButton>
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-slate-700 bg-slate-800 px-3 text-left"
      role="checkbox"
      aria-checked={checked}
    >
      <span
        className={cx(
          'flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 text-sm font-black',
          checked ? 'border-emerald-400 bg-emerald-500 text-slate-950' : 'border-slate-500',
        )}
      >
        {checked ? '✓' : ''}
      </span>
      <span className="text-sm">{label}</span>
    </button>
  );
}
