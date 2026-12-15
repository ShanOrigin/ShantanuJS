/**
 * ============================================================================
 * ShantanuJS Test Template (Best-Practice Reference)
 * ============================================================================
 *
 * Copy this template when creating a new test file under `tests/tests/...`
 * and update it according to the behavior you are testing.
 *
 * ----------------------------------------------------------------------------
 * STEP-BY-STEP USAGE INSTRUCTIONS
 * ----------------------------------------------------------------------------
 * 1. Create your test file under `tests/tests/<domain>/<testName>.ts` and
 *    export a uniquely named test function (e.g., `export function myTest()`).
 *
 * 2. Fix the import path to `shantanuJS-test.js` based on file depth
 *    (e.g., `../../../testingTool/shantanuJS-test.js`).
 *
 * 3. Instantiate the test tool ONCE per test file and ALWAYS pass
 *    `import.meta.url`:
 *      const testEnv = new ShantanuJSTestTool(import.meta.url);
 *    The file server uses `import.meta.url` to resolve the corresponding
 *    `<testFile>.sh.vtest.json` result file.
 *
 * 4. Return `testEnv.env({ initialize, run })` from your exported function
 *    (or rely on `ShantanuJSTestTool.currentTestPromise`).
 *    - `initialize(api, ctx)` runs once before `run(ctx)` and sets up the
 *      `testing` canvas, `ctx.shapes`, and `ctx.custom`.
 *    - `async` wait on `env({ async: { waitTime } })` is optional.
 *
 * 5. ALWAYS mark `run` as `async run(ctx)` and `await` every `testEnv.shTest()`:
 *    - Single test case:
 *        await testEnv.shTest({ ... });
 *    - Multiple test cases / shapes:
 *        for (const key of Object.keys(ctx.shapes)) {
 *          await testEnv.shTest({ ... });
 *        }
 *    NEVER use `.forEach(...)` around `testEnv.shTest(...)` — `forEach`
 *    discards returned promises, runs async tests concurrently, corrupts
 *    shared `ctx.custom` state, and can let `env()` finish prematurely.
 *
 * 6. Keep `testInfo.module`, `testInfo.testType`, and `canvas` ID identical
 *    across all `shTest()` calls within the same `testEnv` instance
 *    (`shantanuJS-test.ts` and `file-server.ts` enforce meta consistency).
 *
 * 7. Inside each `shTest()`, keep the lifecycle order:
 *      setup -> (beforeAction wait) -> capture.before -> actions
 *      -> (afterAction wait) -> capture.after -> expect
 *    For async/animation tests using `physics: { enabled: true }`, `duration`
 *    is ignored and speed controls completion time (e.g., `alternate` at
 *    `speed: 0.5` needs ~4000ms), so set `afterAction.waitTime` accordingly.
 *
 * 8. Register your exported test function in `TEST_DOMAINS` in `tests/tests.ts`
 *    and run it with:
 *      npm run test -- <domain> <testName>
 *      npm run test -- <domain> all
 *      npm run test:report
 *
 * This template demonstrates:
 * - Sequential `async run(ctx)` + `for ... of` execution with `await`
 * - Test metadata (`testInfo`) & state capture (`capture`)
 * - Style, geometry, custom validator, and error assertions (`expect`)
 * - Library/browser validation oracles & `.sh.vtest.json` persistence
 */

// ============================================================================
// IMPORTS
// ============================================================================

// NOTE: Update this relative path to match the location of your test file.
import ShantanuJSTestTool, { Shape } from "./shantanuJS-test.js";

// ============================================================================
// TEST ENTRY POINT
// ============================================================================

/**
 * Defines and runs the test suite for this file.
 *
 * Returning the promise from `testEnv.env(...)` lets `tests/tests.ts` await
 * the full lifecycle directly (in addition to `currentTestPromise` tracking).
 */
