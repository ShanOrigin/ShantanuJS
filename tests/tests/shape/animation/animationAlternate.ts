// ============================================================================
// Animation Alternate Direction Test
// ============================================================================

import ShantanuJSTestTool, {
  Shape,
} from "../../../testingTool/shantanuJS-test.js";

// ============================================================================
// TEST ENTRY POINT
// ============================================================================

export function animationAlternate(): void {
  // --------------------------------------------------------------------------
  // CREATE TEST ENVIRONMENT
  // --------------------------------------------------------------------------

  const testEnv = new ShantanuJSTestTool(import.meta.url);

  // --------------------------------------------------------------------------
  // INITIALIZE TEST ENVIRONMENT
  // --------------------------------------------------------------------------

  testEnv.env({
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
            "Verify that alternate direction animation returns the shape to its starting bounds.",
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
            physics : {enabled : true , speed : 0.75 },
              curve: {
                enabled: true,
                path: "linear",
                samples: 100,
                curvature: 1,
              },
              controls: {
                direction: "alternate",
                loopCount: 1,
              },
              pivots: { mode: "c" },
            },

            duration: 1000, // Reduced duration for faster test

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
            waitTime: 5500, // Enough to let the 500ms animation finish completely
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

            // Original rectangle:
            // x = 20, y = 40, width = 50, height = 40 -> bounds: [20, 40, 70, 80]
            // With alternate direction, it goes to +100, +50 and then back to start.
            // Expected bounds after completion: [20, 40, 70, 80]
            bounds: {
              tolerance: 0.5,
              value: [20, 40, 70, 80],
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
                     console.log(" transform stack : ",shape.geometry?.transformStack?.stack)
                     console.log(" transformed boundes after : ",bounds);
                    console.log("actual : " , expected.value )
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
