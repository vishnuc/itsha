"use client";
import { createContext, useContext, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { currentNamespace, loadWidgets } from "./persist.ts";
import { useWidget } from "./widget-context.tsx";
import { useToolLabels, widgetLabel } from "./tool-names.ts";
import { byKey } from "./modules.ts";
import { createPortal, flushSync } from "react-dom";
export type InputImage = {
    src: string;
    label: string;
};
export type InputResult = {
    ok: boolean;
    reason?: string;
    queued?: boolean;
    drafted?: boolean;
    notStarted?: boolean;
    mayHaveSent?: boolean;
};
export type InputOutcome = InputResult & {
    tid: string;
    name: string;
};
export const inputSent = (): InputResult => ({ ok: true });
export const inputQueued = (): InputResult => ({ ok: true, queued: true });
export const inputRefused = (reason: string): InputResult => ({ ok: false, reason });
export type InputReceiver = {
    enabled?: boolean;
    text?: (text: string) => void;
    image?: (image: InputImage | null) => void | Promise<void>;
    send?: (admit: (result: InputResult) => void) => InputResult | Promise<InputResult>;
    local_32e83e92d45d?: boolean;
    estimate?: string;
    estimateDisplay?: ReactNode;
    unavailable?: string;
};
export type InputTarget = {
    tid: string;
    name: string;
    wkey?: string;
    expected?: boolean;
    receiver?: InputReceiver;
};
const COMPOSER_KINDS = new Set(["local_31e06f7d89fe", "local_ac7c16fba407", "img", "vid", "todo", "grocery", "reminders", "planner", "notes", "embed", "room", "flowchart", "drawing", "flowcharts", "drawings", "texts", "youtubes"]);
function expectsComposer(wkey: string, state: {
    home?: boolean;
    toolId?: string;
} | undefined) {
    if (state?.home === true || wkey.includes(":create:") && !state?.toolId)
        return false;
    return COMPOSER_KINDS.has(wkey.split(":")[0]) || wkey === "ready:text" || wkey === "ready:youtube";
}
const Local_54a4a3428299 = 12;
class SpaceInput {
    readonly namespace = currentNamespace();
    enabled = false;
    sending = false;
    stopped = false;
    progress = { done: 0, total: 0 };
    sendingId: string | null = null;
    promptHost: HTMLElement | null = null;
    private targets: Omit<InputTarget, "receiver">[] = [];
    private receivers = new Map<string, InputReceiver>();
    private registrations = new Map<string, Map<symbol, InputReceiver>>();
    private listeners = new Set<() => void>();
    private revision = 0;
    private excluded = new Set<string>();
    private text: string | undefined;
    private image: InputImage | null | undefined;
    private textVersion = 0;
    private imageVersion = 0;
    private deliveredText = new Map<string, number>();
    private deliveredImage = new Map<string, number>();
    private pending = new Map<string, Promise<void>>();
    private attachmentErrors = new Map<string, string>();
    private textErrors = new Map<string, string>();
    valid = () => this.namespace === currentNamespace();
    subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
    snapshot = () => this.revision;
    private changed() { this.revision++; this.listeners.forEach(fn => fn()); }
    configure(targets: Omit<InputTarget, "receiver">[], enabled: boolean) {
        const previous = this.targets, wasEnabled = this.enabled;
        this.targets = targets;
        this.enabled = enabled;
        if (!enabled && this.sending)
            this.stopped = true;
        for (const id of this.deliveredText.keys())
            if (!targets.some(t => t.tid === id)) {
                this.deliveredText.delete(id);
                this.deliveredImage.delete(id);
                this.textErrors.delete(id);
                this.attachmentErrors.delete(id);
            }
        for (const [id, receiver] of this.receivers)
            if (!wasEnabled || !previous.some(t => t.tid === id))
                this.apply(id, receiver);
        this.changed();
    }
    list(): InputTarget[] { return this.targets.map(t => ({ ...t, receiver: this.receivers.get(t.tid) })); }
    hasTarget(id: string): boolean { return this.targets.some(t => t.tid === id); }
    private selected(id: string) { return this.enabled && this.valid() && !this.excluded.has(id) && this.targets.some(t => t.tid === id); }
    register(id: string, receiver: InputReceiver) {
        const token = Symbol(id), stack = this.registrations.get(id) ?? new Map<symbol, InputReceiver>();
        stack.set(token, receiver);
        this.registrations.set(id, stack);
        this.receivers.set(id, receiver);
        this.deliveredText.delete(id);
        this.deliveredImage.delete(id);
        this.apply(id, receiver);
        this.changed();
        return () => {
            stack.delete(token);
            const previous = [...stack.values()].at(-1);
            this.deliveredText.delete(id);
            this.deliveredImage.delete(id);
            if (previous) {
                this.receivers.set(id, previous);
                this.apply(id, previous);
            }
            else {
                this.receivers.delete(id);
                this.registrations.delete(id);
            }
            this.changed();
        };
    }
    refresh(id: string) {
        const receiver = this.receivers.get(id);
        if (receiver)
            this.apply(id, receiver);
        this.changed();
    }
    setPromptHost(host: HTMLElement | null) {
        if (host !== this.promptHost) {
            this.promptHost = host;
            this.changed();
        }
    }
    select(excluded: string[]) {
        const previous = this.excluded;
        this.excluded = new Set(excluded);
        for (const [id, receiver] of this.receivers)
            if (previous.has(id) && !this.excluded.has(id)) {
                this.deliveredText.delete(id);
                this.deliveredImage.delete(id);
                this.apply(id, receiver);
            }
        this.changed();
    }
    private apply(id: string, receiver: InputReceiver) {
        if (this.sending || !this.selected(id) || receiver.unavailable)
            return;
        if (this.text !== undefined && receiver.text && this.deliveredText.get(id) !== this.textVersion)
            this.deliverText(id, receiver, this.text);
        if (this.image !== undefined && this.deliveredImage.get(id) !== this.imageVersion)
            this.deliverImage(id, receiver, this.image);
    }
    mirrorText(text: string) {
        if (!this.valid() || this.sending)
            return;
        this.text = text;
        this.textVersion++;
        for (const [id, receiver] of this.receivers)
            if (this.selected(id) && !receiver.unavailable && receiver.text)
                this.deliverText(id, receiver, text);
    }
    private deliverText(id: string, receiver: InputReceiver, text: string) {
        try {
            receiver.text?.(text);
            this.textErrors.delete(id);
        }
        catch (error) {
            this.textErrors.set(id, error instanceof Error ? error.message : "Could not mirror this draft.");
        }
        this.deliveredText.set(id, this.textVersion);
    }
    private deliverImage(id: string, receiver: InputReceiver, image: InputImage | null) {
        if (!receiver.image)
            return;
        const version = this.imageVersion;
        this.deliveredImage.set(id, this.imageVersion);
        const run = (this.pending.get(id) ?? Promise.resolve()).then(async () => {
            if (!this.selected(id) || version !== this.imageVersion)
                return;
            if (this.receivers.get(id) !== receiver) {
                this.attachmentErrors.set(id, "The app changed while preparing its image. Attach the image again.");
                return;
            }
            try {
                await flushSync(() => receiver.image?.(image));
                if (version === this.imageVersion)
                    this.attachmentErrors.delete(id);
            }
            catch (error) {
                if (version === this.imageVersion)
                    this.attachmentErrors.set(id, error instanceof Error ? error.message : "Could not attach the image.");
            }
        });
        this.pending.set(id, run);
        void run.finally(() => {
            if (this.pending.get(id) === run)
                this.pending.delete(id);
        });
    }
    mirrorImage(image: InputImage | null) {
        if (!this.valid() || this.sending)
            return;
        this.image = image;
        this.imageVersion++;
        for (const [id, receiver] of this.receivers)
            if (this.selected(id) && !receiver.unavailable)
                this.deliverImage(id, receiver, image);
    }
    releaseDraft() { this.text = undefined; this.image = undefined; this.imageVersion++; this.attachmentErrors.clear(); this.textErrors.clear(); }
    ensureDraft(text: string, image: InputImage | null) {
        if (this.sending)
            throw Error("Another send is still running. Your input is kept here.");
        if (this.text !== text) {
            this.text = text;
            this.textVersion++;
        }
        if (this.image !== image) {
            this.image = image;
            this.imageVersion++;
        }
    }
    stopRemaining() {
        if (this.sending) {
            this.stopped = true;
            this.changed();
        }
    }
    async send(options: {
        ids?: string[];
        onStart?: (id: string) => void;
        onResult?: (result: InputOutcome) => void;
    } = {}): Promise<InputOutcome[]> {
        if (this.sending)
            throw Error("Another send is still running. Your input is kept here.");
        const available = this.list();
        const targets = options.ids ? [...new Set(options.ids)].map(id => available.find(t => t.tid === id) ?? { tid: id, name: "Closed app" })
            : available.filter(t => this.selected(t.tid) && (t.expected || t.receiver && (t.receiver.text || t.receiver.image || t.receiver.send)));
        const results: InputOutcome[] = [];
        const text = this.text ?? "", image = this.image ?? null;
        const running = new Set<Promise<void>>();
        this.sending = true;
        this.stopped = false;
        this.progress = { done: 0, total: targets.length };
        this.changed();
        try {
            for (const target of targets) {
                let result: InputResult;
                let invoked = false;
                const receiver = this.receivers.get(target.tid);
                this.sendingId = target.tid;
                this.changed();
                try {
                    if (!this.valid() || !this.enabled || this.stopped)
                        result = { ...inputRefused("Not started. Your input is kept here."), notStarted: true };
                    else if (!this.selected(target.tid) || !receiver)
                        result = inputRefused("App closed or still preparing. Retry when it is ready.");
                    else if (receiver.unavailable)
                        result = inputRefused(receiver.unavailable);
                    else if (!(text.trim() && receiver.text || image && receiver.image))
                        result = inputRefused(image && !text.trim() ? "This app cannot receive an image." : "This app cannot receive text.");
                    else {
                        this.textErrors.delete(target.tid);
                        if (!receiver.image)
                            this.attachmentErrors.delete(target.tid);
                        if (receiver.text)
                            flushSync(() => this.deliverText(target.tid, receiver, text));
                        if (this.deliveredImage.get(target.tid) !== this.imageVersion || this.attachmentErrors.has(target.tid))
                            this.deliverImage(target.tid, receiver, image);
                        while (receiver.local_32e83e92d45d && receiver.send && running.size >= Local_54a4a3428299 && this.valid() && this.enabled && !this.stopped)
                            await Promise.race([...running, new Promise(resolve => setTimeout(resolve, 250))]);
                        await this.pending.get(target.tid);
                        flushSync(() => { });
                        const problem = this.attachmentErrors.get(target.tid) || this.textErrors.get(target.tid) || receiver.unavailable;
                        if (!this.valid() || !this.enabled || this.stopped)
                            result = { ...inputRefused("Not started. Your input is kept here."), notStarted: true };
                        else if (this.receivers.get(target.tid) !== receiver || !this.selected(target.tid))
                            result = inputRefused("App changed while preparing. Retry when it is ready.");
                        else if (problem)
                            result = inputRefused(problem);
                        else if (receiver.send) {
                            options.onStart?.(target.tid);
                            invoked = true;
                            result = await new Promise<InputResult>(resolve => {
                                const run = Promise.resolve(receiver.send!(resolve));
                                run.then(resolve, error => resolve({ ...inputRefused(error instanceof Error ? error.message : "Could not confirm delivery. Check this app before sending again."), mayHaveSent: true }));
                                if (receiver.local_32e83e92d45d) {
                                    const slot = run.then(() => { }, () => { });
                                    running.add(slot);
                                    void slot.then(() => { running.delete(slot); });
                                }
                            });
                        }
                        else
                            result = { ok: true, drafted: true };
                    }
                }
                catch (error) {
                    result = { ...inputRefused(error instanceof Error ? error.message : "Could not send."), mayHaveSent: invoked };
                }
                if (invoked && !result.ok && /may\s+(?:still\s+)?have\s+started|may\s+(?:still\s+)?have\s+been|may\s+still\s+be|check\b.{0,80}\bbefore\s+retry|connection\s+(?:ended|lost)|timed?\s*out|timeout|response\s+stopped|conversation\s+changed/i.test(result.reason ?? ""))
                    result = { ...result, mayHaveSent: true };
                const outcome = { tid: target.tid, name: target.name, ...result };
                results.push(outcome);
                this.progress = { done: results.length, total: targets.length };
                this.changed();
                options.onResult?.(outcome);
            }
        }
        finally {
            this.releaseDraft();
            this.sending = false;
            this.sendingId = null;
            this.changed();
        }
        return results;
    }
}
const InputContext = createContext<SpaceInput | null>(null);
export const UniversalReceiverEnabled = createContext(true);
export function UniversalInputProvider({ targets, enabled, children }: {
    targets: {
        tid: string;
        wkey: string;
    }[];
    enabled: boolean;
    children: ReactNode;
}) {
    const [bus] = useState(() => new SpaceInput());
    const labels = useToolLabels();
    const named = useMemo(() => {
        const widgets = loadWidgets();
        return targets.map(t => ({ tid: t.tid, wkey: t.wkey, name: widgetLabel(t.wkey, byKey(t.wkey)?.name ?? t.wkey, t.tid), expected: expectsComposer(t.wkey, widgets[t.tid]) }));
    }, [targets, labels]);
    useLayoutEffect(() => { bus.configure(named, enabled); }, [bus, named, enabled]);
    useLayoutEffect(() => {
        liveBus = bus;
        liveListeners.forEach(fn => fn());
        return () => {
            if (liveBus === bus) {
                liveBus = null;
                liveListeners.forEach(fn => fn());
            }
        };
    }, [bus]);
    return <InputContext value={bus}>{children}</InputContext>;
}
let liveBus: SpaceInput | null = null;
const liveListeners = new Set<() => void>();
const liveSubscribe = (fn: () => void) => { liveListeners.add(fn); return () => { liveListeners.delete(fn); }; };
export function UniversalInputScope({ children }: {
    children: ReactNode;
}) {
    const bus = useSyncExternalStore(liveSubscribe, () => liveBus, () => null);
    return <InputContext value={bus}>{children}</InputContext>;
}
export function useUniversalInput() {
    const bus = useContext(InputContext);
    useSyncExternalStore(bus?.subscribe ?? noSubscribe, bus?.snapshot ?? zero, zero);
    return bus;
}
export function useUniversalInputMount(tid: string): boolean {
    const bus = useContext(InputContext);
    return useSyncExternalStore(bus?.subscribe ?? noSubscribe, () => !!bus && bus.enabled && bus.hasTarget(tid), alwaysFalse);
}
const noSubscribe = () => () => { };
const zero = () => 0;
const alwaysFalse = () => false;
export function useUniversalPrompt(prompt: ReactNode) {
    const bus = useUniversalInput(), widget = useWidget();
    const id = widget?.id;
    const mine = bus?.sendingId && id && (id === bus.sendingId || id.startsWith(`${bus.sendingId}__`));
    return prompt && mine && bus?.promptHost ? createPortal(prompt, bus.promptHost) : prompt;
}
export function useUniversalReceiver(receiver: InputReceiver, panelId?: string) {
    const bus = useContext(InputContext), widget = useWidget(), modeEnabled = useContext(UniversalReceiverEnabled);
    const enabled = modeEnabled && receiver.enabled !== false;
    const id = panelId ?? widget?.id;
    const latest = useRef(receiver);
    const readOnly = useRef(!widget?.canEdit);
    useLayoutEffect(() => { latest.current = receiver; readOnly.current = !widget?.canEdit; });
    const text = !!receiver.text, image = !!receiver.image, send = !!receiver.send;
    const unavailable = !widget?.canEdit ? "This app is read-only." : receiver.unavailable;
    const adapter = useMemo<InputReceiver>(() => ({
        ...(text ? { text: value => latest.current.text?.(value) } : {}),
        ...(image ? { image: value => latest.current.image?.(value) } : {}),
        ...(send ? { send: admit => latest.current.send!(admit) } : {}),
        get local_32e83e92d45d() { return latest.current.local_32e83e92d45d; },
        get estimate() { return latest.current.estimate; },
        get estimateDisplay() { return latest.current.estimateDisplay; },
        get unavailable() { return readOnly.current ? "This app is read-only." : latest.current.unavailable; },
    }), [text, image, send]);
    useLayoutEffect(() => {
        if (!bus || !id || !enabled)
            return;
        return bus.register(id, adapter);
    }, [bus, id, enabled, adapter]);
    useLayoutEffect(() => {
        if (bus && id && enabled)
            bus.refresh(id);
    }, [bus, id, enabled, unavailable, receiver.local_32e83e92d45d, receiver.estimate]);
}
export async function inputImageFile(image: InputImage): Promise<File> {
    const namespace = currentNamespace();
    const response = await fetch(image.src);
    if (!response.ok)
        throw Error("The attached image is no longer available.");
    const blob = await response.blob();
    if (namespace !== currentNamespace())
        throw Error("Your account or Space changed. Attach the image again.");
    return new File([blob], image.label || "Attached image.jpg", { type: "image/jpeg" });
}
