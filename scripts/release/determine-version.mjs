import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VALID_RELEASE_TYPES = new Set([
  'beta-patch',
  'beta-minor',
  'beta-major',
  'stable',
]);

const SEMVER_REGEX = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-beta\.(0|[1-9]\d*))?$/;

export function parseVersion(version) {
  if (typeof version !== 'string') {
    throw new Error(`Invalid version: expected string, got ${typeof version}`);
  }
  const trimmed = version.trim();
  const match = SEMVER_REGEX.exec(trimmed);
  if (!match) {
    throw new Error(
      `Malformed version "${version}". Expected X.Y.Z or X.Y.Z-beta.N (e.g. 0.1.0 or 0.1.0-beta.3).`
    );
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    beta: match[4] !== undefined ? Number(match[4]) : null,
  };
}

export function determineNextVersion(currentVersion, releaseType) {
  if (!VALID_RELEASE_TYPES.has(releaseType)) {
    throw new Error(
      `Invalid release type "${releaseType}". Allowed values: ${[...VALID_RELEASE_TYPES].join(', ')}.`
    );
  }

  const parsed = parseVersion(currentVersion);

  switch (releaseType) {
    case 'beta-patch': {
      if (parsed.beta !== null) {
        return `${parsed.major}.${parsed.minor}.${parsed.patch}-beta.${parsed.beta + 1}`;
      }
      return `${parsed.major}.${parsed.minor}.${parsed.patch + 1}-beta.0`;
    }
    case 'beta-minor': {
      return `${parsed.major}.${parsed.minor + 1}.0-beta.0`;
    }
    case 'beta-major': {
      return `${parsed.major + 1}.0.0-beta.0`;
    }
    case 'stable': {
      if (parsed.beta !== null) {
        return `${parsed.major}.${parsed.minor}.${parsed.patch}`;
      }
      return `${parsed.major}.${parsed.minor}.${parsed.patch + 1}`;
    }
  }
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--type' && i + 1 < argv.length) {
      args.type = argv[i + 1];
      i += 1;
    } else if (arg === '--current' && i + 1 < argv.length) {
      args.current = argv[i + 1];
      i += 1;
    } else if (!arg.startsWith('--') && !args.type) {
      args.type = arg;
    } else {
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    }
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.type) {
    throw new Error(
      'Missing release type. Usage: node scripts/release/determine-version.mjs --type <beta-patch|beta-minor|beta-major|stable> [--current <version>]'
    );
  }

  let currentVersion = args.current;
  if (!currentVersion) {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const pkgPath = path.resolve(__dirname, '../../package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    currentVersion = pkg.version;
  }

  const nextVersion = determineNextVersion(currentVersion, args.type);
  process.stdout.write(`${nextVersion}\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n`);
    process.exit(1);
  }
}
