"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { WIcon } from "./WIcon.tsx";
import BusyLabel from "./BusyLabel.tsx";
import { CHROME } from "./icons.ts";
import { isGuest } from "../../../local/adapters/unit_ea991d43e61385a6.ts";
import { SYNC_EVENT, syncStatus, exportSyncRecovery, dismissSyncNotice, resolveSyncChoice, type SyncStatus } from "../../../local/adapters/unit_065824c864489c5c.ts";
import { connectionOffline, subscribeConnection, retryConnection } from "./connection-status.ts";
function useSync() {
    const [sync, setSync] = useState<SyncStatus>(syncStatus);
    useEffect(() => { const update = () => setSync(syncStatus()); update(); window.addEventListener(SYNC_EVENT, update); return () => window.removeEventListener(SYNC_EVENT, update); }, []);
    return sync;
}
function useOffline() {
    return useSyncExternalStore(subscribeConnection, connectionOffline, () => false);
}
export function OfflineHeader() {
    const offline = useOffline(), [dismissed, setDismissed] = useState(false), [checking, setChecking] = useState(false);
    useEffect(() => { setDismissed(false); }, [offline]);
    const [confirmed, setConfirmed] = useState(false);
    useEffect(() => {
        if (!offline) {
            setConfirmed(false);
            return;
        }
        let live = true;
        const show = () => {
            if (live)
                setConfirmed(true);
        }, timer = window.setTimeout(show, 2000);
        void retryConnection().then(() => { }, show);
        return () => { live = false; window.clearTimeout(timer); };
    }, [offline]);
    const visible = offline && confirmed && !dismissed && !isGuest();
    const copyRef = useRef<HTMLSpanElement>(null), [copy, setCopy] = useState<"long" | "short" | "minimal">("minimal");
    useEffect(() => {
        const box = copyRef.current;
        if (!visible || !box)
            return;
        const long = box.querySelector<HTMLElement>('[data-measure="long"]'), short = box.querySelector<HTMLElement>('[data-measure="short"]');
        if (!long || !short)
            return;
        const measure = () => { const width = box.getBoundingClientRect().width; setCopy(long.getBoundingClientRect().width <= width ? "long" : short.getBoundingClientRect().width <= width ? "short" : "minimal"); };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(box);
        observer.observe(long);
        observer.observe(short);
        return () => observer.disconnect();
    }, [visible]);
    if (!visible)
        return null;
    const retry = async () => {
        if (checking)
            return;
        setChecking(true);
        try {
            await retryConnection();
        }
        catch { }
        finally {
            setChecking(false);
        }
    };
    return <div className="tw-offline-header" role="status">
    <WIcon d={CHROME.offline} className="tw-banner-icon"/>
    <span className="tw-offline-copy" ref={copyRef} data-copy={copy}>
      <span className="tw-offline-sr">Offline. Your saved changes will sync once you’re online.</span>
      <span aria-hidden="true" className="tw-offline-long">Offline. Your saved changes will sync once you’re online.</span>
      <span aria-hidden="true" className="tw-offline-short">Offline. Changes will sync later.</span>
      <span aria-hidden="true" className="tw-offline-minimal">Offline.</span>
      <span aria-hidden="true" className="tw-offline-measures"><span data-measure="long">Offline. Your saved changes will sync once you’re online.</span><span data-measure="short">Offline. Changes will sync later.</span></span>
    </span>
    <button type="button" className="tw-btn tw-btn-sm tw-offline-retry" onClick={() => void retry()} disabled={checking} aria-label={checking ? "Checking connection" : "Retry connection"}><BusyLabel busy={checking} label="Retry" busyLabel="Trying…"/></button>
    <button type="button" className="tw-offline-dismiss" onClick={() => setDismissed(true)} aria-label="Dismiss top message header"><WIcon d={CHROME.close}/></button>
  </div>;
}
export function SyncToast() {
    const sync = useSync();
    const [working, setWorking] = useState(false), [error, setError] = useState("");
    const prompt = sync.prompt, notice = sync.notice;
    useEffect(() => { setWorking(false); setError(""); }, [prompt?.choice.id, notice?.id]);
    if (isGuest())
        return null;
    const run = async (action: () => Promise<void>) => {
        if (working)
            return;
        setWorking(true);
        setError("");
        try {
            await action();
        }
        catch {
            setError("Could not save your choice on this device. Please try again.");
        }
        finally {
            setWorking(false);
        }
    };
    if (prompt) {
        const { resource, choice } = prompt, removed = choice.kind === "removed";
        return <div className="tw-toast tw-sync-toast" role="alert" aria-busy={working}>
      <b>{removed ? "Removed on another device" : "Changed on another device"}</b>
      <span>{removed ? `“${choice.name}” was removed while this device had unsent changes.` : `Both devices changed the same part of “${choice.name}”. Choose which version to keep.`}</span>
      {(error || choice.problem) && <span>{error || choice.problem}</span>}
      <div className="tw-toast-row">
        <button type="button" className="tw-btn-primary" disabled={working} onClick={() => void run(() => resolveSyncChoice(resource, choice.id, "local"))}>{removed ? "Restore it" : "Use this device"}</button>
        <button type="button" disabled={working} onClick={() => void run(() => resolveSyncChoice(resource, choice.id, "other"))}>{removed ? "Let it go" : "Use the other"}</button>
        {!removed && choice.copyable && <button type="button" className="tw-sync-quiet" disabled={working} onClick={() => void run(() => resolveSyncChoice(resource, choice.id, "both"))}>Keep both</button>}
        {!choice.copyable && <button type="button" className="tw-sync-quiet" onClick={() => void exportSyncRecovery()}>Keep a copy</button>}
      </div>
    </div>;
    }
    if (sync.message && notice)
        return <div className="tw-toast tw-sync-toast" role="alert"><b>A change could not sync</b><span>{sync.message}</span>
    {error && <span>{error}</span>}<div className="tw-toast-row">
      <button type="button" className="tw-btn-primary" disabled={working} onClick={() => void run(() => dismissSyncNotice(notice.resource, notice.id))}>Dismiss</button>
      {notice.recovery && <button type="button" className="tw-sync-quiet" onClick={() => void exportSyncRecovery()}>Keep a copy</button>}
    </div></div>;
    return null;
}
