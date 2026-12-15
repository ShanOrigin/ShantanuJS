
import { rm } from "node:fs/promises";
import { relative } from "node:path";

import { resolveTestResultDirectory } from "./test-result-config.mjs";

/**
 * Completely removes the ShantanuJS test-result storage directory.
 *
 * Deletes:
 * - The root test-result directory.
 * - All nested directories.
 * - All serialized test-result files.
 * - All reports and other files stored inside the directory.
 *
 * Does not affect files or directories outside the resolved target directory.
 */
async function cleanTestResultDirectory(): Promise<void> {
  const targetDirectory = resolveTestResultDirectory();

  const displayPath =
    relative(process.cwd(), targetDirectory) || targetDirectory;

  console.log("");
  console.log("Cleaning ShantanuJS test results...");
  console.log(`Target directory: ${displayPath}`);
  console.log("");

  await rm(targetDirectory, {
    recursive: true,
    force: true,
  });

  console.log("Test-result directory successfully removed.");
  console.log(`Removed: ${displayPath}`);
  console.log("");
}

async function main(): Promise<void> {
  await cleanTestResultDirectory();
}

main().catch((error: unknown) => {
  console.error("");
  console.error("TEST RESULT CLEANUP ERROR");
  console.error("=========================");
  console.error(
    error instanceof Error ? error.message : String(error),
  );
  console.error("");

  process.exitCode = 1;
});
