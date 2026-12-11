import { cx } from './ui';

/**
 * 電卓式の入力：押した数字が右から入る（8 → 0.08、1,2 → 0.12）。最大3桁（9.99）。
 */
export function NumPad({
  digits,
  onDigits,
  hi,
  onHi,
}: {
  digits: string;
  onDigits: (d: string) => void;
  hi: boolean;
  onHi: (v: boolean) => void;
}) {
  const press = (k: string) => {
    if (hi) onHi(false);
    const base = hi ? '' : digits;
    if (base.length >= 3) return;
    if (base === '' && k === '0') {
      onDigits('0');
      return;
    }
    onDigits((base === '0' ? '' : base) + k);
  };
  const del = () => {
    if (hi) return onHi(false);
    onDigits(digits.slice(0, -1));
  };
  const key = 'min-h-16 rounded-2xl bg-slate-800 text-3xl font-bold active:bg-slate-700 num';
  return (
    <div className="grid grid-cols-4 gap-2">
      {['7', '8', '9'].map((k) => (
        <button key={k} className={key} onClick={() => press(k)}>
          {k}
        </button>
      ))}
      <button
        className={cx(
          'row-span-2 rounded-2xl text-2xl font-black',
          hi ? 'bg-rose-500 text-white' : 'border border-rose-500/60 bg-rose-500/10 text-rose-300',
        )}
        onClick={() => onHi(!hi)}
        aria-pressed={hi}
      >
        Hi
        <span className="block text-xs font-normal">上限超え</span>
      </button>
      {['4', '5', '6'].map((k) => (
        <button key={k} className={key} onClick={() => press(k)}>
          {k}
        </button>
      ))}
      {['1', '2', '3'].map((k) => (
        <button key={k} className={key} onClick={() => press(k)}>
          {k}
        </button>
      ))}
      <button className={cx(key, 'text-xl')} onClick={del} aria-label="1文字消す">
        ⌫
      </button>
      <button className={cx(key, 'col-span-4')} onClick={() => press('0')}>
        0
      </button>
    </div>
  );
}

export function digitsToValue(d: string): number | null {
  if (d === '') return null;
  return Number(d) / 100;
}
