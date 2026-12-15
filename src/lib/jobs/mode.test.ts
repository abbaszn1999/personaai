import { afterEach, describe, expect, it, vi } from "vitest";
import { workflowsTarget } from "./mode";

afterEach(() => vi.unstubAllEnvs());

describe("workflowsTarget", () => {
  it("is off unless asked for", () => {
    vi.stubEnv("BACKGROUND_JOBS", "");
    vi.stubEnv("RENDER_API_KEY", "key");
    vi.stubEnv("BACKGROUND_WORKFLOW", "persona-jobs");
    expect(workflowsTarget()).toBeNull();
  });

  it("falls back to the web servers when a setting is missing, so work is not left undone", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubEnv("BACKGROUND_JOBS", "workflows");
    vi.stubEnv("RENDER_API_KEY", "");
    vi.stubEnv("RENDER_LOCAL_DEV_URL", "");
    vi.stubEnv("BACKGROUND_WORKFLOW", "persona-jobs");
    expect(workflowsTarget()).toBeNull();
    expect(errors).toHaveBeenCalledTimes(1);
    errors.mockRestore();
  });

  it("points at Render", () => {
    vi.stubEnv("BACKGROUND_JOBS", "workflows");
    vi.stubEnv("RENDER_API_KEY", "key");
    vi.stubEnv("RENDER_LOCAL_DEV_URL", "");
    vi.stubEnv("BACKGROUND_WORKFLOW", "persona-jobs");
    expect(workflowsTarget()).toEqual({ baseUrl: "https://api.render.com", apiKey: "key", workflow: "persona-jobs" });
  });
});
