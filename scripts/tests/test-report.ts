import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import type { AssertionResult } from "../../tests/testingTool/types.js";
import type {
  FailedTestCase,
  TestResultRecord,
  VerificationResult,
} from "../../tests/test-verification.js";

export type MarkdownReportOptions = {
  /** Absolute or relative destination for the generated Markdown report. */
  outputPath: string;
  /** @default "ShantanuJS Testing Report" */
  title?: string;
  /** Collected test-result records for module breakdown and inventory. */
  records?: TestResultRecord[];
};

/**
 * Write a Markdown representation of an already-computed verification result.
 */
export async function writeMarkdownTestReport(
  result: VerificationResult,
  options: MarkdownReportOptions,
): Promise<void> {
  const markdown = generateMarkdownTestReport(
    result,
    options.title ?? "ShantanuJS Testing Report",
    options.records ?? [],
  );

  await mkdir(dirname(options.outputPath), { recursive: true });
  await writeFile(options.outputPath, markdown, "utf8");
}

export function generateMarkdownTestReport(
  result: VerificationResult,
  title = "ShantanuJS Testing Report",
  records: TestResultRecord[] = [],
): string {
  const generatedAt = new Date().toISOString();
  const lines: string[] = [
    `# ${title}`,
    "",
    `> Generated automatically by the ShantanuJS test verification system at \`${generatedAt}\`.`,
    "",
    "## Executive Summary",
    "",
    "| Metric | Result |",
    "| --- | ---: |",
    `| Total executed cases | ${result.totalTests} |`,
    `| Passed cases | ${result.passedTests} |`,
    `| Failed cases | ${result.failedTests} |`,
    `| Pass percentage | ${result.passRate.toFixed(2)}% |`,
    "| Execution coverage | Unavailable (static inventory not established from result files alone) |",
    `| Required threshold | ${result.threshold}% |`,
    `| Final verification status | ${result.passed ? "PASSED" : "FAILED"} |`,
    "",
  ];

  if (records.length > 0) {
    appendModuleBreakdown(lines, records);
    appendSourceInventory(lines, records);
  }

  lines.push("## Failed Test Cases", "");

  if (result.failures.length === 0) {
    lines.push("No failed test cases.", "");
  } else {
    lines.push(`**${result.failures.length} test case(s) failed.**`, "");

    for (const [index, failure] of result.failures.entries()) {
      appendFailedTestCase(lines, failure, index + 1);
    }
  }

  const failRate = result.totalTests > 0 ? (result.failedTests / result.totalTests) * 100 : 0;

  lines.push(
    "## Final Consolidated Summary",
    "",
    "| Metric | Count | Percentage |",
    "| --- | ---: | ---: |",
    `| Executed test cases | ${result.totalTests} | 100.00% |`,
    `| Passed test cases (of executed) | ${result.passedTests} | ${result.passRate.toFixed(2)}% |`,
    `| Failed test cases (of executed) | ${result.failedTests} | ${failRate.toFixed(2)}% |`,
    "| Execution coverage (of discovered) | N/A | Unavailable |",
    `| Required threshold | — | ${result.threshold}% |`,
    `| Final verification status | — | ${result.passed ? "PASSED" : "FAILED"} |`,
    "",
  );

  return lines.join("\n");
}

function appendFailedTestCase(
  lines: string[],
  failure: FailedTestCase,
  index: number,
): void {
  const status = failure.status;

  lines.push(
    `### ${index}. \`${escapeMarkdown(failure.id)}\``,
    "",
    "#### Test Information",
    "",
    "| Property | Value |",
    "| --- | --- |",
    `| **Test ID** | \`${escapeMarkdown(failure.id)}\` |`,
    `| **File** | \`${escapeMarkdown(failure.file)}\` |`,
    `| **Module** | ${escapeMarkdown(failure.information.module ?? "N/A")} |`,
    `| **Element** | ${escapeMarkdown(failure.information.element ?? "N/A")} |`,
    `| **Test type** | ${escapeMarkdown(failure.information.testType ?? "N/A")} |`,
    `| **Description** | ${escapeMarkdown(failure.information.description ?? "N/A")} |`,
    "",
    "#### Recorded Status",
    "",
    "| Property | Value |",
    "| --- | ---: |",
    `| Recorded result | \`${status?.result ?? "missing"}\` |`,
    `| Passed assertions | ${status?.totalPassedAssertions ?? 0} |`,
    `| Failed assertions | ${status?.totalFailedAssertions ?? 0} |`,
    "",
    "#### Failed Assertions",
    "",
  );

  if (failure.failedAssertions.length === 0) {
    lines.push(
      "> The test case is marked as failed, but no assertion with a mismatching `expectedStatus` and `actualStatus` was recorded.",
      "",
    );
    return;
  }

  for (const [assertionIndex, assertion] of failure.failedAssertions.entries()) {
    appendAssertion(lines, assertion, assertionIndex + 1);
  }

  lines.push("---", "");
}

