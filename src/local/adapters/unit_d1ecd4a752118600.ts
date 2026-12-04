import { createElement as _ossCreate, useState } from "react";
import { OSS_DEMO } from "../../oss-flags.ts";
import { WIcon } from "../../app/space/workspace/WIcon.tsx";
import { CHROME } from "../../app/space/workspace/icons.ts";
import "../../app/space/workspace/guest.css";
const DISMISS_STORAGE_KEY = 'itsha-self-hosted-banner-dismissed';
function readDismissed(): boolean {
    if (OSS_DEMO)
        return false;
    try {
        return typeof localStorage !== 'undefined' && localStorage.getItem(DISMISS_STORAGE_KEY) === '1';
    }
    catch {
        return false;
    }
}
export function UpgradePopup(): import("react").JSX.Element | null { return null; }
export function GuestBanner(): import("react").JSX.Element | null {
    const [dismissed, setDismissed] = useState<boolean>(readDismissed);
    if (dismissed)
        return null;
    const dismiss = () => {
        setDismissed(true);
        if (!OSS_DEMO) {
            try {
                localStorage.setItem(DISMISS_STORAGE_KEY, '1');
            }
            catch { }
        }
    };
    if (OSS_DEMO) {
        return _ossCreate('div', { className: 'tw-guest-banner', 'data-closable': '', role: 'region', 'aria-label': 'Demo notice' }, _ossCreate('span', { className: 'tw-guest-text', style: { cursor: 'default' } }, 'Demo — everything stays in this browser.'), _ossCreate('a', { className: 'tw-guest-cta', href: 'https://github.com/vishnuc/itsha', target: '_blank', rel: 'noopener' }, 'Self-host it'), _ossCreate('a', { className: 'tw-guest-cta', href: 'https://itsha.com', target: '_blank', rel: 'noopener' }, 'Get Itsha Cloud'), _ossCreate('button', { type: 'button', className: 'tw-guest-close', onClick: dismiss, 'aria-label': 'Dismiss notice' }, _ossCreate(WIcon, { d: CHROME.close })));
    }
    return _ossCreate('div', { className: 'tw-guest-banner', 'data-closable': '', role: 'region', 'aria-label': 'Itsha Self-Hosted notice' }, _ossCreate('span', { className: 'tw-guest-text', style: { cursor: 'default' } }, "You're running Itsha Self-Hosted. Get Itsha Cloud for sync, mobile apps and AI."), _ossCreate('a', { className: 'tw-guest-cta', href: 'https://itsha.com', target: '_blank', rel: 'noopener' }, 'Get Itsha Cloud'), _ossCreate('button', { type: 'button', className: 'tw-guest-close', onClick: dismiss, 'aria-label': 'Dismiss notice' }, _ossCreate(WIcon, { d: CHROME.close })));
}
