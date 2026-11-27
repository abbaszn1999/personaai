"use client";

import * as React from "react";
import { Check, Gem, Info, Zap } from "lucide-react";
import { IMAGE_ENGINE_OPTIONS, resolveImageEngine, type ImageEngine } from "@/modules/workspaces/image-engines";
import { cn } from "@/lib/utils/cn";

const ICONS: Record<ImageEngine, typeof Gem> = { studio: Gem, fast: Zap };

interface ImageEnginePickerProps {
  value: ImageEngine | undefined;
  onChange: (next: ImageEngine) => void;
}

/**
 * Chooses the engine that renders every avatar and try-on for the store. The cards describe each
 * engine by what shoppers notice (speed, detail), never by the model behind it.
 */
export function ImageEnginePicker({ value, onChange }: ImageEnginePickerProps) {
  const selected = resolveImageEngine(value);

  return (
    <div className="space-y-3">
      <p className="-mt-1 text-xs text-[var(--color-text-muted)]">
        One engine draws every avatar and try-on your shoppers see. Switch any time.
      </p>

      <div role="radiogroup" aria-label="Image engine" className="grid grid-cols-2 gap-2.5">
        {IMAGE_ENGINE_OPTIONS.map((option) => {
          const active = option.id === selected;
          const Icon = ICONS[option.id];
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.id)}
              className={cn(
                "group relative flex flex-col gap-3 overflow-hidden rounded-[var(--radius-lg)] border-2 p-3 text-left transition-all duration-200",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface-card)]",
                active
                  ? "border-[var(--color-brand)] bg-[var(--color-brand-light)] shadow-[0_8px_20px_-12px_var(--color-brand)]"
                  : "border-[var(--color-border)] hover:-translate-y-0.5 hover:border-[var(--color-border-strong)]"
              )}
            >
              {/* Soft glow in the corner of the chosen card */}
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[var(--color-brand)] blur-2xl transition-opacity duration-300",
                  active ? "opacity-20" : "opacity-0"
                )}
              />

              <div className="flex items-start justify-between gap-2">
                <span
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] transition-colors",
                    active
                      ? "bg-[var(--color-brand)] text-[var(--color-brand-contrast)]"
                      : "bg-[var(--color-surface-base)] text-[var(--color-text-secondary)]"
                  )}
                >
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full border transition-all",
                    active
                      ? "border-[var(--color-brand)] bg-[var(--color-brand)]"
                      : "border-[var(--color-border-strong)] bg-transparent"
                  )}
                >
                  {active && <Check className="h-3 w-3 text-[var(--color-brand-contrast)]" />}
                </span>
              </div>

              <div>
                <p className="text-sm font-semibold text-[var(--color-text-primary)]">{option.label}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-[var(--color-text-muted)]">{option.tagline}</p>
              </div>

              <div className="space-y-1.5">
                <Meter label="Speed" value={option.speed} active={active} />
                <Meter label="Detail" value={option.detail} active={active} />
              </div>

              <ul className="space-y-1 border-t border-[var(--color-border)] pt-2.5">
                {option.points.map((point) => (
                  <li key={point} className="flex items-start gap-1.5 text-[11px] leading-snug text-[var(--color-text-secondary)]">
                    <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-[var(--color-brand)]" />
                    {point}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      <p className="flex items-start gap-1.5 text-xs text-[var(--color-text-muted)]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Each render uses credits at its actual cost, which can differ a little between engines.
      </p>
    </div>
  );
}

function Meter({ label, value, active }: { label: string; value: number; active: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-9 shrink-0 text-[10px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">{label}</span>
      <span className="flex flex-1 gap-1" aria-label={`${label} ${value} of 3`}>
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors duration-300",
              step <= value
                ? active
                  ? "bg-[var(--color-brand)]"
                  : "bg-[var(--color-text-muted)]/60"
                : "bg-[var(--color-border)]"
            )}
          />
        ))}
      </span>
    </div>
  );
}
