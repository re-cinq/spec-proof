import { statementsOf } from "./declarations.js";
import { finding, where, type Finding, type MaudeSource, type Statement } from "./parse-maude.js";

interface Route {
  request: string;
  method: string;
  segments: string[];
  at: Statement;
}

const ANSWERED = /\banswers(?:To\([^,]+,|\()[^,]+,\s*"([^"]*)"\s*,/g;

const isPlaceholder = (segment: string): boolean => /^\{[^{}]*\}$/.test(segment);

function routesOf(statements: Statement[]): Route[] {
  const first = new Map<string, Route>();

  for (const statement of statements) {
    for (const [, request = ""] of statement.text.matchAll(ANSWERED)) {
      const [method = "", path = ""] = request.split(" ");

      first.set(request, first.get(request) ?? { request, method, segments: path.split("/"), at: statement });
    }
  }

  return [...first.values()];
}

const covers = (wider: Route, route: Route): boolean =>
  wider.method === route.method &&
  wider.segments.length === route.segments.length &&
  wider.segments.every((segment, index) => segment === route.segments[index] || isPlaceholder(segment));

/** The check compares requests as written, so one request spelled two ways is two requests that never conflict. */
export function routeFindings(sources: MaudeSource[]): Finding[] {
  const routes = routesOf(statementsOf(sources));

  return [
    ...routes
      .filter(({ segments }) => segments.length > 2 && segments.at(-1) === "")
      .map(({ request, at }) => finding(at, "route-trailing-slash", `${request} ends with a slash; write it without`)),
    ...routes.flatMap((route, index) => {
      const other = routes.find(
        (candidate, position) => candidate !== route && covers(candidate, route) && (!covers(route, candidate) || position < index),
      );

      return other === undefined
        ? []
        : [
            finding(
              route.at,
              "route-spelling",
              `${route.request} is also written ${other.request} at ${where(other.at)}; write a request one way, or the check never compares the two`,
            ),
          ];
    }),
  ];
}
