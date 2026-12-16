import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseVersion } from './determine-version.mjs';

function parseArgs(argv) {
  const args = { skipTagCheck: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--tag' && i + 1 < argv.length) {
      args.tag = argv[i + 1];
      i += 1;
    } else if (arg === '--version' && i + 1 < argv.length) {
      args.version = argv[i + 1];
      i += 1;
    } else if (arg === '--skip-tag-check') {
      args.skipTagCheck = true;
    } else {
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    }
  }
  return args;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = path.resolve(__dirname, '../..');
  const pkgPath = path.join(rootDir, 'package.json');
  const lockPath = path.join(rootDir, 'package-lock.json');

  const pkg = readJson(pkgPath);

  if (pkg.name !== 'shantanujs') {
    throw new Error(`Invalid package name "${pkg.name}". Expected "shantanujs".`);
  }

  parseVersion(pkg.version);

  if (args.version && pkg.version !== args.version) {
    throw new Error(
      `Version mismatch: package.json has "${pkg.version}", expected "${args.version}".`
    );
  }

  if (!pkg.license) {
    throw new Error('Missing "license" in package.json.');
  }

  if (!pkg.repository || typeof pkg.repository !== 'object' || !pkg.repository.url) {
    throw new Error('Missing or invalid "repository.url" in package.json.');
  }

  if (!pkg.publishConfig || pkg.publishConfig.tag !== 'latest') {
    throw new Error('Missing or invalid "publishConfig.tag" in package.json (expected "latest").');
  }

  if (fs.existsSync(lockPath)) {
    const lock = readJson(lockPath);
    if (lock.version !== pkg.version) {
      throw new Error(
        `Version mismatch: package-lock.json root version is "${lock.version}", but package.json is "${pkg.version}".`
      );
    }
    if (lock.packages && lock.packages[''] && lock.packages[''].version !== pkg.version) {
      throw new Error(
        `Version mismatch: package-lock.json packages[""].version is "${lock.packages[''].version}", but package.json is "${pkg.version}".`
      );
    }
  }

  const expectedTag = `v${pkg.version}`;
  const targetTag = args.tag || expectedTag;

  if (!targetTag.startsWith('v')) {
    throw new Error(`Invalid tag format "${targetTag}". Tag must start with "v".`);
  }

  const tagVersion = targetTag.slice(1);
  parseVersion(tagVersion);

  if (targetTag !== expectedTag) {
    throw new Error(
      `Tag "${targetTag}" does not match package.json version "${pkg.version}" (expected "${expectedTag}").`
    );
  }

  if (!args.skipTagCheck) {
    const existingLocal = execFileSync('git', ['tag', '-l', targetTag], {
      cwd: rootDir,
      encoding: 'utf8',
    }).trim();

    if (existingLocal === targetTag) {
      throw new Error(`Conflicting Git tag "${targetTag}" already exists locally.`);
    }
  }

  process.stdout.write(`Release validation passed for ${pkg.name}@${pkg.version} (${targetTag}).\n`);
}

try {
  main();
} catch (err) {
  process.stderr.write(`Validation Error: ${err.message}\n`);
  process.exit(1);
}
