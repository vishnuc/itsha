import config from "./unit_cd9adae733bcf7e7.ts";
export type PlanId = 'plus' | 'pro';
export const PLANS = config.plans;
export const isPlanId = (value: unknown): value is PlanId => value === 'plus' || value === 'pro';
export const planById = (value: unknown) => isPlanId(value) ? PLANS[value] : null;
export const local_7ad8c01ff819 = (value: number, _price: unknown) => value;
export const local_606506e41c1b = (value: number, _price: unknown) => value;
export const publicAppPolicy = () => config;
export type Plan = (typeof PLANS)['plus'];
