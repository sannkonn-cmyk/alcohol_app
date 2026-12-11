import { useData, useNow } from '../data';
import { startSession } from '../db/repo';
import { nav } from '../router';
import { BigButton, Banner, Card, SafetyNote } from '../components/ui';
import { PaceBadge } from '../components/PaceBadge';
import { fmtG } from '../logic/alcohol';
import { dayKey, fmtDuration, fmtRelative, fmtTime, hoursBetween } from '../logic/time';
import { checkerNeedsReplace } from '../logic/analyze';
import { etaFor } from './common';

export default function Home() {
  const d = useData();
  const now = useNow();
  const { active, latest, pace, settings } = d;
  const margin = settings.safetyMarginH;

  // 入力漏れ・バックアップ・交換時期のお知らせ
  const banners: React.ReactNode[] = [];
  if (active && hoursBetween(active.session.startAt, now) >= 12) {
    banners.push(
      <Banner key="end" onClick={() => nav('/end')}>
        🕛 飲み始めから12時間たちました。<b>飲み終わりの時刻を入力</b>してください →
      </Banner>,
    );
  }
  const lastBackup = settings.lastBackupAt ?? settings.installedAt;
  if (d.sessions.length > 0 && hoursBetween(lastBackup, now) >= 24 * 30) {
    banners.push(
      <Banner key="bk" tone="sky" onClick={() => nav('/settings')}>
        💾 最後の書き出しから30日以上たちました。<b>データを書き出しておきましょう</b> →
      </Banner>,
    );
  }
  const due = d.checkers.filter((c) => c.active && checkerNeedsReplace(c, dayKey(now)));
  for (const c of due) {
    banners.push(
      <Banner key={'ck' + c.id} tone="rose" onClick={() => nav('/settings')}>
        🔧 チェッカー「{c.name}」が取説の交換時期を過ぎています →
      </Banner>,
    );
  }

  const begin = async () => {
    await startSession();
    nav('/drink');
  };

  return (
    <div className="space-y-4 pt-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-xl font-black">アルコール消化曲線</h1>
        <span className="num text-sm text-slate-500">{fmtTime(now)}</span>
      </div>
      {banners}

      {active ? (
        <ActiveCard />
      ) : latest ? (
        <Card className="space-y-3">
          <div className="text-sm text-slate-400">直近の飲酒 {fmtRelative(latest.session.startAt, now)}〜 ・ {fmtG(latest.totalG)} g</div>
          <div className="text-lg font-bold">
            飲み終わって <span className="num text-2xl">{fmtDuration(hoursBetween(latest.session.endAt!, now))}</span>
          </div>
          <LatestMeasurement />
          <LatestZero />
        </Card>
      ) : (
        <Card>
          <div className="text-lg font-bold">まだ記録がありません</div>
          <p className="mt-1 text-sm text-slate-400">飲み始めたら「飲み始める」をタップ。翌朝、運転前に「測定する」で値を記録します。</p>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3">
        {active ? (
          <>
            <BigButton className="min-h-24 text-xl" onClick={() => nav('/drink')}>＋1杯追加</BigButton>
            <BigButton className="min-h-24 text-xl" tone="slate" onClick={() => nav('/end')}>飲み終わり</BigButton>
          </>
        ) : (
          <>
            <BigButton className="min-h-24 text-xl" onClick={begin}>🍺 飲み始める</BigButton>
            <BigButton className="min-h-24 text-xl" tone="sky" onClick={() => nav('/measure')} disabled={!latest}>
              🌬 測定する
            </BigButton>
          </>
        )}
      </div>

      <SafetyNote />
      {!active && <PaceLine />}
    </div>
  );

  function ActiveCard() {
    const st = active!;
    const eta = etaFor(st, pace, margin);
    return (
      <Card className="space-y-3 border-amber-500/40">
        <div className="flex items-center justify-between">
          <span className="text-lg font-bold">🍺 飲酒中</span>
          <span className="num text-sm text-slate-400">
            {fmtTime(st.session.startAt)}〜（{fmtDuration(hoursBetween(st.session.startAt, now))}）
          </span>
        </div>
        <div>
          <span className="text-sm text-slate-400">合計 純アルコール </span>
          <span className="num text-3xl font-black">{fmtG(st.totalG)}</span>
          <span className="text-sm text-slate-400"> g</span>
          <span className="ml-2 text-sm text-slate-500">（{st.drinks.reduce((s, x) => s + x.count, 0)}杯）</span>
        </div>
        <div className="rounded-xl bg-slate-950/60 p-3">
          <div className="text-sm text-slate-400">今やめた場合のゼロ見込み</div>
          {eta ? (
            <>
              <div className="num text-3xl font-black text-amber-300">{fmtRelative(eta.slow, now)}</div>
              {eta.med && <div className="text-sm text-slate-500">参考：中央値ペースなら {fmtRelative(eta.med, now)}</div>}
            </>
          ) : (
            <div className="text-lg text-slate-500">まだ1杯も記録していません</div>
          )}
          <div className="mt-2"><PaceBadge pace={pace} /></div>
        </div>
      </Card>
    );
  }

  function LatestMeasurement() {
    const m = [...latest!.measurements].sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))[0];
    if (!m) return <div className="text-sm text-slate-500">この飲酒の測定はまだありません</div>;
    const zero = !m.overRange && m.valueMgL === 0;
    return (
      <div className="text-sm text-slate-400">
        直近の測定（{fmtRelative(m.measuredAt, now)}）
        <span className={`num ml-2 text-2xl font-black ${zero ? 'text-emerald-400' : 'text-amber-300'}`}>
          {m.overRange ? 'Hi' : m.valueMgL.toFixed(2)}
        </span>
        <span className="ml-1">mg/L</span>
      </div>
    );
  }

  function LatestZero() {
    const st = latest!;
    if (st.zero.zeroCase === 'A' || st.zero.zeroCase === 'C') {
      return (
        <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-300">
          ✅ ゼロを確認済み{st.zero.t0 ? `（${fmtRelative(st.zero.t0, now)}ごろ）` : ''}
        </div>
      );
    }
    const eta = etaFor(st, pace, margin);
    if (!eta) return null;
    return (
      <div className="rounded-xl bg-slate-950/60 p-3">
        <div className="text-sm text-slate-400">ゼロ見込み</div>
        <div className="num text-3xl font-black text-amber-300">{fmtRelative(eta.slow, now)}</div>
        {eta.med && <div className="text-sm text-slate-500">参考：中央値ペースなら {fmtRelative(eta.med, now)}</div>}
        <div className="mt-2"><PaceBadge pace={pace} /></div>
      </div>
    );
  }

  function PaceLine() {
    return (
      <div className="text-center text-xs text-slate-500">
        予測に使うペース {pace.rSlow.toFixed(1)} g/時・安全マージン {margin}時間
      </div>
    );
  }
}
