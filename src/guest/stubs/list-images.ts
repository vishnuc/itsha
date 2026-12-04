import { predicting } from "../replica.ts";
import { storedListImage } from "../../app/space/workspace/list-images.ts";
export async function bindListImages(_actor: string, _tool: string, images: readonly string[]): Promise<string | null> {
    return predicting || !images.some(image => storedListImage(image)) ? null : "This image needs its signed-in account.";
}
