"use client";
import { useEffect, useId, useRef, useState } from "react";
import { loginHref } from "../../../local/adapters/unit_ea991d43e61385a6.ts";
import OnboardingMascot from "./OnboardingMascot.tsx";
import { noteSignInReminder } from "../../../local/adapters/unit_53d5e06d954aab82.ts";
import s from "./welcome-wizard.module.css";
export default function SignInReminder({ tabbed, onClose }: {
    tabbed: boolean;
    onClose: () => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const id = useId();
    const [off, setOff] = useState(false);
    useEffect(() => {
        const el = dialog.current;
        if (el && !el.open)
            el.showModal();
        noteSignInReminder(false);
        return () => {
            if (el?.open)
                el.close();
        };
    }, []);
    const stay = () => { noteSignInReminder(off); onClose(); };
    return <dialog ref={dialog} className={`onboarding-surface ${s.root} ${s.reminder} ${tabbed ? s.fullScreen : ""}`} aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} onCancel={e => { e.preventDefault(); stay(); }} onKeyDown={e => e.stopPropagation()}>
    <div className={s.reminderBody}>
      <OnboardingMascot pose="wave" say="Welcome back!"/>
      <h1 id={`${id}-title`}>Keep your demo safe</h1>
      <p id={`${id}-body`}>Your demo is saved only in this browser. Log in so you don’t lose it when browser data is cleared.</p>
      
      <a className={s.primary} href={loginHref()} onClick={() => { noteSignInReminder(off); onClose(); }}>Log in</a>
      <button type="button" className={s.secondary} onClick={stay}>Try demo</button>
      <label className={s.dontShow}><input type="checkbox" checked={off} onChange={e => setOff(e.target.checked)}/>Don’t show this again</label>
    </div>
  </dialog>;
}
