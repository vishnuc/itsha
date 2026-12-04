"use client";
import { useMemo, useState } from "react";
import { dueReminders, dismissDueReminders, type DueReminder } from "./reminder-notice.ts";
import { EditorNotice } from "./EditorNotice.tsx";
import { isPublicView } from "../public/public-mode.ts";
import "./reminder-notice.css";
export default function ReminderNotice({ items, nowS, active, showScope = true }: {
    items: readonly DueReminder[];
    nowS: number;
    active: boolean;
    showScope?: boolean;
}) {
    const [dismissed, setDismissed] = useState<ReadonlySet<string>>(() => new Set());
    const due = useMemo(() => dueReminders(items, nowS, dismissed), [items, nowS, dismissed]);
    if (!active || ((!showScope || isPublicView()) && !due.length))
        return null;
    return <div className="reminder-notice-area">
    {showScope && <EditorNotice><p className="reminder-notice-scope">Alerts while this reminder is open. No background or closed-browser push.</p></EditorNotice>}
    {!!due.length && <section className="reminder-notice" aria-label="Due reminders">
      <div role="status" aria-live="polite" aria-atomic="true">
        <strong>{due.length === 1 ? "1 reminder is due" : `${due.length} reminders are due`}</strong>
        <ul>{due.slice(0, 3).map(item => <li key={item.id}>{item.text}</li>)}</ul>
        {due.length > 3 && <span className="reminder-notice-more">And {due.length - 3} more in this list.</span>}
      </div>
      <button data-view-control type="button" title="Dismiss these alerts in this open app; reminders stay unchanged" onClick={() => setDismissed(previous => dismissDueReminders(items, nowS, previous))}>Dismiss alerts</button>
    </section>}
  </div>;
}
