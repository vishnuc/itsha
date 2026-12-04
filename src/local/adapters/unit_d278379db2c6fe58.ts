import { useMemo, useSyncExternalStore } from "react";
function subscribe(changed: () => void) { window.addEventListener('popstate', changed); window.addEventListener('hashchange', changed); return () => { window.removeEventListener('popstate', changed); window.removeEventListener('hashchange', changed); }; }
export function useSearchParams(): Omit<URLSearchParams, 'append' | 'set' | 'delete' | 'sort'> {
    const search = useSyncExternalStore(subscribe, () => location.search, () => '');
    return useMemo(() => new URLSearchParams(search), [search]);
}
export function usePathname() { return useSyncExternalStore(subscribe, () => location.pathname, () => '/'); }
export function useRouter() { return useMemo(() => ({ push: (path: string) => { location.href = path; }, replace: (path: string) => { location.replace(path); }, refresh: () => { window.dispatchEvent(new Event('self-hosted-data-changed')); }, back: () => history.back(), forward: () => history.forward(), prefetch: () => Promise.resolve() }), []); }
