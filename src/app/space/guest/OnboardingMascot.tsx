"use client";
import type { ReactNode } from "react";
import s from "./welcome-wizard.module.css";
export type MascotPose = "wave" | "point" | "drag" | "cheer";
const artFor = (pose: MascotPose, w: number) => ({ src: `/media/onboarding/mascot-${pose}-v2-anim.webp`, still: `/media/onboarding/mascot-${pose}-v2.webp`, w, h: 400 });
export const MASCOT_SRC: Record<MascotPose, {
    src: string;
    still: string;
    w: number;
    h: number;
}> = {
    wave: artFor("wave", 165), point: artFor("point", 255), drag: artFor("drag", 209), cheer: artFor("cheer", 185),
};
export default function OnboardingMascot({ pose, say, size = "large" }: {
    pose: MascotPose;
    say?: ReactNode;
    size?: "large" | "small";
}) {
    const art = MASCOT_SRC[pose];
    return <figure className={s.mascot} data-pose={pose} data-size={size}>
    
    <picture className={s.mascotArt} key={pose}>
      <source srcSet={art.still} media="(prefers-reduced-motion: reduce)"/>
      <img src={art.src} width={art.w} height={art.h} alt="" draggable={false} decoding="async"/>
    </picture>
    {say && <figcaption className={s.bubble}>{say}</figcaption>}
  </figure>;
}
