export function PickerHint(_props: {
    mobile?: boolean;
}) {
    return (<p className="tw-pfoot-hint">
      <svg className="tw-picker-add-hint-icon" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="16" height="17" rx="3" strokeDasharray="3 3"/>
        <path d="M14 19v-8a1.5 1.5 0 0 1 3 0v5-2a1.5 1.5 0 0 1 3 0v3-1a1.5 1.5 0 0 1 3 0v2a1.5 1.5 0 0 1 3 0v4c0 3-2 5-5 5h-2c-2 0-3-1-4-2l-4-5a1.5 1.5 0 0 1 2-2z"/>
      </svg>
      <span className="tw-picker-hint-copy">
        <span>Drag to place, or click to add.</span>
      </span>
    </p>);
}
