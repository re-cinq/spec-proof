import { enforce } from "../enforce.js";

/** A term as Maude's meta-level prints it: always a symbol in front and its arguments in square brackets. */
export interface MetaTerm {
  symbol: string;
  args: MetaTerm[];
}

export interface MetaStep {
  state: MetaTerm;
  bindings: Array<{ variable: string; sort: string; value: MetaTerm }>;
}

const ENDS_SYMBOL = /[\s,[\]{}]/;

class Reader {
  private at = 0;

  constructor(private readonly text: string) {}

  private skipSpace(): void {
    while (/\s/.test(this.text[this.at] ?? "")) {
      this.at += 1;
    }
  }

  peek(): string {
    this.skipSpace();

    return this.text[this.at] ?? "";
  }

  take(expected: string): void {
    this.skipSpace();
    enforce(this.text.startsWith(expected, this.at), `expected ${expected} at ${this.at} of the meta-term ${this.text}`);
    this.at += expected.length;
  }

  private quoted(): string {
    const from = this.at;

    this.at += 1;
    while (this.at < this.text.length && this.text[this.at] !== '"') {
      this.at += this.text[this.at] === "\\" ? 2 : 1;
    }
    this.at += 1;

    return this.text.slice(from, this.at);
  }

  symbol(): string {
    this.take("'");
    let symbol = this.text[this.at] === '"' ? this.quoted() : "";

    while (this.at < this.text.length && !ENDS_SYMBOL.test(this.text[this.at] ?? "")) {
      this.at += this.text[this.at] === "`" ? 1 : 0;
      symbol += this.text[this.at] ?? "";
      this.at += 1;
    }

    return symbol;
  }

  term(): MetaTerm {
    const symbol = this.symbol();
    const args: MetaTerm[] = [];

    if (this.text[this.at] === "[") {
      do {
        this.at += 1;
        args.push(this.term());
      } while (this.peek() === ",");
      this.take("]");
    }

    return { symbol, args };
  }

  step(): MetaStep {
    this.take("{");
    const state = this.term();

    this.take(",");
    this.symbol();
    this.take(",");
    const bindings: MetaStep["bindings"] = [];

    while (this.peek() === "'") {
      const [variable = "", sort = ""] = this.symbol().split(":");

      this.take("<-");
      bindings.push({ variable, sort, value: this.term() });
      if (this.peek() === ";") {
        this.take(";");
      }
    }

    return { state, bindings };
  }
}

export const parseMetaTerm = (text: string): MetaTerm => new Reader(text).term();

/** What metaApply answered: the state after the rule and what each variable of the rule stood for; null when the rule cannot fire that way. */
export const parseMetaStep = (text: string): MetaStep | null => (text.trimStart().startsWith("{") ? new Reader(text).step() : null);
