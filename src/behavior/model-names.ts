/** A prime cannot be typed in a TypeScript name, so MEMBER' is written and matched as memberPrime. */
export const primesAsWords = (name: string): string => name.replace(/'/g, "Prime");

/** What a parameter is called that stands for a variable of the model. */
export const parameterName = (variable: string): string => primesAsWords(variable.toLowerCase());
