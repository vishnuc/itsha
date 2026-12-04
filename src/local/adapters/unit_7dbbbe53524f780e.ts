import { createElement, Fragment } from "react";
export type Local_282b613fd058 = {
    tid: string;
    wkey: string;
    label: string;
    toolId?: string;
};
export function Local_fcc95989277e({ apps, selected, targetCount, disabled, onToggle, onGeneral, onBrowse }: {
    apps: Local_282b613fd058[];
    selected: string[];
    targetCount?: number;
    disabled?: boolean;
    onToggle: (tid: string) => void;
    onGeneral: () => void;
    onBrowse: () => void;
}): import("react").JSX.Element { return createElement(Fragment); }
