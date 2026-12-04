import { WIcon } from "./WIcon.tsx";
export function MenuIcon({ d, className = "" }: {
    d: string;
    className?: string;
}) {
    return <WIcon d={d} className={className ? `menu-ic ${className}` : "menu-ic"}/>;
}
