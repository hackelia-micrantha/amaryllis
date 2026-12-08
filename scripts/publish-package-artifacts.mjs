import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { promisify } from 'node:util';
import {
  assertPackedArtifactIdentity,
  validateReleaseArtifactManifest,
} from './package-release-lib.mjs';

const execFileAsync = promisify(execFile);

function parseArgs(argv) {
  const options = { manifest: null, tag: null };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--manifest') {
      options.manifest = argv[++index] ?? null;
    } else if (argument === '--tag') {
      options.tag = argv[++index] ?? null;
    } else {
      throw new Error(`Unknown publish argument: ${argument}`);
    }
  }
  if (!options.manifest) {
    throw new Error('--manifest is required');
  }
  return options;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const manifestPath = resolve(options.manifest);
  const artifactDirectory = dirname(manifestPath);
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const packagesByName = validateReleaseArtifactManifest(manifest);
  // Verify the complete downloaded artifact set before the first registry write.
  const artifacts = [];
  for (const packageName of manifest.publishOrder) {
    const entry = packagesByName[packageName];
    const tarball = resolve(artifactDirectory, entry.filename);
    try {
      const { stdout: packedJson } = await execFileAsync(
        'tar',
        ['-xOf', tarball, 'package/package.json'],
        { maxBuffer: 1024 * 1024 }
      );
      assertPackedArtifactIdentity(entry, JSON.parse(packedJson));
    } catch (error) {
      throw new Error(
        `Artifact prevalidation failed for ${entry.name}@${entry.version}; no packages published`,
        { cause: error }
      );
    }
    artifacts.push({ entry, tarball });
  }

  const published = [];
  for (const { entry, tarball } of artifacts) {
    const args = ['publish', tarball, '--access', 'public'];
    if (options.tag) {
      args.push('--tag', options.tag);
    }

    try {
      await execFileAsync('npm', args, {
        env: process.env,
        maxBuffer: 20 * 1024 * 1024,
      });
      published.push(`${entry.name}@${entry.version}`);
      console.log(`Published ${entry.name}@${entry.version}`);
    } catch (error) {
      const pending = manifest.publishOrder
        .slice(published.length)
        .map((name) => {
          const pkg = packagesByName[name];
          return pkg ? `${pkg.name}@${pkg.version}` : name;
        });
      console.error(
        JSON.stringify(
          {
            failed: `${entry.name}@${entry.version}`,
            published,
            pending,
            recovery:
              'Do not rebuild. Reuse the same preflight artifact set and resume only after confirming registry state.',
          },
          null,
          2
        )
      );
      if (error.stdout) process.stderr.write(error.stdout);
      if (error.stderr) process.stderr.write(error.stderr);
      throw error;
    }
  }
}

await main();
