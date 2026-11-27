import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  AVATAR_BACKDROP_OPTIONS,
  resolveAvatarBackdrops,
  type AvatarBackdropId,
} from "@/modules/workspaces/avatar-backdrops";

/**
 * The studio backdrops an avatar can be rendered on. The image itself is sent to Gemini as the
 * second reference photo, with a prompt telling it to put the person in front of exactly that
 * backdrop. Describing a colour in words was unreliable: it came back beige for magenta and
 * near-white for sage green.
 *
 * Which backdrop each avatar gets is the merchant's choice (`branding.avatarBackdrops`); the first
 * three, in this order, are the defaults. The colours live in src/modules/workspaces/avatar-backdrops.ts.
 *
 * Rendered by scripts/build-avatar-backgrounds.ts. Read with `readFileSync` like the agent skills,
 * so `outputFileTracingIncludes` in next.config.ts has to name them or a standalone build ships
 * without them.
 */
const BACKDROP_NAMES: Record<AvatarBackdropId, string> = {
  magenta: "vivid magenta",
  sage: "sage green",
  "studio-grey": "warm grey photo-studio",
  "powder-blue": "soft powder blue",
  terracotta: "warm terracotta",
};

export interface AvatarBackground {
  id: AvatarBackdropId;
  /** How the prompt names the backdrop. */
  name: string;
  file: string;
}

export const AVATAR_BACKGROUNDS: readonly AvatarBackground[] = AVATAR_BACKDROP_OPTIONS.map((option) => ({
  id: option.id,
  name: BACKDROP_NAMES[option.id],
  file: `${option.id}.jpg`,
}));

export function avatarBackgroundById(id: AvatarBackdropId): AvatarBackground {
  return AVATAR_BACKGROUNDS.find((b) => b.id === id) ?? AVATAR_BACKGROUNDS[0];
}

/** The backdrop for each avatar slot, from the merchant's saved choice (defaults fill any gap). */
export function avatarBackgroundsFor(choice?: readonly unknown[] | null): AvatarBackground[] {
  return resolveAvatarBackdrops(choice).map(avatarBackgroundById);
}

const BACKGROUNDS_DIR = join(process.cwd(), "src", "lib", "try-on", "backgrounds");

const cache = new Map<string, Buffer>();

/** The backdrop's JPEG bytes. Read once per server process. */
export function loadAvatarBackground(background: AvatarBackground): Buffer {
  const cached = cache.get(background.file);
  if (cached) return cached;
  const bytes = readFileSync(join(BACKGROUNDS_DIR, background.file));
  cache.set(background.file, bytes);
  return bytes;
}
