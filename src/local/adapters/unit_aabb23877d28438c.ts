import { guestRequest } from "./unit_100dedbde118171d.ts";
export const guestRouterEpoch = () => 0;
export const guestNetworkAccount = () => '';
export function installGuestRouter() {
    const previous = window.fetch;
    window.fetch = async (input, init) => {
        const request = input instanceof Request ? new Request(input, init) : new Request(new URL(typeof input === 'string' ? input : input.href, location.href), init);
        const url = new URL(request.url);
        if (url.origin !== location.origin)
            return new Response(null, { status: 403 });
        if (!url.pathname.startsWith('/api/'))
            return previous.call(window, input, init);
        const raw = await request.text();
        const reply = await guestRequest(request.method, url.pathname + url.search, raw ? JSON.parse(raw) : null);
        return new Response([204, 304].includes(reply.status) ? null : JSON.stringify(reply.body), { status: reply.status, headers: { 'content-type': 'application/json' } });
    };
    return () => { window.fetch = previous; };
}
