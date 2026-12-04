"use client";
import { createContext, useContext, useSyncExternalStore } from "react";
import type { SettingsProps } from "./Settings.tsx";
import type { FaceKey, ThemeFace, ThemeSpec } from "./appearance-state.ts";
import type { GlassBackdrop } from "./glass-step.ts";
export type AppearanceMedia = Pick<SettingsProps, 'wallImages' | 'wallError' | 'sounds' | 'soundError' | 'onRemoveImage' | 'onRemoveSound'> & {
    uploadImage: (file: File) => Promise<string | undefined>;
    uploadSound: (file: File) => Promise<string | undefined>;
};
export type AppearanceEnvironment = AppearanceMedia & Pick<SettingsProps, 'theme' | 'themeChoice' | 'themeName' | 'savedThemes' | 'onRemoveTheme'> & {
    faces: Record<FaceKey, ThemeFace>;
    backdrop: GlassBackdrop;
    saveTheme: (theme: ThemeSpec) => void;
};
export const AppearanceMediaContext = createContext<AppearanceMedia | null>(null);
export const useAppearanceMedia = () => useContext(AppearanceMediaContext);
export const AppearanceContext = createContext<AppearanceEnvironment | null>(null);
export const useAppearance = () => useContext(AppearanceContext);
export const BoardCompactTextContext = createContext<boolean>(false);
export const useBoardCompactText = () => useContext(BoardCompactTextContext);
const subscribeDevice = (notify: () => void) => { const query = window.matchMedia('(prefers-color-scheme: dark)'); query.addEventListener('change', notify); return () => query.removeEventListener('change', notify); };
const readDevice = (): FaceKey => window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
export const useDeviceAppearance = () => useSyncExternalStore(subscribeDevice, readDevice, () => 'light' as const);
