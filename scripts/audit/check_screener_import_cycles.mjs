// Detect cycles in actual local TypeScript import/re-export graphs, not comments.
import { parse } from "@babel/parser";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const project = fileURLToPath(new URL("../../", import.meta.url));
const root = path.join("src", "screener");
const files = readdirSync(path.join(project, root), { recursive: true })
  .filter((name) => name.endsWith(".ts") && !name.endsWith(".d.ts"))
  .map((name) => path.join(root, name))
  .sort();
const known = new Set(files);
const graphs = { runtime: new Map(), all: new Map() };
function target(file, source) {
  if (typeof source !== "string" || !source.startsWith(".")) return undefined;
  const base = path.normalize(path.join(path.dirname(file), source));
  return [
    base,
    base.replace(/\.js$/, ".ts"),
    base + ".ts",
    path.join(base, "index.ts"),
  ].find((f) => known.has(f));
}

for (const file of files) {
  const ast = parse(readFileSync(path.join(project, file), "utf8"), {
    sourceType: "module",
    plugins: ["typescript"],
    createImportExpressions: true,
  });
  const runtime = new Set(),
    all = new Set();
  function edge(source, typeOnly) {
    const dependency = target(file, source);
    if (dependency) {
      all.add(dependency);
      if (!typeOnly) runtime.add(dependency);
    }
  }
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (
      [
        "ImportDeclaration",
        "ExportNamedDeclaration",
        "ExportAllDeclaration",
      ].includes(node.type)
    ) {
      const specs = node.specifiers ?? [];
      edge(
        node.source?.value,
        node.importKind === "type" ||
          node.exportKind === "type" ||
          (specs.length > 0 &&
            specs.every(
              (x) => x.importKind === "type" || x.exportKind === "type",
            )),
      );
    } else if (
      node.type === "ImportExpression" &&
      node.source?.type === "StringLiteral"
    ) {
      edge(node.source.value, false);
    } else if (node.type === "TSImportType") {
      edge(node.argument?.value ?? node.source?.value, true);
    }
    for (const [key, value] of Object.entries(node)) {
      if (["loc", "start", "end", "extra", "comments", "tokens"].includes(key))
        continue;
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === "object") visit(value);
    }
  }
  visit(ast.program);
  graphs.runtime.set(file, [...runtime]);
  graphs.all.set(file, [...all]);
}

// Tarjan strongly-connected components, including a self-import.
function cycles(graph) {
  const seen = new Map(),
    low = new Map(),
    stack = [],
    active = new Set(),
    found = [];
  let next = 0;
  function dfs(vertex) {
    seen.set(vertex, next);
    low.set(vertex, next++);
    stack.push(vertex);
    active.add(vertex);
    for (const dependency of graph.get(vertex) ?? []) {
      if (!seen.has(dependency)) {
        dfs(dependency);
        low.set(vertex, Math.min(low.get(vertex), low.get(dependency)));
      } else if (active.has(dependency))
        low.set(vertex, Math.min(low.get(vertex), seen.get(dependency)));
    }
    if (low.get(vertex) !== seen.get(vertex)) return;
    const component = [];
    let item;
    do {
      item = stack.pop();
      active.delete(item);
      component.push(item);
    } while (item !== vertex);
    if (component.length > 1 || (graph.get(vertex) ?? []).includes(vertex))
      found.push(component.sort());
  }
  for (const v of graph.keys()) if (!seen.has(v)) dfs(v);
  return found;
}
const report = {
  files: files.length,
  graphs: Object.fromEntries(
    Object.entries(graphs).map(([name, graph]) => [
      name,
      {
        edges: [...graph.values()].reduce((sum, list) => sum + list.length, 0),
        cycles: cycles(graph),
      },
    ]),
  ),
};
console.log(JSON.stringify(report, null, 2));
if (Object.values(report.graphs).some((graph) => graph.cycles.length))
  process.exitCode = 1;
