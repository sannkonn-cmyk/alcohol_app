import { DataProvider } from './data';
import { useRoute, nav } from './router';
import { cx } from './components/ui';
import Home from './screens/Home';
import DrinkInput from './screens/DrinkInput';
import EndSession from './screens/EndSession';
import MeasureInput from './screens/MeasureInput';
import History from './screens/History';
import SessionDetail from './screens/SessionDetail';
import Analysis from './screens/Analysis';
import Predict from './screens/Predict';
import SettingsScreen from './screens/Settings';
import Setup from './screens/Setup';

const TABS = [
  { path: '/', label: 'ホーム', icon: '🏠' },
  { path: '/history', label: '履歴', icon: '📋' },
  { path: '/analysis', label: '分析', icon: '📈' },
  { path: '/predict', label: '予測', icon: '🔮' },
  { path: '/settings', label: '設定', icon: '⚙️' },
];

export default function App() {
  const route = useRoute();
  return (
    <DataProvider>
      {(data) => {
        if (!data) return <div className="p-6 text-slate-500">読み込み中…</div>;
        if (!data.settings.setupDone) return <Shell><Setup /></Shell>;
        let screen;
        switch (route.path) {
          case '/drink': screen = <DrinkInput />; break;
          case '/end': screen = <EndSession />; break;
          case '/measure': screen = <MeasureInput sid={route.query.get('sid') ?? undefined} />; break;
          case '/history': screen = <History />; break;
          case '/session': screen = <SessionDetail id={route.param!} />; break;
          case '/analysis': screen = <Analysis />; break;
          case '/predict': screen = <Predict />; break;
          case '/settings': screen = <SettingsScreen />; break;
          default: screen = <Home />;
        }
        const tabPath = route.path === '/session' ? '/history' : route.path;
        return (
          <Shell>
            {screen}
            <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-800 bg-ink/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
              <div className="mx-auto grid max-w-md grid-cols-5">
                {TABS.map((t) => (
                  <button
                    key={t.path}
                    onClick={() => nav(t.path)}
                    className={cx('flex min-h-14 flex-col items-center justify-center text-[11px]', tabPath === t.path ? 'text-amber-400' : 'text-slate-400')}
                  >
                    <span className="text-xl leading-none" aria-hidden>{t.icon}</span>
                    {t.label}
                  </button>
                ))}
              </div>
            </nav>
          </Shell>
        );
      }}
    </DataProvider>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto min-h-screen max-w-md px-4 pb-28 pt-[env(safe-area-inset-top)]">{children}</div>;
}
