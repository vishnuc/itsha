import * as schema from "../local/adapters/unit_2aa80304b8ec7b50.ts";
import { getClient } from "./sqlite.ts";
export { schema };
export async function getDb() { return getClient(); }
