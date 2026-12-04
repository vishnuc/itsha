export default function BusyLabel({ busy, label, busyLabel, align }: {
    busy: boolean;
    label: string;
    busyLabel: string;
    align?: "start" | "end";
}) {
    return <span className="ws-twin ws-busy" data-label={busy ? label : busyLabel} style={align && { textAlign: align }}><span>{busy ? busyLabel : label}</span></span>;
}