export function demoTest(): Promise<void> {
  // --------------------------------------------------------------------------
  // STEP 1: CREATE TEST ENVIRONMENT (MANDATORY: pass `import.meta.url`)
  // --------------------------------------------------------------------------
  const testEnv = new ShantanuJSTestTool(import.meta.url);

  // --------------------------------------------------------------------------
  // STEP 2: INITIALIZE & RUN TEST ENVIRONMENT
  // --------------------------------------------------------------------------
  return testEnv.env({
    // Optional wait after `initialize()` before `run()` starts:
    // async: { waitTime: 500 },

    initialize(api, ctx) {
      // Create the canvas inside `<div id="testing"></div>`.
      const canvas = new api.Canvas({
        id: "testing",
        width: 200,
        height: 400,
      });

      canvas.attrs({
        fill: "green",
        stroke: "red",
        "stroke-width": 0,
      });

      // Initialize shared context fields cleanly.
      ctx.canvas = canvas;
      ctx.shapes = {};
      ctx.custom = {};
    },

    // ========================================================================
    // RUN PHASE (MUST BE `async` WHEN USING `await` / MULTIPLE `shTest` CALLS)
    // ========================================================================
    async run(ctx) {
      // Example data-driven cases (or `const shapeKeys = Object.keys(ctx.shapes)`).
      const testCases = [
        {
          element: "line",
          stroke: "blue",
          description: "Update stroke color of a line",
        },
      ];

      // BEST PRACTICE: Always use `for ... of` (or index `for`) with `await`
      // so every `shTest()` completes sequentially before the next starts.
      // NEVER use `.forEach(...)`.
      for (const testCase of testCases) {
        await testEnv.shTest({
          // ==================================================================
          // TEST METADATA (REQUIRED)
          // ==================================================================
          // Keep `module` and `testType` identical across iterations.
          testInfo: {
            description: testCase.description,
            module: "shapes",
            testType: "unit",
            element: testCase.element,
          },

          // ==================================================================
          // OPTIONAL: TEST-LEVEL ASYNC WAITS
          // ==================================================================
          // async: {
          //   beforeAction: { waitTime: 300 },
          //   afterAction: { waitTime: 500 },
          // },

          // ==================================================================
          // STATE CAPTURE (OPTIONAL)
          // ==================================================================
          capture: {
            before: true,
            after: true,
          },

          // ==================================================================
          // SETUP PHASE — ARRANGE (OPTIONAL)
          // ==================================================================
          setup(api, ctx) {
            const line = new api.Shapes.Line({
              x1: 20,
              y1: 40,
              x2: 50,
              y2: 40,
            });

            ctx.canvas.add(line);
            ctx.shapes.line = line;

            // Reset any per-test custom flags/counters here when looping.
            if (ctx.custom) {
              ctx.custom.updated = false;
            }
          },

          // ==================================================================
          // ACTIONS PHASE — ACT (REQUIRED)
          // ==================================================================
          // Perform only the operation under test; do not place assertions here.
          actions(api, ctx) {
            (ctx.shapes.line as Shape).attrs({
              stroke: testCase.stroke,
            });

            if (ctx.custom) {
              ctx.custom.updated = true;
            }
          },

          // ==================================================================
          // EXPECT PHASE — ASSERT (REQUIRED)
          // ==================================================================
          expect: {
            // ----------------------------------------------------------------
            // EXPECTATION CONSTRAINTS
            // ----------------------------------------------------------------
            constraints: {
              save: true,
              oracle: {
                // Set `browser: true` when comparing against DOM computed styles.
                browser: false,
                library: true,
              },
            },

            // Must match a key registered in `ctx.shapes`.
            testSubject: "line",

            // ----------------------------------------------------------------
            // STYLE VALIDATION
            // ----------------------------------------------------------------
            style: {
              attrs: {
                stroke: {
                  value: testCase.stroke,
                  expectedStatus: "pass",
                },
              },
              notEqualTo: {
                stroke: {
                  value: "red",
                  expectedStatus: "pass",
                },
              },
            },

            // ----------------------------------------------------------------
            // GEOMETRY VALIDATION
            // ----------------------------------------------------------------
            geometry: {
              equalTo: {
                // Example:
                // x1: { value: 20, expectedStatus: "pass", tolerance: 0 },
              },
              greaterThan: {},
              greaterThanOrEqual: {},
              lessThan: {},
              lessThanOrEqual: {},
              notEqualTo: {},
            },

            // ----------------------------------------------------------------
            // CUSTOM VALIDATORS
            // ----------------------------------------------------------------
            // Each validator receives `(shape, { value, tolerance }, bboxes)`
            // and must return `"pass"` or `"fail"`.
            validators: {
              buffer: {
                tolerance: 0.5,
                value: [20, 40, 50, 40],
                expectedStatus: "pass",

                validate(shape, expected) {
                  const [x1, y1, , x2, y2] = (shape?.geometry?.buffer ??
                    []) as number[];
                  const actual = [x1, y1, x2, y2];

                  const { value, tolerance = 0 } = expected as {
                    value: number[];
                    tolerance: number;
                  };

                  const hasMismatch = value.some(
                    (expectedValue: number, index: number) =>
                      Math.abs(expectedValue - actual[index]) > tolerance,
                  );

                  return hasMismatch ? "fail" : "pass";
                },
              },
            },

            // ----------------------------------------------------------------
            // ERROR VALIDATION (OPTIONAL — enable only when testing errors)
            // ----------------------------------------------------------------
            // error: {
            //   expected: new Error("Expected error"),
            //   expectedStatus: "pass",
            // },
          },
        });
      }
    },
  });
}
