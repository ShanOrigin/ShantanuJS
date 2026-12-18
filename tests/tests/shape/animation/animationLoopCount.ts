// ============================================================================
// Animation LoopCount Test
// ============================================================================

import ShantanuJSTestTool, {
  Shape,
} from "../../../testingTool/shantanuJS-test.js";

// ============================================================================
// TEST ENTRY POINT
// ============================================================================

export function animationLoopCount(): Promise<void> {
  // --------------------------------------------------------------------------
  // CREATE TEST ENVIRONMENT
  // --------------------------------------------------------------------------

  const testEnv = new ShantanuJSTestTool(import.meta.url);

  // --------------------------------------------------------------------------
  // INITIALIZE TEST ENVIRONMENT
  // --------------------------------------------------------------------------

  return testEnv.env({
    initialize(api, ctx) {
      const canvas = new api.Canvas({
        id: "testing",
        width: 400,
        height: 300,
      });

      ctx.canvas = canvas;
      ctx.custom = {};
    },

    // ------------------------------------------------------------------------
    // RUN PHASE
    // ------------------------------------------------------------------------

  async  run(ctx) {
     await testEnv.shTest({
        // ====================================================================
        // TEST METADATA
        // ====================================================================

        testInfo: {
          description:
            "Verify that loopCount causes the animation to run multiple times, ending at the final bounds.",
          module: "animation",
          testType: "unit",
          element: "rectangle",
        },

        // ====================================================================
        // STATE CAPTURE
        // ====================================================================

        capture: {
          before: true,
          after: true,
        },

        // ====================================================================
        // SETUP PHASE — ARRANGE
        // ====================================================================

        setup(api, ctx) {
          const rectangle = new api.Shapes.Rect({
            x: 20,
            y: 40,
            width: 50,
            height: 40,
          });

          ctx.canvas.add(rectangle);

          ctx.shapes = {
            rectangle,
          };

          if (!ctx.custom) {
            ctx.custom = {};
          }
          ctx.custom.animationStarted = false;
          ctx.custom.animationCompleted = false;

          ctx.custom.animation = rectangle.animation({
            attrs: {
              translate: {
                x: 100,
                y: 50,
              },
            },

            advanceOptions: {
             
              curve: {
                enabled: true,
                path: "linear",
                samples: 100,
                curvature: 1,
              },
              controls: {
                direction: "normal",
                loopCount: 2, // Test loopCount
              },
              pivots: { mode: "c" },
            },

            duration: 1000, // 300ms per loop -> 600ms total

            onComplete() {
              ctx.custom!.animationCompleted = true;
            },
          });
        },

        // ====================================================================
        // ACTIONS PHASE — ACT
        // ====================================================================

        actions(api, ctx) {
          ctx.custom!.animationStarted = true;
          (ctx.custom as any).animation.start();
        },

        async: {
          afterAction: {
            waitTime: 3500, // Enough to let the 600ms animation finish completely
          },
        },

        // ====================================================================
        // EXPECT PHASE — ASSERT
        // ====================================================================

        expect: {
          constraints: {
            save: true,
            oracle: {
              browser: false,
              library: true,
            },
          },

          testSubject: "rectangle",

          validators: {
            animation: {
              value: true,
              expectedStatus: "pass",

              validate(shape, expected) {
                if (ctx.custom?.animationCompleted === true) {
                  return "pass";
                }
                return "fail";
              },
            },

            // Expected final position since direction is normal:
            // x = 120, y = 90, x2 = 170, y2 = 130
            bounds: {
              tolerance: 0.5,
              value: [120, 90, 170, 130],
              expectedStatus: "pass",
              validate(shape, expected) {
                const bounds = shape?.geometry?.bounds as Float32Array;

                if (!bounds || bounds.length < 4) {
                  return "fail";
                }

                const [x1, y1, x2, y2] = bounds;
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
        },
      });
    },
  });
}
