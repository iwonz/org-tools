import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

import { analyzeArchitecture } from "./check-architecture.mjs";
import { affectedModules, modules, ownerOf } from "./module-map.mjs";

export function moduleContext(name, files) {
  if (!Object.hasOwn(modules, name)) throw new Error("Unknown module: " + name);
  const { owns, specs, tests } = modules[name];
  const sources = files.filter((file) => ownerOf(file) === name);
  const impact = new Set(sources.flatMap((path) => affectedModules(name, path)));
  return [
    name + " — " + owns,
    "Capabilities",
    ...specs.map((spec) => "  openspec/specs/" + spec + "/spec.md"),
    "Feedback groups",
    ...[...impact].map((key) => "  " + key + " " + modules[key].tags.join(" ")),
    "Focused tests",
    "  just test " + tests.join(" "),
    "Production sources",
    ...sources.map((source) => "  " + source),
  ].join("\n");
}

export function branchCount(file, content) {
  const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest);
  let count = 0;
  function visit(node) {
    if (
      ts.isIfStatement(node) ||
      ts.isConditionalExpression(node) ||
      ts.isCaseClause(node) ||
      ts.isIterationStatement(node, false) ||
      ts.isCatchClause(node)
    )
      count++;
    ts.forEachChild(node, visit);
  }
  visit(source);
  return count;
}

function run([command, name]) {
  if (command === "modules") {
    for (const [key, value] of Object.entries(modules)) console.log(key + " — " + value.owns);
    return;
  }
  if (command === "test-module" && Object.hasOwn(modules, name)) {
    const result = spawnSync("pnpm", ["test:unit", ...modules[name].tests], { stdio: "inherit" });
    process.exitCode = result.status ?? 1;
    return;
  }
  if (command === "context") {
    console.log(moduleContext(name, analyzeArchitecture().files));
    return;
  }
  if (command === "complexity") {
    const { files, edges } = analyzeArchitecture();
    const rows = files.map((file) => ({
      file,
      branches: branchCount(file, readFileSync(file, "utf8")),
      imports: edges.filter((edge) => edge.from === file).length,
    }));
    console.table(rows.sort((a, b) => b.branches - a.branches).slice(0, 20));
    return;
  }
  throw new Error("Unknown command or module: " + [command, name].join(" "));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  run(process.argv.slice(2));
