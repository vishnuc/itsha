import "./shell.css";
import { createRoot } from "react-dom/client";
import { SpaceWorkspace } from "../../app/space/workspace/index.tsx";
import { installGuestRouter } from "../../local/adapters/unit_aabb23877d28438c.ts";
import { guestRequest } from "../../local/adapters/unit_100dedbde118171d.ts";
async function main() {
    installGuestRouter();
    const reply = await guestRequest('POST', '/api/v1/workspace/bootstrap', null);
    const data = reply.body as {
        spaces: never[];
    };
    createRoot(document.getElementById('root')!).render(<SpaceWorkspace userId="guest_local" spaces={data.spaces} tools={[]} local_e3c260f121aa={[]}/>);
}
void main().catch(error => { document.getElementById('root')!.textContent = 'Local workspace could not start: ' + String(error); });
