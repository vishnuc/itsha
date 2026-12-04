import { createElement as _ossCreate, Fragment as _ossFragment } from "react";
import { type LayoutNode, type Tab } from "../../app/space/workspace/tree.ts";
import { type OnboardingAudience, type OnboardingTool } from "./unit_53d5e06d954aab82.ts";
type WizardView = "tiled" | "floating" | "tabbed";
type WizardTool = OnboardingTool;
type WindowFrame = {
    x: number;
    y: number;
    w: number;
    h: number;
};
type WelcomeTabGroup = {
    tabs: Tab[];
    dir: "row" | "col";
};
export type WelcomeArrangement = {
    view: WizardView;
    layout: LayoutNode | null;
    positions: Record<WizardTool, WindowFrame>;
    tabs?: WelcomeTabGroup[];
};
export default function WelcomeWizard({ tabbed, smallScreen, suspended, audience, userId, onClose, onApply, getBoardSize }: {
    tabbed: boolean;
    smallScreen: boolean;
    suspended?: boolean;
    audience: OnboardingAudience;
    userId: string;
    onClose: () => void;
    onApply: (draft: WelcomeArrangement) => boolean;
    getBoardSize: () => {
        width: number;
        height: number;
    } | null;
}): import("react").JSX.Element { return _ossCreate(_ossFragment); }
