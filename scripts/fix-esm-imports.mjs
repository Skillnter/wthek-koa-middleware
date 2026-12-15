// Adds file extensions to the relative imports in dist/esm (JavaScript and .d.ts).
// dist/esm is "type": "module": Node, and TypeScript with node16/nodenext, require
// "./lib/index.js" where the CommonJS build can write "./lib".
//
// Specifiers are found with the TypeScript parser, not a regular expression, so
// code inside strings and comments (generated snippets, JSDoc usage examples such
// as import { AppModule } from "./app.module") is left as written.
// Build script: every path comes from walking this package's own dist/esm.
/* eslint-disable security/detect-non-literal-fs-filename */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "dist", "esm");

function resolve(dir, spec, declaration) {
  const bare = spec.replace(/\/$/, "");
  if (/\.(js|mjs|cjs|json)$/.test(bare)) return spec;
  const ext = declaration ? ".d.ts" : ".js";
  if (fs.existsSync(path.join(dir, bare + ext))) return `${bare}.js`;
  if (fs.existsSync(path.join(dir, bare, `index${ext}`)))
    return `${bare}/index.js`;
  throw new Error(`fix-esm-imports: cannot resolve "${spec}" from ${dir}`);
}

// The string literals that name a module: import/export ... from "x", import("x"),
// and, in declarations, import("x").Type.
function moduleSpecifiers(source) {
  const found = [];
  const visit = (node) => {
    let literal;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      literal = node.moduleSpecifier;
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword
    ) {
      literal = node.arguments[0];
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument)
    ) {
      literal = node.argument.literal;
    }
    if (literal && ts.isStringLiteral(literal)) found.push(literal);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

function rewrite(file, dir, declaration) {
  const src = fs.readFileSync(file, "utf8");
  const kind = declaration ? ts.ScriptKind.TS : ts.ScriptKind.JS;
  const source = ts.createSourceFile(
    file,
    src,
    ts.ScriptTarget.Latest,
    true,
    kind,
  );
  let out = src;
  // Last first, so earlier positions stay valid.
  for (const literal of moduleSpecifiers(source).reverse()) {
    const spec = literal.text;
    if (!/^\.{1,2}(\/|$)/.test(spec)) continue;
    const fixed = resolve(dir, spec, declaration);
    if (fixed === spec) continue;
    const start = literal.getStart(source) + 1; // after the opening quote
    out = out.slice(0, start) + fixed + out.slice(literal.getEnd() - 1);
  }
  if (out !== src) fs.writeFileSync(file, out);
}

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(file);
      continue;
    }
    const declaration = entry.name.endsWith(".d.ts");
    if (declaration || entry.name.endsWith(".js"))
      rewrite(file, dir, declaration);
  }
}

walk(root);
fs.writeFileSync(
  path.join(root, "package.json"),
  JSON.stringify({ type: "module" }, null, 2) + "\n",
);
