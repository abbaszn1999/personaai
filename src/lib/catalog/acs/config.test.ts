import { afterEach, describe, expect, it } from "vitest";
import { describeAcsSetup } from "./config";

const saved = { shared: process.env.ACS_PROJECT_ID, folder: process.env.ACS_STORES_FOLDER_ID };

afterEach(() => {
  if (saved.shared === undefined) delete process.env.ACS_PROJECT_ID;
  else process.env.ACS_PROJECT_ID = saved.shared;
  if (saved.folder === undefined) delete process.env.ACS_STORES_FOLDER_ID;
  else process.env.ACS_STORES_FOLDER_ID = saved.folder;
});

describe("describeAcsSetup", () => {
  it("says the live site's set-up plainly: every store on its own project, no shared one", () => {
    process.env.ACS_STORES_FOLDER_ID = "154914583340";
    delete process.env.ACS_PROJECT_ID;
    expect(describeAcsSetup()).toBe("each store on its own project; no shared project");
  });

  it("names a shared project still set beside store projects, so it shows in the logs", () => {
    process.env.ACS_STORES_FOLDER_ID = "154914583340";
    process.env.ACS_PROJECT_ID = "old-project";
    expect(describeAcsSetup()).toBe("each store on its own project; shared project old-project still set");
  });

  it("describes dev, where every store uses the one shared project", () => {
    delete process.env.ACS_STORES_FOLDER_ID;
    process.env.ACS_PROJECT_ID = "old-project";
    expect(describeAcsSetup()).toBe("every store on the shared project old-project");
  });
});
