// The checked-in browser module is a deterministic projection of the canonical
// native-demo resolver. CI verifies it; only an explicit --write updates it.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const root = new URL('../', import.meta.url);
const source = new URL('example/src/personaDemo/audienceResolver.ts', root);
const output = new URL('docs/demo/personalized-components/audience-resolver.mjs', root);
const result = ts.transpileModule(readFileSync(source, 'utf8'), {
  fileName: fileURLToPath(source),
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    newLine: ts.NewLineKind.LineFeed,
  },
  reportDiagnostics: true,
});
if (result.diagnostics?.some(d => d.category === ts.DiagnosticCategory.Error)) {
  throw new Error('Canonical audience resolver compilation failed');
}
const expected = '// Generated from example/src/personaDemo/audienceResolver.ts; do not edit.\n' + result.outputText;
if (process.argv.length === 3 && process.argv[2] === '--write') {
  writeFileSync(output, expected);
} else if (process.argv.length !== 2 || readFileSync(output, 'utf8') !== expected) {
  throw new Error('Browser resolver drift; regenerate with node scripts/browser-audience-resolver.mjs --write');
}
console.log('Canonical browser resolver parity verified');
