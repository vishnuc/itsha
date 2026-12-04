type Listener = (topics: readonly string[]) => void;
export const realtimeShouldPoll: (support?: boolean) => boolean = () => false;
export function subscribeRealtimeStatus(listener: () => void): () => void { return (..._unused) => { }; }
export function pollWhenDisconnected(run: () => void, ms: number, support?: boolean): () => void { window.addEventListener('self-hosted-data-changed', run); return () => window.removeEventListener('self-hosted-data-changed', run); }
export function subscribeRealtime(listener: Listener): () => void { const changed = () => listener(['spaces', 'tools', 'preferences']); window.addEventListener('self-hosted-data-changed', changed); return () => window.removeEventListener('self-hosted-data-changed', changed); }
export function startRealtime(account: string): () => void { return (..._unused) => { }; }
export const startSupportRealtime: (account: string) => () => void = (..._unused) => ((..._unused) => { });
