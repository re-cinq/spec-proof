import { cpSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { enforce } from "../enforce.js";

const PACKAGE = fileURLToPath(new URL("../..", import.meta.url));

/** what a converter reads by paths relative to the folder it works in */
export const CONVERTER_READS = ["kernel", "skills", join("examples", "library")];

/** What any agent is told to convert one spec: the same words whichever tool runs the agent. */
export const instruction = (spec: string): string =>
  `Read skills/convert-spec/SKILL.md and follow it to convert specs/${spec}/spec.md into specs/${spec}/spec.maude and specs/${spec}/check.maude. The command spec-proof is on the path. Work only inside this folder.`;

/** Lays out, in the folder a converter will work in, everything the skill tells it to read. */
export function layOutWorkspace(folder: string): string[] {
  enforce(existsSync(folder), `no such folder: ${folder}`);
  for (const part of CONVERTER_READS) {
    cpSync(join(PACKAGE, part), join(folder, part), { recursive: true });
  }

  return CONVERTER_READS.map((part) => join(folder, part));
}
