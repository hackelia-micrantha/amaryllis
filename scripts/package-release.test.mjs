import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, delimiter, join } from 'node:path';
import test from 'node:test';
import {
  assertInternalDependencyCompatibility,
  assertPackedArtifactIdentity,
  assertRuntimeImportsDeclared,
  materializePublishedManifest,
  publishOrder,
  satisfiesSimpleRange,
  validateReleaseArtifactManifest,
} from './package-release-lib.mjs';

function workflowJobBlock(source, name) {
  const marker = `  ${name}:`;
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `missing ${name} job`);
  const rest = source.slice(start + marker.length);
  const nextMatch = rest.match(/\n  [A-Za-z0-9_-]+:\n/);
  const end = nextMatch ? start + marker.length + nextMatch.index : source.length;
  return source.slice(start, end);
}

test('materializes workspace star dependency to the exact released version', () => {
  const manifest = materializePublishedManifest(
    {
      name: '@micrantha/react-native-amaryllis',
      version: '0.1.7',
      workspaces: ['packages/*'],
      dependencies: {
        '@micrantha/amaryllis': 'workspace:*',
      },
    },
    {
      '@micrantha/amaryllis': '0.1.0',
      '@micrantha/react-native-amaryllis': '0.1.7',
    }
  );

  assert.equal(manifest.version, '0.1.7');
  assert.equal(manifest.dependencies['@micrantha/amaryllis'], '0.1.0');
  assert.equal('workspaces' in manifest, false);
});

test('materializes canary workspace dependency to the matching canary artifact', () => {
  const manifest = materializePublishedManifest(
    {
      name: '@micrantha/react-native-amaryllis',
      version: '0.1.7',
      dependencies: {
        '@micrantha/amaryllis': 'workspace:*',
      },
    },
    {
      '@micrantha/amaryllis': '0.1.0-canary.12.abcdef0',
      '@micrantha/react-native-amaryllis': '0.1.7-canary.12.abcdef0',
    }
  );

  assert.equal(
    manifest.dependencies['@micrantha/amaryllis'],
    '0.1.0-canary.12.abcdef0'
  );
});

test('fails when a workspace dependency is not part of the release', () => {
  assert.throws(
    () =>
      materializePublishedManifest(
        {
          name: '@micrantha/react-native-amaryllis',
          version: '0.1.7',
          dependencies: { '@micrantha/missing': 'workspace:*' },
        },
        { '@micrantha/react-native-amaryllis': '0.1.7' }
      ),
    /unpublished workspace dependency/
  );
});

test('fails when built output imports an undeclared runtime package', () => {
  assert.throws(
    () =>
      assertRuntimeImportsDeclared(
        {
          name: '@micrantha/react-native-amaryllis',
          dependencies: { '@micrantha/amaryllis': '0.1.0' },
          peerDependencies: { react: '*' },
        },
        [
          "import React from 'react'; import { x } from '@micrantha/amaryllis'; import { Observable } from 'rxjs';",
        ]
      ),
    /undeclared runtime packages: rxjs/
  );
});

test('accepts declared subpath and node builtin imports', () => {
  assert.doesNotThrow(() =>
    assertRuntimeImportsDeclared(
      {
        name: '@micrantha/react-native-amaryllis',
        dependencies: { '@micrantha/amaryllis': '0.1.0' },
      },
      [
        "const fs = require('node:fs'); export * from '@micrantha/amaryllis/context';",
      ]
    )
  );
});

test('fails an incompatible internal package version relationship', () => {
  assert.throws(
    () =>
      assertInternalDependencyCompatibility({
        '@micrantha/amaryllis': {
          name: '@micrantha/amaryllis',
          version: '0.1.0',
        },
        '@micrantha/react-native-amaryllis': {
          name: '@micrantha/react-native-amaryllis',
          version: '0.1.7',
          dependencies: { '@micrantha/amaryllis': '^0.2.0' },
        },
      }),
    /but the release contains 0.1.0/
  );
});

test('implements the release ranges used by staged package manifests', () => {
  assert.equal(satisfiesSimpleRange('1.3.0', '^1.2.0'), true);
  assert.equal(satisfiesSimpleRange('2.0.0', '^1.2.0'), false);
  assert.equal(satisfiesSimpleRange('0.1.5', '^0.1.0'), true);
  assert.equal(satisfiesSimpleRange('0.2.0', '^0.1.0'), false);
  assert.equal(satisfiesSimpleRange('1.2.9', '~1.2.0'), true);
  assert.equal(satisfiesSimpleRange('1.3.0', '~1.2.0'), false);
  assert.equal(
    satisfiesSimpleRange('0.1.0-canary.1', '^0.1.0'),
    false
  );
});

