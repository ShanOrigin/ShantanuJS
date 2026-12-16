import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";

import {
  extractTestResults,
  TestResultVerifier,
  type TestResultRecord,
} from "../../tests/test-verification.js";
import type { SaveFileData } from "../../tests/testingTool/types.js";

import {
  TEST_RESULT_EXTENSION,
  resolveTestResultDirectory,
} from "./test-result-config.mjs";
import { writeMarkdownTestReport } from "./test-report.js";

type CliOptions = {
  threshold: number;
  testDirectory: string;
};

/**
 * Finds result files recursively. Missing directories are treated as empty;
 * other filesystem errors are propagated.
 */
async function findTestResultFiles(directory: string): Promise<string[]> {
  let entries;

  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return [];
    }
    throw error;
  }

  const files: string[] = [];

  for (const entry of entries) {
    const entryPath = join(directory, entry.name);

    // Ignore symlinks to avoid traversing outside the selected result folder.
    if (entry.isDirectory()) {
      files.push(...(await findTestResultFiles(entryPath)));
    } else if (entry.isFile() && entry.name.endsWith(TEST_RESULT_EXTENSION)) {
      files.push(entryPath);
    }
  }

  return files;
}

async function readTestResultFile(file: string): Promise<SaveFileData> {
  const content = await readFile(file, "utf8");

  try {
    return JSON.parse(content) as SaveFileData;
  } catch (error) {
    throw new Error(`Invalid JSON in test result file:\n${file}`, {
      cause: error,
    });
  }
}

async function collectTestResults(
  directory: string,
): Promise<TestResultRecord[]> {
  const files = await findTestResultFiles(directory);
  const records: TestResultRecord[] = [];

  for (const file of files) {
    const data = await readTestResultFile(file);
    records.push(...extractTestResults(relative(process.cwd(), file), data));
  }

  return records;
}

function parseCliArgs(argv: string[]): CliOptions {
  let thresholdArgument: string | undefined;
  let directoryArgument: string | undefined;

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];

    if (argument === "--dir") {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) {
        throw new Error('Missing directory after "--dir".');
      }
      directoryArgument = value;
      index += 1;
      continue;
    }

    if (argument.startsWith("--dir=")) {
      const value = argument.slice("--dir=".length);
      if (!value.trim()) {
        throw new Error('Missing directory in "--dir=...".');
      }
      directoryArgument = value;
      continue;
    }

    if (argument === "--threshold") {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) {
        throw new Error('Missing percentage after "--threshold".');
      }
      thresholdArgument = value;
      index += 1;
      continue;
    }

    if (argument.startsWith("--threshold=")) {
      thresholdArgument = argument.slice("--threshold=".length);
      continue;
    }

    if (!argument.startsWith("--")) {
      // Backward-compatible positional threshold, e.g. `test:report -- 90`.
      if (thresholdArgument === undefined && /^\d+(?:\.\d+)?$/.test(argument)) {
        thresholdArgument = argument;
      } else if (directoryArgument === undefined) {
        // Also accept a positional directory for convenience.
        directoryArgument = argument;
      } else {
        throw new Error(`Unexpected argument: "${argument}".`);
      }
    } else {
      throw new Error(`Unknown option: "${argument}".`);
    }
  }

  const threshold =
    thresholdArgument === undefined ? 100 : Number(thresholdArgument);

  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100) {
    throw new Error(
      `Invalid threshold "${thresholdArgument}". Threshold must be between 0 and 100.`,
    );
  }

  return {
    threshold,
    testDirectory: resolveTestResultDirectory(directoryArgument),
  };
}

async function main(): Promise<void> {
  const { threshold, testDirectory } = parseCliArgs(process.argv.slice(2));

  console.log("");
  console.log("Collecting ShantanuJS test results...");
  console.log(
    `Test directory: ${relative(process.cwd(), testDirectory) || testDirectory}`,
  );
  console.log(`Threshold     : ${threshold}%`);
  console.log("");

  const resultFiles = await findTestResultFiles(testDirectory);

  if (resultFiles.length === 0) {
    throw new Error(
      `No "${TEST_RESULT_EXTENSION}" files were found in "${testDirectory}".\n` +
        "Run `npm test` first, or provide the correct directory with `--dir <path>`.",
    );
  }

  const records = await collectTestResults(testDirectory);

  if (records.length === 0) {
    throw new Error(
      `Found ${resultFiles.length} result file(s), but they contained no test cases.`,
    );
  }

  console.log(
    `Collected ${records.length} test case(s) from ${resultFiles.length} file(s).`,
  );

  const verifier = new TestResultVerifier(threshold);
  const result = verifier.verifyAll(records);

  console.log(verifier.formatReport(result));

  const now = new Date();
  const date = [
    String(now.getDate()).padStart(2, "0"),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getFullYear()).slice(-2),
  ].join("-");
  const time = [
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0"),
    String(now.getSeconds()).padStart(2, "0"),
  ].join("-");

  await writeMarkdownTestReport(result, {
    outputPath: `tests/reports/test-report-${date}-${time}.md`,
    records,
  });

  process.exitCode = result.passed ? 0 : 1;
}

main().catch((error: unknown) => {
  console.error("");
  console.error("TEST VERIFICATION ERROR");
  console.error("=======================");
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
