export type MailProviderId = "gmail" | "yahoo" | "icloud" | "aol" | "zoho" | "other";
export type MailStep = {
    text: string;
    link?: {
        label: string;
        url: string;
    };
};
export type MailProvider = {
    id: MailProviderId;
    name: string;
    host: string;
    hosts?: {
        label: string;
        host: string;
    }[];
    port: 993;
    domains: string[];
    steps: MailStep[];
    note?: string;
};
export const MAX_MAIL_ACCOUNTS = 10;
export const MAIL_PROVIDERS: MailProvider[] = [
    {
        id: "gmail", name: "Gmail", host: "imap.gmail.com", port: 993, domains: ["gmail.com", "googlemail.com"],
        steps: [
            { text: "Turn on 2-Step Verification.", link: { label: "Open Google security", url: "https://myaccount.google.com/signinoptions/twosv" } },
            { text: "Make an app password named Itsha.", link: { label: "Open App passwords", url: "https://myaccount.google.com/apppasswords" } },
            { text: "Copy the 16 letters and paste them below. Spaces are fine." }
        ],
        note: "Work or school Gmail: your admin may have turned app passwords off.",
    },
    {
        id: "yahoo", name: "Yahoo Mail", host: "imap.mail.yahoo.com", port: 993,
        domains: ["yahoo.com", "ymail.com", "rocketmail.com", "yahoo.co.in", "yahoo.co.uk"],
        steps: [
            { text: "Open Account security.", link: { label: "Open Yahoo security", url: "https://login.yahoo.com/account/security" } },
            { text: "Tap Generate app password and name it Itsha." },
            { text: "Paste the password below." }
        ],
    },
    {
        id: "icloud", name: "iCloud Mail", host: "imap.mail.me.com", port: 993, domains: ["icloud.com", "me.com", "mac.com"],
        steps: [
            { text: "Sign in to your Apple Account.", link: { label: "Open Apple Account", url: "https://account.apple.com" } },
            { text: "Go to Sign-In and Security, then App-Specific Passwords. Tap + and name it Itsha." },
            { text: "Paste the password below. Use your full @icloud.com address as the email." }
        ],
    },
    {
        id: "aol", name: "AOL Mail", host: "imap.aol.com", port: 993, domains: ["aol.com"],
        steps: [
            { text: "Open Account security.", link: { label: "Open AOL security", url: "https://login.aol.com/account/security" } },
            { text: "Tap Generate app password and name it Itsha." },
            { text: "Paste the password below." }
        ],
    },
    {
        id: "zoho", name: "Zoho Mail", host: "imap.zoho.com", port: 993, domains: ["zoho.com", "zohomail.com", "zoho.in", "zohomail.in"],
        hosts: [
            { label: "Zoho.com", host: "imap.zoho.com" },
            { label: "Zoho India", host: "imap.zoho.in" },
            { label: "Zoho Europe", host: "imap.zoho.eu" },
            { label: "Own domain (Zoho.com)", host: "imappro.zoho.com" },
            { label: "Own domain (Zoho India)", host: "imappro.zoho.in" }
        ],
        steps: [
            { text: "In Zoho Mail, open Settings, then Mail Accounts, then IMAP Access, and turn it on." },
            { text: "Using two-factor sign-in? Make an app password named Itsha.", link: { label: "Open Zoho security", url: "https://accounts.zoho.com/home#security/app_password" } },
            { text: "Paste it below. Without two-factor, use your usual password." }
        ],
    },
    {
        id: "other", name: "Other", host: "", port: 993, domains: [],
        steps: [
            { text: "Ask your email provider for its IMAP server (port 993, SSL)." },
            { text: "Use an app password if your provider offers one." }
        ],
    }
];
export const mailProvider = (id: string): MailProvider => MAIL_PROVIDERS.find(p => p.id === id) ?? MAIL_PROVIDERS[MAIL_PROVIDERS.length - 1];
export function providerFor(email: string): MailProviderId {
    const domain = email.trim().toLowerCase().split("@")[1] ?? "";
    return MAIL_PROVIDERS.find(p => p.domains.includes(domain))?.id ?? "other";
}
