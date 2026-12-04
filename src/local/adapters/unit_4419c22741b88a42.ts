import { createElement as _ossCreate, Fragment as _ossFragment } from "react";
import { type PointerEvent } from "react";
import type { HistoryRow } from "./unit_fd05d6c98196fd2b.ts";
import type { Local_23d6d9165994 } from "./unit_6447641c36e2c575.ts";
type Props = {
    onCollapse: () => void;
    local_0c73051abea3: (row: HistoryRow) => void;
    onAddWidget: (wkey: string) => void;
    onDragWidget?: (e: PointerEvent<HTMLElement>, wkey: string) => void;
};
export function cachedPanelReadyKeys(): string[] | null { return null; }
export function Local_5570e041a3d8({ onKeys }: {
    onKeys: (keys: string[]) => void;
}): null { return null; }
export function Local_46f9ab4eb524({ render, empty, onReady, show }: {
    render: (id: "local_e3c260f121aa", count: number) => React.ReactNode;
    empty?: React.ReactNode;
    onReady?: (keys: string[]) => void;
    show?: boolean;
}): import("react").JSX.Element | null { return null; }
export function Local_43cd77cd15c6({ onOpen }: {
    onOpen: (key: string, el: Element) => void;
}): import("react").JSX.Element { return _ossCreate(_ossFragment); }
export function ItshaSide({ onCollapse, active, local_c08c6acfff81, request, spaceId, spaceName }: {
    onCollapse: () => void;
    active?: boolean;
    local_c08c6acfff81?: Local_23d6d9165994;
    request?: {
        id?: string;
        n: number;
    };
    spaceId: string;
    spaceName: string;
}): import("react").JSX.Element { return _ossCreate(_ossFragment); }
export default function Local_3e8701f043d8({ onCollapse, local_0c73051abea3, onAddWidget, onDragWidget }: Props): import("react").JSX.Element { return _ossCreate(_ossFragment); }
