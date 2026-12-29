import { operatorsOf, statementsOf, type Operator } from "./declarations.js";
import { finding, type Finding, type MaudeSource } from "./parse-maude.js";

const VALUE = /^[a-z][A-Za-z0-9]*$/;
const WORD_WITH_DOT = /^[A-Za-z][A-Za-z0-9]*\.[A-Za-z0-9.]*$/;
const IDENTITY = /\bid:\s*(\S+?)\s*(?:[\]\s]|$)/;
const KERNEL_SORT = "Fact";

const isConstructorConstant = ({ domain, attributes }: Operator): boolean => domain.length === 0 && /\bctor\b/.test(attributes);

const identityNamesOf = (operators: Operator[]): Set<string> =>
  new Set(operators.flatMap(({ attributes }) => IDENTITY.exec(attributes)?.[1] ?? []));

function suggestedValue(name: string): string {
  const afterLastDot = name.slice(name.lastIndexOf(".") + 1);

  return afterLastDot === "" ? name : afterLastDot;
}

const isNamedAfterSort = ({ name, range }: Operator): boolean => name === `${range}.${suggestedValue(name)}` && VALUE.test(suggestedValue(name));

export function constantNameFindings(sources: MaudeSource[]): Finding[] {
  const operators = operatorsOf(statementsOf(sources));
  const identities = identityNamesOf(operators);
  const constants = operators.filter(isConstructorConstant);
  const others = operators.filter((operator) => !constants.includes(operator) || operator.range === KERNEL_SORT);

  return [
    ...constants
      .filter(({ name, range }) => range !== KERNEL_SORT && !identities.has(name))
      .filter((constant) => !isNamedAfterSort(constant))
      .map((constant) =>
        finding(
          constant.statement,
          "constant-name",
          `${constant.name}: a constant of sort ${constant.range} is named ${constant.range}.${suggestedValue(constant.name)}`,
        ),
      ),
    ...others
      .filter(({ name }) => WORD_WITH_DOT.test(name))
      .map(({ statement, name }) =>
        finding(statement, "constant-name", `${name}: only a constructor constant carries its sort and a dot in its name`),
      ),
  ];
}
