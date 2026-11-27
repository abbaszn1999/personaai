"use client";

import * as React from "react";
import { Check, Info, RotateCcw } from "lucide-react";
import { AVATAR_STYLE_LABELS } from "@/modules/wearable-agent/constants";
import {
  AVATAR_BACKDROP_OPTIONS,
  DEFAULT_AVATAR_BACKDROPS,
  avatarBackdropOption,
  avatarBackdropStyle,
  resolveAvatarBackdrops,
  type AvatarBackdropId,
} from "@/modules/workspaces/avatar-backdrops";
import { cn } from "@/lib/utils/cn";

interface AvatarBackdropPickerProps {
  value: readonly AvatarBackdropId[] | undefined;
  onChange: (next: AvatarBackdropId[]) => void;
}

/**
 * Picks the studio colour behind each of the three avatars a shopper gets at sign-up. The cards
 * mirror the avatar carousel: one per outfit style, in the same order, each standing on the
 * backdrop it will be rendered on. Choosing a card opens the palette for that avatar.
 */
export function AvatarBackdropPicker({ value, onChange }: AvatarBackdropPickerProps) {
  const backdrops = resolveAvatarBackdrops(value);
  const [activeSlot, setActiveSlot] = React.useState(0);
  const activeLabel = AVATAR_STYLE_LABELS[activeSlot];
  const isDefault = backdrops.every((id, index) => id === DEFAULT_AVATAR_BACKDROPS[index]);

  function choose(id: AvatarBackdropId) {
    const next = [...backdrops];
    next[activeSlot] = id;
    onChange(next);
  }

  return (
    <div className="space-y-3">
      <p className="-mt-1 text-xs text-[var(--color-text-muted)]">
        Every shopper gets three avatars at sign-up. Pick the studio colour each one stands on, for example to
        match the season you&apos;re selling.
      </p>

      {/* The three avatars, each on its backdrop */}
      <div
        role="radiogroup"
        aria-label="Avatar to edit"
        className="grid grid-cols-3 gap-2.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-base)] p-2.5"
      >
        {backdrops.map((id, slot) => {
          const option = avatarBackdropOption(id);
          const active = slot === activeSlot;
          return (
            <button
              key={slot}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`${AVATAR_STYLE_LABELS[slot]} avatar, ${option.label} backdrop`}
              onClick={() => setActiveSlot(slot)}
              className={cn(
                "group relative aspect-[3/4] overflow-hidden rounded-[var(--radius-md)] text-left outline-none",
                "focus-visible:ring-2 focus-visible:ring-[var(--color-brand)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface-base)]",
                active
                  ? "-translate-y-0.5 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)] ring-2 ring-[var(--color-brand)] ring-offset-2 ring-offset-[var(--color-surface-base)]"
                  : "opacity-80 hover:-translate-y-0.5 hover:opacity-100"
              )}
              style={{
                ...avatarBackdropStyle(id),
                transition: "background-color 450ms ease, transform 300ms ease, opacity 300ms ease, box-shadow 300ms ease",
              }}
            >
              <span className="absolute left-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-black/25 px-1.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                {slot + 1}
              </span>
              <AvatarFigure styleIndex={slot} />
              <span className="absolute inset-x-1.5 bottom-1.5 rounded-[var(--radius-sm)] bg-white/80 px-1.5 py-1 shadow-sm backdrop-blur-md">
                <span className="block truncate text-[10px] font-semibold leading-tight text-[#17121d]">
                  {AVATAR_STYLE_LABELS[slot]}
                </span>
                <span className="block truncate text-[9px] leading-tight text-[#17121d]/65">{option.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* The palette for the chosen avatar */}
      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] p-3">
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          <p className="text-xs font-medium text-[var(--color-text-primary)]">
            Backdrop for <span className="text-[var(--color-brand-strong)]">{activeLabel}</span>
          </p>
          {!isDefault && (
            <button
              type="button"
              onClick={() => onChange([...DEFAULT_AVATAR_BACKDROPS])}
              className="flex items-center gap-1 text-[11px] text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text-primary)]"
            >
              <RotateCcw className="h-3 w-3" />
              Original colours
            </button>
          )}
        </div>

        <div
          role="radiogroup"
          aria-label={`Backdrop colour for the ${activeLabel} avatar`}
          className="grid grid-cols-5 gap-1.5"
        >
          {AVATAR_BACKDROP_OPTIONS.map((option) => {
            const selected = backdrops[activeSlot] === option.id;
            const usedBy = backdrops.flatMap((id, slot) => (id === option.id && slot !== activeSlot ? [slot + 1] : []));
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                title={`${option.label}: ${option.season}`}
                onClick={() => choose(option.id)}
                className={cn(
                  "group flex min-w-0 flex-col items-center gap-1.5 rounded-[var(--radius-md)] px-1 py-2 transition-colors",
                  selected ? "bg-[var(--color-brand-light)]" : "hover:bg-[var(--color-surface-base)]"
                )}
              >
                <span
                  className={cn(
                    "relative flex h-9 w-9 items-center justify-center rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)] transition-transform duration-200",
                    selected
                      ? "scale-110 ring-2 ring-[var(--color-brand)] ring-offset-2 ring-offset-[var(--color-surface-card)]"
                      : "group-hover:scale-105"
                  )}
                  style={avatarBackdropStyle(option.id)}
                >
                  {selected && <Check className="h-4 w-4 text-white drop-shadow" />}
                </span>
                <span className="flex h-7 w-full shrink-0 items-center justify-center text-center text-[11px] font-medium leading-[1.1] text-[var(--color-text-primary)]">
                  {option.label}
                </span>
                <span className="w-full text-center text-[10px] leading-tight text-[var(--color-text-muted)]">
                  {option.season}
                </span>
                <span className="flex h-3 items-center gap-0.5">
                  {usedBy.map((n) => (
                    <span
                      key={n}
                      title={`Also on avatar ${n}`}
                      className="flex h-3 w-3 items-center justify-center rounded-full bg-[var(--color-surface-base)] text-[8px] font-semibold text-[var(--color-text-muted)] ring-1 ring-[var(--color-border)]"
                    >
                      {n}
                    </span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="flex items-start gap-1.5 text-xs text-[var(--color-text-muted)]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        New avatars use these colours once you save. Avatars shoppers already made keep theirs.
      </p>
    </div>
  );
}

/* ── Outfit silhouettes, one per avatar style ──────────────────────────── */

const SKIN = "#dcb79c";
const HAIR = "#3a2d27";
const SHOE = "#ffffff";

/** Matches the outfits in image-generation.ts: sweater and trousers, tee and shorts, tee and trousers. */
const OUTFITS = [
  { top: "#ebe3d6", longSleeves: true, bottom: "#5d6e86", shorts: false },
  { top: "#f7f4ef", longSleeves: false, bottom: "#c7b796", shorts: true },
  { top: "#f7f4ef", longSleeves: false, bottom: "#3e4551", shorts: false },
] as const;

function AvatarFigure({ styleIndex }: { styleIndex: number }) {
  const outfit = OUTFITS[styleIndex] ?? OUTFITS[0];

  return (
    <svg
      viewBox="0 0 80 160"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-[17%] mx-auto h-[72%] w-full drop-shadow-[0_2px_3px_rgba(0,0,0,0.18)] transition-transform duration-300 group-hover:scale-[1.03]"
    >
      <ellipse cx="40" cy="152" rx="17" ry="2.6" fill="#000" opacity="0.18" />

      {/* Legs and shoes */}
      {outfit.shorts ? (
        <>
          <rect x="29.5" y="98" width="8.5" height="49" rx="3.5" fill={SKIN} />
          <rect x="42" y="98" width="8.5" height="49" rx="3.5" fill={SKIN} />
          <path d="M26.5 80 H53.5 L55 104 H41.5 L40 92 L38.5 104 H25 Z" fill={outfit.bottom} />
        </>
      ) : (
        <>
          <path d="M26.5 80 H40 L39 147.5 H29 Z" fill={outfit.bottom} />
          <path d="M40 80 H53.5 L51 147.5 H41 Z" fill={outfit.bottom} />
          <path d="M40 86 V140" stroke="#000" strokeOpacity="0.12" strokeWidth="0.8" />
        </>
      )}
      <rect x="27.5" y="145" width="12" height="5.5" rx="2.7" fill={SHOE} />
      <rect x="40.5" y="145" width="12" height="5.5" rx="2.7" fill={SHOE} />

      {/* Arms */}
      <rect x="19" y="40" width="7" height="50" rx="3.5" fill={SKIN} />
      <rect x="54" y="40" width="7" height="50" rx="3.5" fill={SKIN} />
      <circle cx="22.5" cy="91" r="3.6" fill={SKIN} />
      <circle cx="57.5" cy="91" r="3.6" fill={SKIN} />

      {/* Neck, torso, sleeves */}
      <rect x="36.5" y="25" width="7" height="9" rx="2" fill={SKIN} />
      <path
        d={outfit.longSleeves ? "M26 34 Q40 30 54 34 L55.5 86 H24.5 Z" : "M26 34 Q40 30 54 34 L55 83 H25 Z"}
        fill={outfit.top}
      />
      {outfit.longSleeves ? (
        <>
          <rect x="18.5" y="35" width="8.5" height="52" rx="4" fill={outfit.top} />
          <rect x="53" y="35" width="8.5" height="52" rx="4" fill={outfit.top} />
          <path d="M24.5 83 H55.5" stroke="#000" strokeOpacity="0.08" strokeWidth="2" />
        </>
      ) : (
        <>
          <path d="M26 34 Q19.5 35 18.5 42 L18 52 H27.5 Z" fill={outfit.top} />
          <path d="M54 34 Q60.5 35 61.5 42 L62 52 H52.5 Z" fill={outfit.top} />
        </>
      )}
      <path d="M35 32.5 Q40 37 45 32.5" fill="none" stroke="#000" strokeOpacity="0.14" strokeWidth="1" />

      {/* Head */}
      <ellipse cx="40" cy="17.5" rx="8" ry="9.5" fill={SKIN} />
      <path d="M31.8 17 Q31.6 7 40 7 Q48.4 7 48.2 17 Q46.5 11.4 40 11.6 Q33.5 11.4 31.8 17 Z" fill={HAIR} />
    </svg>
  );
}
