import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

describe('browser audience resolver projection', () => {
  it('is generated from the canonical TypeScript resolver', () => {
    const root = resolve(__dirname, '../../../..');
    expect(() =>
      execFileSync(
        process.execPath,
        ['scripts/browser-audience-resolver.mjs'],
        {
          cwd: root,
        }
      )
    ).not.toThrow();
  });
});
