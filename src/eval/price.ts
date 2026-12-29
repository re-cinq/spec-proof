/** US dollars per million tokens. */
export interface Price {
  input: number;
  output: number;
  cacheRead: number;
}

export interface TokensUsed {
  fresh: number;
  cached: number;
  written: number;
}

export const costOfTokens = (price: Price, { fresh, cached, written }: TokensUsed): number =>
  (fresh * price.input + cached * price.cacheRead + written * price.output) / 1_000_000;
