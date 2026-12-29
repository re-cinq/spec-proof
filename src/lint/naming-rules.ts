import { operatorsOf, rulesOf, variablesOf, isWord } from "./declarations.js";
import { finding, withoutStrings, type Finding, type MaudeSource, type Statement } from "./parse-maude.js";

const MAX_ARGUMENTS = 5;
const MODULE_NAME = /^[A-Z][A-Z0-9]*(-[A-Z0-9]+)*$/;
const RULE_LABEL = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const OPERATOR_NAME = /^[a-z][A-Za-z0-9]{2,}'*$/;
const VARIABLE_NAME = /^[A-Z][A-Z0-9]{2,}'*$/;

function moduleFindings(statements: Statement[]): Finding[] {
  return statements
    .filter(({ keyword }) => keyword === "fmod" || keyword === "mod")
    .filter(({ module }) => !MODULE_NAME.test(module ?? ""))
    .map((statement) => finding(statement, "module-name", `${statement.module}: name a module in capitals joined by hyphens`));
}

function ruleFindings(statements: Statement[]): Finding[] {
  return rulesOf(statements).flatMap(({ statement, label }) => {
    if (label === null) {
      return [finding(statement, "rule-label", "give the rule a label: a story and a trace name it by that")];
    }

    return RULE_LABEL.test(label) ? [] : [finding(statement, "rule-label", `${label}: write a label in lower case joined by hyphens`)];
  });
}

function operatorFindings(statements: Statement[]): Finding[] {
  return operatorsOf(statements).flatMap(({ statement, name, domain }) => [
    ...(isWord(name) && !OPERATOR_NAME.test(name)
      ? [finding(statement, "operator-name", `${name}: name an operator in camelCase, three letters or more`)]
      : []),
    ...(domain.length > MAX_ARGUMENTS
      ? [finding(statement, "operator-arguments", `${name} takes ${domain.length} arguments; more than ${MAX_ARGUMENTS} cannot be read by position`)]
      : []),
  ]);
}

const uses = (name: string, text: string): boolean =>
  new RegExp(`(?<![A-Za-z0-9'.])${name.replaceAll("'", "\\'")}(?![A-Za-z0-9']|\\.[A-Za-z0-9])`).test(withoutStrings(text));

function variableFindings(statements: Statement[]): Finding[] {
  return variablesOf(statements).flatMap(({ statement, name }) => {
    const readers = statements.filter(
      (other) => other.module === statement.module && other.file === statement.file && !/^vars?$/.test(other.keyword),
    );

    return [
      ...(VARIABLE_NAME.test(name)
        ? []
        : [finding(statement, "variable-name", `${name}: name a variable as a whole word in capitals, three letters or more`)]),
      ...(readers.some((reader) => uses(name, reader.text))
        ? []
        : [finding(statement, "unused-variable", `${name} is declared and never used`)]),
    ];
  });
}

export const namingFindings = ({ statements }: MaudeSource): Finding[] => [
  ...moduleFindings(statements),
  ...ruleFindings(statements),
  ...operatorFindings(statements),
  ...variableFindings(statements),
];
