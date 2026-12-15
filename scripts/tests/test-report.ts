import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import type { AssertionResult } from "../../tests/testingTool/types.js";
import type {
  FailedTestCase,
  VerificationResult,
} from "../../tests/test-verification.js";

export type MarkdownReportOptions = {
  /** Absolute or relative destination for the generated Markdown report. */
  outputPath: string;
  /** @default "ShantanuJS Testing Report" */
  title?: string;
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
  );

  await mkdir(dirname(options.outputPath), { recursive: true });
  await writeFile(options.outputPath, markdown, "utf8");
}

export function generateMarkdownTestReport(
  result: VerificationResult,
  title = "ShantanuJS Testing Report",
): string {
  const lines: string[] = [
    `# ${title}`,
    "",
    "> Generated automatically by the ShantanuJS test verification system.",
    "",
    "## Test Summary",
    "",
    "| Metric | Result |",
    "| --- | ---: |",
    `| Total test cases | ${result.totalTests} |`,
    `| Passed test cases | ${result.passedTests} |`,
    `| Failed test cases | ${result.failedTests} |`,
    `| Pass percentage | ${result.passRate.toFixed(2)}% |`,
    `| Required threshold | ${result.threshold}% |`,
    `| Verification | ${result.passed ? "✅ PASSED" : "❌ FAILED"} |`,
    "",
    "## Failed Test Cases",
    "",
  ];

  if (result.failures.length === 0) {
    lines.push("🎉 **No failed test cases.**", "");
    return lines.join("\n");
  }

  lines.push(`**${result.failures.length} test case(s) failed.**`, "");

  for (const [index, failure] of result.failures.entries()) {
    appendFailedTestCase(lines, failure, index + 1);
  }

  lines.push(
    "## Final Result",
    "",
    "| Metric | Result |",
    "| --- | ---: |",
    `| Total tests | ${result.totalTests} |`,
    `| Passed | ${result.passedTests} / ${result.totalTests} |`,
    `| Failed | ${result.failedTests} / ${result.totalTests} |`,
    `| Percentage | ${result.passRate.toFixed(2)}% |`,
    `| Threshold | ${result.threshold}% |`,
    `| Status | ${result.passed ? "✅ PASSED" : "❌ FAILED"} |`,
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
