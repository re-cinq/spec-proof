export interface Arc {
  from: number;
  to: number;
  rule: string;
}

/** For every state reached from state 0, the arcs of a shortest way there. */
export function shortestPaths(arcs: Arc[]): Map<number, Arc[]> {
  const paths = new Map<number, Arc[]>([[0, []]]);
  let frontier = [0];

  while (frontier.length > 0) {
    const next: number[] = [];

    frontier.forEach((state) =>
      arcs
        .filter(({ from, to }) => from === state && !paths.has(to))
        .forEach((arc) => {
          if (!paths.has(arc.to)) {
            paths.set(arc.to, [...(paths.get(state) ?? []), arc]);
            next.push(arc.to);
          }
        }),
    );
    frontier = next;
  }

  return paths;
}
