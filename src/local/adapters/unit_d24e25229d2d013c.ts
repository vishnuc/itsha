import { PLANS } from "./unit_52eafa0a0bce39cb.ts";
const Local_1852cd1b1c07: Local_e6e4e7e1cbd9 = { local_c57ab71fdb13: 0, local_e5f5e84a4eeb: 0, local_2de187b4be7c: [] };
import type { Plan, PlanId } from "./unit_52eafa0a0bce39cb.ts";
type Local_e6e4e7e1cbd9 = {
    local_c57ab71fdb13: number;
    local_e5f5e84a4eeb: number;
    local_2de187b4be7c: readonly {
        id: string;
        label: string;
        local_be379a30f1aa: number;
    }[];
};
type Snapshot = {
    local_32e83e92d45d: Local_e6e4e7e1cbd9;
    plans: Record<PlanId, Plan>;
    loaded: boolean;
};
export const local_55f21f175990: () => Local_e6e4e7e1cbd9 = () => Local_1852cd1b1c07;
export function local_a34eabd8f06b(): () => void { return (..._unused) => { }; }
export function local_2c63c9775ea5(): Snapshot { return { local_32e83e92d45d: Local_1852cd1b1c07, plans: PLANS, loaded: true }; }
