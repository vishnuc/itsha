export function WIcon({ d = "", className = "" }: {
    d?: string;
    className?: string;
}) {
    if (!d)
        return <span className={className} aria-hidden="true"/>;
    return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d}/>
    </svg>);
}
