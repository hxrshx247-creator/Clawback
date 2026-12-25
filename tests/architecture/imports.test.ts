import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const src = path.resolve(import.meta.dirname, '../../src');

/** The module table in section 2 of the contract. Every module may also import itself. */
const allowed: Record<string, readonly string[]> = {
  schemas: [],
  engine: ['schemas'],
  packs: ['schemas'],
  reader: ['schemas'],
  letter: ['schemas'],
  cases: ['schemas', 'engine'],
  learning: ['schemas', 'reader'],
  app: ['schemas', 'engine', 'packs', 'reader', 'letter', 'cases'],
  // Part of the app. Next.js only finds it at the top of the source folder.
  'proxy.ts': [],
};

/** Outside packages allowed in the modules that must stay pure. */
const pureModules: Record<string, readonly string[]> = { schemas: ['zod'], engine: [] };

function specifiersIn(source: string, fileName: string): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    const isDynamic =
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require'));
    if (isDynamic) {
      const [target] = node.arguments;
      found.push(target && ts.isStringLiteralLike(target) ? target.text : '<computed>');
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      found.push(node.argument.getText().slice(1, -1));
    } else if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      found.push(node.moduleSpecifier.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true));
  return found;
}

function problemsIn(relativeFile: string, source: string): string[] {
  const module = relativeFile.split('/')[0] ?? '';
  return specifiersIn(source, relativeFile).flatMap((specifier) => {
    const local = specifier.startsWith('.')
      ? path.posix.join(path.posix.dirname(relativeFile), specifier)
      : specifier.startsWith('@/')
        ? specifier.slice(2)
        : null;
    if (local === null) {
      const packages = pureModules[module];
      return packages && !packages.includes(specifier) ? [`${relativeFile} -> ${specifier}`] : [];
    }
    const target = local.split('/')[0] ?? '';
    const ok = target === module || (allowed[module] ?? []).includes(target);
    return ok ? [] : [`${relativeFile} -> ${specifier}`];
  });
}

const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => /\.tsx?$/.test(file));

describe('module boundaries', () => {
  it('has a row in the table for every module', () => {
    const modules = readdirSync(src, { withFileTypes: true }).map((entry) => entry.name);
    expect(Object.keys(allowed)).toEqual(expect.arrayContaining(modules));
  });

  it('has no import that breaks the table', () => {
    expect(files.length).toBeGreaterThan(5);
    const problems = files.flatMap((file) =>
      problemsIn(file, readFileSync(path.join(src, file), 'utf8')),
    );
    expect(problems).toEqual([]);
  });

  it.each([
    ['engine/a.ts', "import { x } from '@/packs';"],
    ['engine/a.ts', "import { x } from '../reader';"],
    ['engine/a.ts', "import fs from 'node:fs';"],
    ['engine/a.ts', "const x = await import('../cases');"],
    ['reader/a.ts', "export * from '@/engine';"],
    ['app/a.ts', "import type { X } from '@/learning';"],
  ])('catches a forbidden import in %s: %s', (file, source) => {
    expect(problemsIn(file, source)).toHaveLength(1);
  });

  it('keeps the clock and the network out of the engine', () => {
    const engine = path.join(src, 'engine');
    if (!existsSync(engine)) return;
    for (const file of files.filter((name) => name.startsWith('engine/'))) {
      const text = readFileSync(path.join(src, file), 'utf8');
      expect(text, file).not.toMatch(
        /Date\.now|new Date\(\s*\)|\bDate\(\s*\)|\bfetch\(|performance\./,
      );
    }
  });
});
