import { appArt, local_bbb50c2b524d, toolArt } from "./app-art.ts";
import { baseKey, toolOf } from "./modules.ts";
import { familyById, navTarget } from "./panel-nav.ts";
import { local_2662dc653521, toolKindPreset } from "./tool-names.ts";
import { createTarget, legacyDocKind, LEGACY_KEYS, PRESET_REF } from "./tools.ts";
const Local_9978a4cfcd0d: Record<string, string> = { local_665b7ab379f3: "local_008bf922f07b", local_2e4b9cc2428b: "local_2e4b9cc2428b" };
export function widgetArt(wkey: string): string | undefined {
    const doc = legacyDocKind(wkey);
    if (doc)
        return toolArt(doc);
    const nav = navTarget(wkey);
    if (nav !== null) {
        if (nav === "local_e3c260f121aa" || nav === "itsha")
            return appArt("local_31e06f7d89fe");
        const family = familyById(nav);
        return family ? appArt(family.id) ?? toolArt(family.kinds[0], family.preset) : undefined;
    }
    const base = baseKey(wkey), id = toolOf(wkey);
    if (base === "local_ac7c16fba407" || (base === "img" && (id?.startsWith("i_") || id?.startsWith("u_")))) {
        return local_bbb50c2b524d(id?.split("~")[0]);
    }
    const creation = createTarget(wkey);
    if (creation)
        return toolArt(creation.kind, creation.preset);
    const legacy = LEGACY_KEYS[base];
    if (id?.startsWith(PRESET_REF))
        return legacy ? toolArt(legacy.kind, id.slice(PRESET_REF.length)) : undefined;
    const savedId = base === "workout" ? id?.split("~")[0] : id;
    const source = savedId ? toolKindPreset(savedId) : undefined;
    if (source)
        return toolArt(source.kind, source.preset);
    if (base === "local_31e06f7d89fe" || base === "img" || base === "vid") {
        const local_9561deaa738e = id?.startsWith("m_") ? id.slice(2).split("~")[0] : id?.startsWith("c_") ? id.split("~")[1] : undefined;
        if (local_9561deaa738e) {
            const capability = local_2662dc653521(local_9561deaa738e);
            return capability === "local_31e06f7d89fe" || capability === "image" || capability === "video" ? appArt(`local_9372c470eead:${capability}`) : undefined;
        }
        return base === "local_31e06f7d89fe" && (!id || id.startsWith("c_")) ? appArt("local_31e06f7d89fe") : undefined;
    }
    const local_3e860f41a5ea = Local_9978a4cfcd0d[base];
    if (local_3e860f41a5ea)
        return appArt(`local_3e860f41a5ea:${local_3e860f41a5ea}`);
    return appArt(wkey) ?? appArt(base) ?? (!id && legacy ? toolArt(legacy.kind, legacy.preset) : undefined);
}
