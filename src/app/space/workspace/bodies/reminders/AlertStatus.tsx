"use client";
import { usePushStatus, type PushStatus } from "../../../../../local/adapters/unit_122fec807418c3f8.ts";
import { isGuest, isViewOnly } from "../../../../../local/adapters/unit_ea991d43e61385a6.ts";
import { WIcon } from "../../WIcon.tsx";
import { CHROME } from "../../icons.ts";
import { EditorNotice } from "../EditorNotice.tsx";
type State = "checking" | "guest" | PushStatus;
const words: Record<State, string> = {
    checking: "Checking alerts on this browser…",
    guest: "Reminders stay in this browser. Notices appear while Itsha is open.",
    install: "For background alerts on this device, add Itsha to the Home Screen and open it there.",
    unsupported: "This browser cannot receive background alerts. Reminders still appear here.",
    denied: "Alerts are blocked on this browser.",
    off: "Background alerts are off on this browser.",
    on: "This browser is subscribed to alerts. Delivery depends on the device and network.",
    unavailable: "Background alerts are not available right now. Reminders still appear here.",
    plan_required: "Background alerts require an active Plus or Pro plan. Reminders still appear here.",
    push_service_blocked: "Your browser’s push service did not respond.",
    error: "Could not confirm alerts on this browser.",
    offline: "Offline. Alert delivery cannot be checked. Saved changes sync when you reconnect.",
};
export default function AlertStatus() {
    return <EditorNotice><BrowserAlertStatus /></EditorNotice>;
}
function BrowserAlertStatus() {
    const guest = isGuest(), viewOnly = isViewOnly();
    const push = usePushStatus(!guest && !viewOnly);
    const state: State = guest ? "guest" : viewOnly ? "plan_required" : push.status;
    const openNotifications = () => {
        window.dispatchEvent(new CustomEvent("itsha-open-menu", { detail: { view: "notifications" } }));
    };
    const actionLabel = state === "off" ? "Enable alerts"
        : state === "denied" ? "Notification settings"
            : state === "error" || state === "push_service_blocked" ? "Fix in Notifications"
                : null;
    return <div className="rm-alert-status" role="status"><WIcon d={CHROME.bell}/><span>{words[state]}</span>
    {actionLabel && <button type="button" onClick={openNotifications}>{actionLabel}</button>}
  </div>;
}
