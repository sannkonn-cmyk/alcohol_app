import { useData } from '../data';
import { nav } from '../router';
import { Card, Header } from '../components/ui';
import { fmtG } from '../logic/alcohol';
import { fmtDate, fmtDateTime, fmtTime } from '../logic/time';
import { CASE_LABEL } from './common';

export default function History() {
  const { stats } = useData();
  return (
    <div className="space-y-3">
      <Header title="履歴" showBack={false} right={<span className="text-sm text-slate-500">{stats.length}件</span>} />
      {stats.length === 0 && <Card className="text-slate-400">まだ記録がありません</Card>}
      {stats.map((st) => {
        const s = st.session;
        return (
          <button key={s.id} onClick={() => nav('/session/' + s.id)} className="block w-full text-left">
            <Card className={s.excluded ? 'opacity-50' : ''}>
              <div className="flex items-baseline justify-between">
                <span className="font-bold">{fmtDate(s.startAt)} <span className="num text-sm font-normal text-slate-400">{fmtTime(s.startAt)}〜{s.endAt ? fmtTime(s.endAt) : ''}</span></span>
                <span className="num text-xl font-black">{fmtG(st.totalG)}<span className="ml-0.5 text-xs font-normal text-slate-400">g</span></span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {s.endAt === null && <span className="rounded-full bg-amber-500/20 px-2 text-amber-300">飲酒中</span>}
                {s.excluded && <span className="rounded-full bg-slate-700 px-2 text-slate-300">分析から除外</span>}
                <span className="text-slate-400">
                  ゼロ到達：
                  {st.zero.t0 ? (
                    <b className="num text-emerald-300">{fmtDateTime(st.zero.t0)}{st.zero.estimated ? '（推定）' : ''}</b>
                  ) : (
                    <span className="text-slate-500">{CASE_LABEL[st.zero.zeroCase]}</span>
                  )}
                </span>
                {st.r !== null && <span className="text-slate-400">ペース <b className="num text-sky-300">{st.r.toFixed(1)}</b> g/時</span>}
                {st.zero.gapTooLong && <span className="text-xs text-slate-500">（間隔3時間超のため計算対象外）</span>}
              </div>
            </Card>
          </button>
        );
      })}
    </div>
  );
}