test('release artifact publisher accepts only the expected package DAG and flat files', () => {
  const packages = [
    {
      name: '@micrantha/amaryllis',
      version: '0.1.0',
      filename: 'micrantha-amaryllis-0.1.0.tgz',
    },
    {
      name: '@micrantha/react-native-amaryllis',
      version: '0.1.7',
      filename: 'micrantha-react-native-amaryllis-0.1.7.tgz',
    },
    {
      name: '@micrantha/amaryllis-components',
      version: '0.1.0',
      filename: 'micrantha-amaryllis-components-0.1.0.tgz',
    },
  ];
  const manifest = {
    schemaVersion: 1,
    publishOrder: [...publishOrder],
    packages,
  };
  assert.deepEqual(
    Object.keys(validateReleaseArtifactManifest(manifest)),
    [...publishOrder]
  );
  assert.throws(
    () =>
      validateReleaseArtifactManifest({
        ...manifest,
        publishOrder: [...publishOrder].reverse(),
      }),
    /Unexpected release artifact manifest/
  );
  assert.throws(
    () =>
      validateReleaseArtifactManifest({
        ...manifest,
        packages: [
          { ...packages[0], filename: '../outside.tgz' },
          ...packages.slice(1),
        ],
      }),
    /Invalid package release artifact entry/
  );
  assert.throws(
    () =>
      validateReleaseArtifactManifest({
        ...manifest,
        packages: [packages[0], packages[1], packages[0]],
      }),
    /Invalid package release artifact entry/
  );
  assert.doesNotThrow(() =>
    assertPackedArtifactIdentity(packages[0], {
      name: packages[0].name,
      version: packages[0].version,
    })
  );
  assert.throws(
    () =>
      assertPackedArtifactIdentity(packages[0], {
        name: packages[0].name,
        version: '9.0.0',
      }),
    /Packed release artifact identity mismatch/
  );

  const publisher = readFileSync('scripts/publish-package-artifacts.mjs', 'utf8');
  assert.match(publisher, /execFileAsync\(\s*'tar'/);
  assert.ok(
    publisher.indexOf('assertPackedArtifactIdentity(entry,') <
      publisher.indexOf("await execFileAsync('npm'")
  );
  assert.ok(
    publisher.indexOf('artifacts.push({ entry, tarball })') <
      publisher.indexOf("await execFileAsync('npm'")
  );
});

test('release workflows reserve OIDC authority for hosted publication', () => {
  for (const path of [
    '.github/workflows/publish.yml',
    '.github/workflows/canary-publish.yml',
  ]) {
    const source = readFileSync(path, 'utf8');
    const preflight = workflowJobBlock(source, 'preflight');
    const publish = workflowJobBlock(source, 'publish');

    assert.match(source, /^permissions: \{\}$/m, `${path} must default to no token permissions`);
    assert.match(preflight, /runs-on: runner-amaryllis/);
    assert.match(preflight, /actions: read/);
    assert.match(preflight, /contents: read/);
    assert.doesNotMatch(preflight, /id-token:\s*write/);
    assert.doesNotMatch(preflight, /npm publish/);

    assert.match(publish, /runs-on: ubuntu-latest/);
    assert.match(publish, /id-token: write/);
    assert.match(publish, /actions\/setup-node@[0-9a-f]{40} # v7/);
    assert.match(publish, /package-manager-cache: false/);
    assert.match(publish, /actions\/download-artifact@[0-9a-f]{40} # v7/);
    assert.match(publish, /scripts\/publish-package-artifacts\.mjs/);
  }
});

test('canary publication is restricted to main push and exact-commit release gates', () => {
  const source = readFileSync('.github/workflows/canary-publish.yml', 'utf8');
  const preflight = workflowJobBlock(source, 'preflight');
  const publish = workflowJobBlock(source, 'publish');

  assert.match(source, /^on:\s*\n  push:\s*\n    branches:\s*\n      - main\s*$/m);
  assert.doesNotMatch(source, /^  workflow_dispatch:\s*$/m);
  assert.match(preflight, /name: Wait for required workflows/);
  assert.match(preflight, /REQUIRED_WORKFLOWS: .*Dependency Audit.*Security - CodeQL/);
  assert.ok(preflight.includes('TARGET_SHA: ${{ github.sha }}'));
  assert.match(publish, /needs: preflight/);
});

test('production release gates the checked-out tagged commit inside the project toolchain', () => {
  const source = readFileSync('.github/workflows/publish.yml', 'utf8');
  const preflight = workflowJobBlock(source, 'preflight');
  const setupIndex = preflight.indexOf('uses: ./.github/actions/setup');
  const tagValidationIndex = preflight.indexOf(
    'node scripts/validate-release-tag.mjs'
  );

  assert.notEqual(setupIndex, -1, 'production preflight must activate the project toolchain');
  assert.notEqual(tagValidationIndex, -1, 'production preflight must validate the release tag');
  assert.ok(
    setupIndex < tagValidationIndex,
    'release tag validation must not rely on ambient runner Node'
  );
  assert.match(preflight, /sha=\$\(git rev-parse HEAD\)/);
  assert.match(preflight, /TARGET_SHA: \$\{\{ steps\.target\.outputs\.sha \}\}/);
  assert.doesNotMatch(preflight, /TARGET_SHA: \$\{\{ github\.sha \}\}/);
  const tagValidation = preflight.slice(
    preflight.indexOf('      - name: Validate release tag'),
    preflight.indexOf('      - name: Wait for required workflows')
  );
  assert.ok(tagValidation.includes('TAG_NAME: ${{ github.ref_name }}'));
  assert.ok(
    tagValidation.includes('run: node scripts/validate-release-tag.mjs "$TAG_NAME"')
  );
  assert.doesNotMatch(tagValidation, /run:.*\$\{\{/);
});

test('publisher validates the complete set before the first registry write', () => {
  const temp = mkdtempSync(join(tmpdir(), 'amaryllis-publisher-test-'));
  try {
    const bin = join(temp, 'bin');
    mkdirSync(bin);
    const npmLog = join(temp, 'npm-calls.jsonl');
    writeFileSync(
      join(bin, 'npm'),
      [
        '#!/usr/bin/env node',
        "require('node:fs').appendFileSync(",
        "  process.env.PUBLISH_LOG, JSON.stringify(process.argv.slice(2)) + '\\n'",
        ');',
        '',
      ].join('\n'),
      { mode: 0o755 }
    );

    const entries = [
      { name: '@micrantha/amaryllis', version: '0.1.0', filename: 'core.tgz' },
      {
        name: '@micrantha/react-native-amaryllis',
        version: '0.1.7',
        filename: 'root.tgz',
      },
      {
        name: '@micrantha/amaryllis-components',
        version: '0.1.0',
        filename: 'components.tgz',
      },
    ];
    const pack = (entry, version) => {
      const stage = join(temp, entry.filename + '-stage');
      mkdirSync(join(stage, 'package'), { recursive: true });
      writeFileSync(
        join(stage, 'package', 'package.json'),
        JSON.stringify({ name: entry.name, version })
      );
      execFileSync('tar', ['-czf', join(temp, entry.filename), '-C', stage, 'package']);
    };
    for (const [index, entry] of entries.entries()) {
      pack(entry, index === 2 ? '9.9.9' : entry.version);
    }
    const manifestPath = join(temp, 'package-release.json');
    writeFileSync(
      manifestPath,
      JSON.stringify({ schemaVersion: 1, publishOrder: [...publishOrder], packages: entries })
    );
    const env = {
      ...process.env,
      PATH: `${bin}${delimiter}${process.env.PATH ?? ''}`,
      PUBLISH_LOG: npmLog,
    };
    const run = () =>
      execFileSync(
        process.execPath,
        ['scripts/publish-package-artifacts.mjs', '--manifest', manifestPath],
        { env, stdio: 'pipe' }
      );

    assert.throws(run, /Command failed/);
    assert.equal(existsSync(npmLog), false, 'no npm writes before all tarballs pass');

    pack(entries[2], entries[2].version);
    run();
    const published = readFileSync(npmLog, 'utf8')
      .trim()
      .split('\n')
      .map((line) => basename(JSON.parse(line)[1]));
    assert.deepEqual(published, entries.map((entry) => entry.filename));
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test('canary publication serializes without cancelling in-flight npm writes', () => {
  const source = readFileSync('.github/workflows/canary-publish.yml', 'utf8');
  assert.match(source, /concurrency:\s*\n  group: canary-publish\s*\n  cancel-in-progress: false/);
});
