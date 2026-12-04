export type PushStatus = "on" | "off" | "denied" | "install" | "unsupported" | "unavailable" | "plan_required" | "push_service_blocked" | "error" | "offline";
type Snapshot = {
    status: PushStatus | "checking";
    busy: boolean;
    checked: boolean;
    retryOff: boolean;
};
export function refreshPushRegistration(): void { return undefined; }
export function usePushStatus(enabled: boolean): Snapshot { return { status: 'unsupported', busy: false, checked: true, retryOff: false }; }
