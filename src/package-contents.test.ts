import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ROOT = new URL("..", import.meta.url);
const shipped = (JSON.parse(readFileSync(new URL("package.json", ROOT), "utf8")) as { files: string[] }).files.filter((entry) => !entry.includes("dist"));
const copied = [...readFileSync(new URL("Dockerfile", ROOT), "utf8").matchAll(/^COPY (?!--from)(\S+) \.\/\S+$/gm)].map(([, source]) => source);

describe("the image", () => {
  it("copies kernel, skills, agents and examples/library, every folder the npm package ships beside the command", () => {
    expect(shipped).toEqual(["kernel", "skills", "examples/library", "agents"]);
    expect(copied).toEqual(expect.arrayContaining(shipped));
  });
});
