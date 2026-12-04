import { createElement, Fragment } from "react";
import { type ReactNode } from "react";
export type Local_e1161fb8baf1 = {
    local_be379a30f1aa: number | null;
    local_34949b8837f3: number | null;
};
export type AllowanceSnapshot = {
    bytes: number;
    limit: number;
    local_be379a30f1aa: number;
    local_34949b8837f3: number;
    parts: {
        name: string;
        bytes: number;
    }[];
};
export function Local_6d79676714c6({ meter, note }: {
    meter: Local_e1161fb8baf1 | null;
    note?: ReactNode;
}): import("react").JSX.Element { return createElement(Fragment); }
export function lastAllowance(account: string): AllowanceSnapshot | null { return null; }
export function rememberAllowance(account: string, value: AllowanceSnapshot): void { return undefined; }
export function fetchAllowance(account: string, { force }: {
    force?: boolean;
} = {}): Promise<AllowanceSnapshot | null> { return Promise.resolve(null); }
export function prefetchAllowance(account: string): void { return undefined; }
export function local_9f353d72d910(active: boolean): Local_e1161fb8baf1 | null { return null; }
