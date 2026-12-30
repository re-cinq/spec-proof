import { describe, expect, it } from "vitest";
import { modelCopyOf } from "./model-copy.js";

const copying = { SPEC_PROOF_MODEL_FROM: "/work/project", SPEC_PROOF_MODEL_TO: "/tmp/copy" };

describe("modelCopyOf", () => {
  it("moves /work/project/specs/check.maude to /tmp/copy/specs/check.maude", () => {
    expect(modelCopyOf("/work/project/specs/check.maude", copying)).toEqual("/tmp/copy/specs/check.maude");
  });

  it("keeps /elsewhere/check.maude when it is outside /work/project", () => {
    expect(modelCopyOf("/elsewhere/check.maude", copying)).toEqual("/elsewhere/check.maude");
  });

  it("keeps /work/project-two/check.maude, which only shares the start of the folder name", () => {
    expect(modelCopyOf("/work/project-two/check.maude", copying)).toEqual("/work/project-two/check.maude");
  });

  it("keeps specs/check.maude when only one of the two variables is set", () => {
    expect(modelCopyOf("specs/check.maude", { SPEC_PROOF_MODEL_FROM: "/work/project" })).toEqual("specs/check.maude");
  });
});
