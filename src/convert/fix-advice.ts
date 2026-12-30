export interface Findings {
  /** the command that reported them, with its arguments and without --fix */
  command: string;
  /** the same command with --fix, when that would settle some of them */
  fixCommand?: string;
  total: number;
  /** how many of them the fix command settles */
  settledByFix: number;
  /** the section of the skill that says how these findings are settled */
  section: string;
}

/** What an agent is told to fix the findings no command settles: the same words whichever tool runs the agent. */
export const fixInstruction = (command: string, section: string): string =>
  `Read skills/convert-spec/SKILL.md, above all its section "${section}". Then fix everything this command reports: ${command}. Edit the models and never a spec, keep each model saying what its spec says, and run the command again after every edit until it reports nothing to fix. The command spec-proof is on the path. Work only inside this folder.`;

const byCommand = ({ fixCommand, total, settledByFix }: Findings): string[] =>
  fixCommand === undefined || settledByFix === 0
    ? []
    : [`  This command settles what needs no judgement (${settledByFix} of ${total}):`, `    ${fixCommand}`];

const byAgent = ({ command, total, settledByFix, section }: Findings): string[] =>
  settledByFix === total
    ? []
    : [
        settledByFix === 0
          ? "  No command can fix this, because it takes judgement. An agent fixes it with the convert-spec skill:"
          : `  What is left (${total - settledByFix} of ${total}) takes judgement, so no command fixes it. An agent fixes it with the convert-spec skill:`,
        "    1. Lay out what the skill reads, unless skills/, kernel/ and examples/library/ are in this folder already:",
        "         spec-proof workspace .",
        "    2. Give the agent this task:",
        `         ${fixInstruction(command, section)}`,
      ];

/** The lines lint and links print under their findings: what to run, and what to hand to an agent with the skill. */
export const fixAdvice = (findings: Findings): string[] => (findings.total === 0 ? [] : ["", "How to fix this", ...byCommand(findings), ...byAgent(findings)]);