function appendAssertion(
  lines: string[],
  assertion: AssertionResult,
  index: number,
): void {
  lines.push(
    `##### Assertion ${index}`,
    "",
    "| Property | Value |",
    "| --- | --- |",
    `| Domain | \`${escapeMarkdown(assertion.domain)}\` |`,
    `| Property | \`${escapeMarkdown(assertion.property)}\` |`,
    `| Check type | \`${escapeMarkdown(assertion.checkType ?? "N/A")}\` |`,
    `| Cross-check | \`${escapeMarkdown(assertion.crossCheck ?? "N/A")}\` |`,
    `| Expected status | \`${escapeMarkdown(assertion.expectedStatus)}\` |`,
    `| Actual status | \`${escapeMarkdown(assertion.actualStatus)}\` |`,
  );

  if (assertion.reason !== undefined) {
    lines.push(`| Reason | ${escapeMarkdown(assertion.reason)} |`);
  }
  if (assertion.expected !== undefined) {
    lines.push(`| Expected value | \`${escapeMarkdown(stringifyValue(assertion.expected))}\` |`);
  }
  if (assertion.actual !== undefined) {
    lines.push(`| Actual value | \`${escapeMarkdown(stringifyValue(assertion.actual))}\` |`);
  }
  if (assertion.delta !== undefined) {
    lines.push(`| Delta | \`${escapeMarkdown(assertion.delta)}\` |`);
  }
  if (assertion.tolerance !== undefined) {
    lines.push(`| Tolerance | \`${escapeMarkdown(assertion.tolerance)}\` |`);
  }

  lines.push("");
}

function escapeMarkdown(value: unknown): string {
  return String(value)
    .replaceAll("\\", "\\\\")
    .replaceAll("|", "\\|")
    .replaceAll("\r\n", "<br>")
    .replaceAll("\n", "<br>")
    .replaceAll("\r", "<br>");
}

function stringifyValue(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null) return "null";

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint"
  ) {
    return String(value);
  }

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function appendModuleBreakdown(lines: string[], records: TestResultRecord[]): void {
  const groups = new Map<string, { module: string; testType: string; executed: number; passed: number; failed: number }>();

  for (const record of records) {
    const mod = record.test.information?.module?.trim() || "Unspecified";
    const testType = record.test.information?.testType?.trim() || "Unspecified";
    const key = `${mod}\0${testType}`;
    const entry = groups.get(key) ?? { module: mod, testType, executed: 0, passed: 0, failed: 0 };
    const failedAssertions = record.test.status?.totalFailedAssertions ?? 0;

    entry.executed += 1;
    if (failedAssertions === 0) {
      entry.passed += 1;
    } else {
      entry.failed += 1;
    }
    groups.set(key, entry);
  }

  const sorted = [...groups.values()].sort((a, b) =>
    a.module.localeCompare(b.module) || a.testType.localeCompare(b.testType),
  );

  lines.push(
    "## Module-wise Summary",
    "",
    "| Module | Test Type | Executed | Passed | Failed | Pass Rate | Execution Coverage |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: |",
  );

  for (const row of sorted) {
    const passRate = row.executed > 0 ? ((row.passed / row.executed) * 100).toFixed(2) : "0.00";
    lines.push(
      `| ${escapeMarkdown(row.module)} | ${escapeMarkdown(row.testType)} | ${row.executed} | ${row.passed} | ${row.failed} | ${passRate}% | Unavailable |`,
    );
  }

  lines.push("");
}

function appendSourceInventory(lines: string[], records: TestResultRecord[]): void {
  const byModule = new Map<string, Map<string, TestResultRecord[]>>();

  for (const record of records) {
    const mod = record.test.information?.module?.trim() || "Unspecified";
    let byFile = byModule.get(mod);
    if (!byFile) {
      byFile = new Map();
      byModule.set(mod, byFile);
    }
    const list = byFile.get(record.file) ?? [];
    list.push(record);
    byFile.set(record.file, list);
  }

  lines.push("## Source File and Test Case Inventory", "");

  for (const mod of [...byModule.keys()].sort((a, b) => a.localeCompare(b))) {
    lines.push(`### Module: ${escapeMarkdown(mod)}`, "");
    const byFile = byModule.get(mod)!;

    for (const file of [...byFile.keys()].sort((a, b) => a.localeCompare(b))) {
      lines.push(`#### Source: \`${escapeMarkdown(file)}\``, "");
      lines.push("| Test ID | Test Type | Element | Result | Passed Assertions | Failed Assertions |");
      lines.push("| --- | --- | --- | --- | ---: | ---: |");

      for (const record of byFile.get(file)!) {
        const info = record.test.information;
        const status = record.test.status;
        const failedAssertions = status?.totalFailedAssertions ?? 0;
        const passedAssertions = status?.totalPassedAssertions ?? 0;
        const outcome = failedAssertions === 0 ? "PASS" : "FAIL";

        lines.push(
          `| \`${escapeMarkdown(info?.id ?? "Unspecified")}\` | ${escapeMarkdown(info?.testType ?? "N/A")} | ${escapeMarkdown(info?.element ?? "N/A")} | ${outcome} | ${passedAssertions} | ${failedAssertions} |`,
        );
      }
      lines.push("");
    }
  }
}
