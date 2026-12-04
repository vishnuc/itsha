"use client";
import { useEffect, useMemo, useState } from "react";
import { currentNamespace, loadWidgets } from "./persist.ts";
import { updateWidget, WIDGET_EVENT, type SettingsTarget } from "./widget-context.tsx";
import { SettingsPanel, type SettingsProps } from "./Settings.tsx";
import { useAppearance, useDeviceAppearance } from "./AppearanceContext.tsx";
import { panelAppearance, panelOwnsFace, patchPanelFace, resolvePanelFace, type PanelAppearanceState, type PanelFace } from "./panel-appearance-state.ts";
import { noRoles, SHIPPED_THEMES, THEME_PRESETS, themeNameFor, type FaceKey } from "./appearance-state.ts";
import { CHROME } from "./icons.ts";
import { WIcon } from "./WIcon.tsx";
import { SHARE_MODES, SHARE_MODE_INFO, OPEN_MEMBERS_EVENT, type ShareMode } from "../../../local/adapters/unit_463180917e0dd516.ts";
import { MODE_ICON } from "../../../local/adapters/unit_befc00792236243c.ts";
import { spaceAccess } from "./space-access.ts";
import { handoffFocus } from "./focus-handoff.ts";
import { freezeThemeTransitions } from "./theme.ts";
export default function PanelAppearance({ target, open = !!target, onClose }: {
    target: SettingsTarget | null;
    open?: boolean;
    onClose: () => void;
}) {
    const [last, setLast] = useState(target);
    if (target && target !== last)
        setLast(target);
    const selected = target ?? last;
    return selected?.widgetId ? <PanelControls key={selected.widgetId} target={selected} open={open} onClose={onClose}/> : null;
}
function PanelControls({ target, open, onClose }: {
    target: SettingsTarget;
    open: boolean;
    onClose: () => void;
}) {
    const environment = useAppearance(), device = useDeviceAppearance();
    const namespace = currentNamespace(), id = target.widgetId!;
    const [panel, setPanel] = useState(() => loadWidgets()[id] ?? {});
    useEffect(() => {
        const read = () => setPanel(loadWidgets()[id] ?? {});
        window.addEventListener(WIDGET_EVENT, read);
        return () => window.removeEventListener(WIDGET_EVENT, read);
    }, [id]);
    const sheetFace = useMemo(() => {
        if (!environment)
            return undefined;
        const own = panelAppearance(panel);
        const faceMode: FaceKey = own.theme === undefined ? environment.theme : own.theme ?? device;
        return { ...resolvePanelFace(own, faceMode, environment.faces[faceMode]), opacity: environment.faces[environment.theme].opacity };
    }, [environment, panel, device]);
    if (!environment)
        return null;
    const appearance = panelAppearance(panel);
    const mode: FaceKey = appearance.theme === undefined ? environment.theme : appearance.theme ?? device;
    const face = resolvePanelFace(appearance, mode, environment.faces[mode]);
    const change = (edit: (current: PanelAppearanceState) => PanelAppearanceState) => {
        if (namespace !== currentNamespace())
            return;
        updateWidget(id, { appearance: edit(panelAppearance(loadWidgets()[id] ?? {})), opacity: undefined, background: undefined }, namespace);
    };
    const patch = (values: PanelFace) => change(current => patchPanelFace(current, mode, values));
    const patchBoth = (values: PanelFace) => change(current => patchPanelFace(patchPanelFace(current, 'light', values), 'dark', values));
    const freezePanel = () => {
        const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id;
        const panelEl = document.querySelector<HTMLElement>(`[data-widget-appearance="${escaped}"],[data-tw-tid="${escaped}"]`)?.closest<HTMLElement>(".ws-appearance,.tw-panel,[data-mobile-pane]");
        freezeThemeTransitions(panelEl);
        const sheetEl = document.querySelector<HTMLElement>(".ms.panel-appearance");
        if (sheetEl)
            freezeThemeTransitions(sheetEl);
    };
    const props: SettingsProps = {
        theme: mode, themeChoice: appearance.theme === undefined ? environment.themeChoice : appearance.theme,
        onTheme: theme => { freezePanel(); change(current => ({ ...current, theme })); },
        wall: face.wall, onWall: wall => patchBoth({ wall }), wallImage: face.wallImage,
        wallImages: environment.wallImages, wallError: environment.wallError,
        onPickImage: wallImage => patchBoth({ wall: 'custom', wallImage }),
        onUploadImage: async (file) => {
            const wallImage = await environment.uploadImage(file);
            if (wallImage)
                patchBoth({ wall: 'custom', wallImage });
        },
        onRemoveImage: environment.onRemoveImage,
        sounds: environment.sounds, sound: appearance.sound ?? null, soundError: environment.soundError,
        onPickSound: sound => change(current => ({ ...current, sound })),
        onUploadSound: async (file) => {
            const sound = await environment.uploadSound(file);
            if (sound)
                change(current => ({ ...current, sound }));
        },
        onRemoveSound: environment.onRemoveSound,
        opacity: face.opacity, onOpacity: opacity => patchBoth({ opacity }),
        themeId: face.themeId, onPreset: themeId => {
            const preset = THEME_PRESETS[themeId];
            if (preset) {
                freezePanel();
                patchBoth({ themeId, hero: preset.hero === '#6d3ee0' ? null : preset.hero, hero2: preset.hero2, roles: noRoles() });
            }
        },
        savedThemes: environment.savedThemes, onRemoveTheme: environment.onRemoveTheme,
        onSaveTheme: name => environment.saveTheme({ name, light: resolvePanelFace(appearance, 'light', environment.faces.light), dark: resolvePanelFace(appearance, 'dark', environment.faces.dark) }),
        onApplyTheme: theme => { freezePanel(); change(current => ({ ...current, light: { ...theme.light, baseTheme: theme.name }, dark: { ...theme.dark, baseTheme: theme.name } })); },
        themeName: panelOwnsFace(appearance) ? themeNameFor({ light: resolvePanelFace(appearance, 'light', environment.faces.light), dark: resolvePanelFace(appearance, 'dark', environment.faces.dark) }, [...SHIPPED_THEMES, ...environment.savedThemes]) : environment.themeName,
        hero: face.hero, hero2: face.hero2, roles: face.roles,
        onRole: (role, value) => patch({ roles: { [role]: value } }),
        radius: face.radius, onRadius: radius => patchBoth({ radius }), font: face.font, onFont: font => patchBoth({ font }),
        fontSize: face.fontSize, onFontSize: fontSize => patchBoth({ fontSize }), weight: face.weight, onWeight: weight => patchBoth({ weight }),
    };
    const share: ShareMode = panel.share ?? 'shared';
    const hasOwn = panel.appearance !== undefined || panel.opacity !== undefined || panel.background !== undefined;
    const canShare = !!target.tool && spaceAccess().access === 'owner';
    const hasMembers = spaceAccess().members.length > 0;
    return <SettingsPanel {...props} scope="panel" face={sheetFace} glassBackdrop={environment.backdrop} open={open} onClose={onClose} afterSize={canShare ? (hasMembers ? "panel-tail-members" : "panel-tail") : "panel-tail-follow"} before={<div className="pa-target"><span className="pa-target-icon"><WIcon d={CHROME.floating}/></span><div><strong>{target.title || 'This panel'}</strong><small>Only this panel · {hasOwn ? 'Custom appearance' : 'Following space'}</small></div></div>} after={<div className="pa-content">
      {canShare && <section className="pa-section">
        <div className="pa-label"><span>Sharing</span><small>{hasMembers ? "Set access for each person" : "Local_e8fab9ecb3f1"}</small></div>
        {hasMembers ? <><button type="button" className="pa-segbtn" onClick={event => { handoffFocus(event.currentTarget.closest<HTMLElement>(".tw"), event.currentTarget.closest<HTMLElement>(".ms.panel-appearance")); onClose(); window.dispatchEvent(new CustomEvent(OPEN_MEMBERS_EVENT, { detail: spaceAccess().spaceId })); }}>Manage in Sharing</button><p className="pa-note">Choose Edit access in Sharing, then select this app and set each person’s access.</p></> : <>
        <div className="pa-seg pa-share" role="radiogroup" aria-label="How this app is shared">
          {SHARE_MODES.map(value => <button key={value} type="button" role="radio" aria-checked={share === value} className={share === value ? 'on' : ''} onClick={() => updateWidget(id, { share: value === 'shared' ? undefined : value }, namespace)}><WIcon d={MODE_ICON[value]}/>{SHARE_MODE_INFO[value].name}</button>)}
        </div><p className="pa-note">{SHARE_MODE_INFO[share].hint}</p></>}
      </section>}
      
      <section className="pa-inherit">
        <span className="pa-inherit-icon" aria-hidden="true"><WIcon d={hasOwn ? "M4 4v6h6M20 20v-6h-6M5.6 15A8 8 0 0 0 19 17M18.4 9A8 8 0 0 0 5 7" : "M5 12l5 5L20 7"}/></span>
        <div><strong>{hasOwn ? 'Custom look' : 'Following space'}</strong><small>{hasOwn ? 'Changes here apply only to this panel.' : 'Change anything above to give this panel its own look.'}</small></div>
        {hasOwn && <button type="button" onClick={event => { handoffFocus(event.currentTarget.closest<HTMLElement>(".ms.panel-appearance"), event.currentTarget); updateWidget(id, { appearance: undefined, opacity: undefined, background: undefined }, namespace); }}>Reset</button>}
      </section>
      <p className="pa-note">Uploaded images, sounds and saved themes are shared with your space library.</p>
    </div>}/>;
}
