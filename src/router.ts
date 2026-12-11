import { useEffect, useState } from 'react';

export interface Route {
  path: string; // 例 '/session'
  param?: string; // 例 セッションID
  query: URLSearchParams;
}

function parse(): Route {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [p, q = ''] = raw.split('?');
  const parts = p.split('/').filter(Boolean);
  return { path: '/' + (parts[0] ?? ''), param: parts[1], query: new URLSearchParams(q) };
}

export function useRoute(): Route {
  const [r, setR] = useState(parse);
  useEffect(() => {
    const on = () => {
      setR(parse());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return r;
}

export function nav(to: string) {
  location.hash = to;
}
export function back() {
  if (history.length > 1) history.back();
  else nav('/');
}
