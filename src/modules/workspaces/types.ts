import type { AvatarBackdropId } from "./avatar-backdrops";
import type { ImageEngine } from "./image-engines";

export type WorkspaceStatus = "active" | "draft" | "paused";

export type WorkspaceDisplayMode = "floating" | "fullpage";

export type WorkspaceTheme = "dark" | "light";

/** Persisted branding/embed appearance settings, edited from ws-branding-editor.tsx. */
export interface WorkspaceBranding {
  agentName: string;
  welcomeMessage: string;
  logoUrl: string | null;
  primaryColor: string;
  fontFamily: string;
  borderRadius: string;
  position: string;
  displayMode: WorkspaceDisplayMode;
  /** Overall light/dark tone of the embed preview — applies uniformly across the chat and
   *  avatar panels, instead of each defaulting to its own tone. */
  theme: WorkspaceTheme;
  /** When false, shoppers never see the Image/Live camera switch — photo try-on stays
   *  available. Defaults to true so existing stores keep the control. */
  liveTryOnEnabled: boolean;
  /** Studio plate behind the shopper's avatar. One of the built-in backdrop ids. */
  studioBackdropId: string;
  /** The studio colour each of the shopper's three sign-up avatars is rendered on, in avatar
   *  order (Casual, Shorts & T-shirt, Pants & T-shirt). Applies to avatars created after saving. */
  avatarBackdrops: AvatarBackdropId[];
  /** Which engine renders every avatar and try-on for this store. Labels only: the model behind
   *  each is never shown to merchants or shoppers. */
  imageEngine: ImageEngine;
  /** Line under the agent name in the chat header. */
  statusText: string;
  /** Placeholder inside the chat input. */
  inputPlaceholder: string;
  /** Suggestion chips shown before the shopper's first message. `null` uses Persona's
   *  built-in set; an empty array hides them. */
  quickReplies: string[] | null;
  /** Subtitle on the shopper sign-in screen. */
  signInMessage: string;
  /** Label on the collapsed chat button on phones. */
  launcherLabel: string;
}

export interface Workspace {
  id: string;
  name: string;
  status: WorkspaceStatus;
  /** Opaque public credential a merchant pastes into their widget snippet — resolves to this
   *  workspace's owner without requiring shopper login. Safe to display, not secret-strength. */
  embedToken: string;
  embedEnabled: boolean;
  branding: WorkspaceBranding;
  createdAt: string;
  updatedAt: string;
}
