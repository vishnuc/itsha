"use client";
import { PureComponent, createElement, type ComponentType, type ReactNode } from "react";
import { canRead, onReadWake, readWithRecovery } from "./read-recovery.ts";
export function onDemand<P extends object>(loader: () => Promise<{
    default: ComponentType<P>;
}>, enabled: (props: P) => boolean, fallback: (props: P, failed: boolean, retry: () => void) => ReactNode, peek?: () => ComponentType<P> | undefined, _immediateFallback = false, mountOnOpen = false) {
    let component: ComponentType<P> | null = null;
    const ready = () => component ?? peek?.() ?? null;
    let flight: Promise<ComponentType<P>> | null = null;
    let early = false;
    const start = (read: typeof loader, beforeAccount = false) => {
        if (!flight) {
            early = beforeAccount;
            flight = read().then(module => component = module.default).catch(error => { flight = null; early = false; throw error; });
        }
        return flight;
    };
    const load = (): Promise<ComponentType<P>> => {
        const loaded = ready();
        return loaded ? Promise.resolve(loaded) : flight && early ? flight.catch(() => load())
            : start(() => readWithRecovery(() => loader(), undefined, true));
    };
    const waiting = new Set<(loaded: ComponentType<P> | null) => void>();
    let requestedFlight: Promise<ComponentType<P>> | null = null;
    const settle = (loaded: ComponentType<P> | null) => {
        requestedFlight = null;
        const listeners = [...waiting];
        waiting.clear();
        for (const listener of listeners)
            listener(loaded);
    };
    return class OnDemand extends PureComponent<P, {
        component: ComponentType<P> | null;
        failed: boolean;
    }> {
        state = { component: mountOnOpen && !enabled(this.props) ? null : ready(), failed: false };
        static getDerivedStateFromProps(props: P, state: {
            component: ComponentType<P> | null;
            failed: boolean;
        }) {
            if (!mountOnOpen || state.component || !enabled(props))
                return null;
            const loaded = ready();
            return loaded ? { component: loaded, failed: false } : null;
        }
        private live = false;
        private requested = false;
        static isReady() { return !!ready(); }
        static preload() { return load().then(() => { }, () => { }); }
        static preloadEarly() { return ready() ? Promise.resolve() : start(loader, true).then(() => { }, () => { }); }
        private stopWake?: () => void;
        componentDidMount() {
            this.live = true;
            if (this.state.failed)
                this.watchWake();
            this.request();
        }
        componentDidUpdate() { this.request(); }
        componentWillUnmount() {
            this.live = false;
            this.requested = false;
            waiting.delete(this.receive);
            this.stopWake?.();
            this.stopWake = undefined;
        }
        private receive = (component: ComponentType<P> | null) => {
            if (!this.live)
                return;
            if (component)
                this.setState({ component });
            else {
                this.setState({ failed: true });
                this.watchWake();
            }
        };
        private request() {
            if (mountOnOpen && !this.state.component && !enabled(this.props))
                return;
            const loaded = ready();
            if (loaded) {
                waiting.delete(this.receive);
                this.stopWake?.();
                this.stopWake = undefined;
                if (this.state.component !== loaded) {
                    this.setState({ component: loaded, failed: false });
                }
                return;
            }
            if (!enabled(this.props) || this.requested || this.state.failed)
                return;
            this.requested = true;
            waiting.add(this.receive);
            if (!requestedFlight) {
                requestedFlight = load();
                void requestedFlight.then(settle, () => settle(null));
            }
        }
        private retries = 0;
        private watchWake() {
            this.stopWake ??= onReadWake(() => {
                if (this.state.failed)
                    this.resume();
            });
        }
        private resume = () => {
            this.stopWake?.();
            this.stopWake = undefined;
            this.requested = false;
            this.setState({ failed: false });
        };
        private retry = () => {
            if (canRead() && this.retries++ > 0) {
                window.location.reload();
                return;
            }
            this.resume();
        };
        render() {
            const loaded = this.state.component ?? (!mountOnOpen || enabled(this.props) ? ready() : null);
            if (loaded)
                return createElement(loaded, this.props);
            if (!enabled(this.props))
                return null;
            const waiting = fallback(this.props, this.state.failed, this.retry);
            return waiting;
        }
    };
}
