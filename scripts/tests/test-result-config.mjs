import { resolve } from "node:path";

/**
 * Shared contract for serialized ShantanuJS test results.
 *
 * Results are persistent so `test:report` and `test:clean` can be run after
 * `npm test` has completed.
 */
export const TEST_RESULT_EXTENSION = ".sh.vtest.json";
export const TEST_RESULT_DIR_ENV = "SHANTANUJS_TEST_RESULT_DIR";
export const DEFAULT_TEST_RESULT_DIRECTORY = resolve("tests", "test-results");

/**
 * Resolve the active result directory.
 *
 * Precedence:
 * 1. Explicit --dir argument.
 * 2. SHANTANUJS_TEST_RESULT_DIR environment variable.
 * 3. tests/test-results.
 */
export function resolveTestResultDirectory(explicitDir) {
  if (typeof explicitDir === "string" && explicitDir.trim().length > 0) {
    return resolve(explicitDir);
  }

  const envDir = process.env[TEST_RESULT_DIR_ENV];
  if (typeof envDir === "string" && envDir.trim().length > 0) {
    return resolve(envDir);
  }

  return DEFAULT_TEST_RESULT_DIRECTORY;
}
