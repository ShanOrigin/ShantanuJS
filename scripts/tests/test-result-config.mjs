import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../",
);

export const TEST_RESULT_EXTENSION = ".sh.vtest.json";

export const TEST_RESULT_DIR_ENV =
  "SHANTANUJS_TEST_RESULT_DIR";

export const DEFAULT_TEST_RESULT_DIRECTORY = resolve(
  PROJECT_ROOT,
  "tests",
  "test-results",
);

export function resolveTestResultDirectory(explicitDir) {
  if (typeof explicitDir === "string" && explicitDir.trim()) {
    return resolve(explicitDir);
  }

  const envDir = process.env[TEST_RESULT_DIR_ENV];

  if (typeof envDir === "string" && envDir.trim()) {
    return resolve(envDir);
  }

  return DEFAULT_TEST_RESULT_DIRECTORY;
}