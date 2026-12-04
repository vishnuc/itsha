export const PLAN_REQUIRED = 'Not available in this edition';
export async function hasPlan(_userId: string): Promise<boolean> { return false; }
export async function requirePlan(_userId: string): Promise<Response | null> { return Response.json({ code: 'not_available', error: PLAN_REQUIRED }, { status: 501 }); }
export function planRefusal(_code: string): Response { return Response.json({ code: 'not_available', error: PLAN_REQUIRED }, { status: 501 }); }
