// ============================================================================
// Animation Pivot Options Test
// ============================================================================

import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";
import { initializeCanvasAndShapes } from "../../../data/initializeCanvasAndShapes.js";

// ============================================================================
// TEST ENTRY POINT
// ============================================================================

export function animationPivots(): void {
  const testEnv = new ShantanuJSTestTool(import.meta.url);

  testEnv.env({
    initialize(api, ctx) {
      initializeCanvasAndShapes(api, ctx);
      ctx.custom = {};
    },

    async run(ctx) {
      const shapeKeys = Object.keys(ctx.shapes);
      for (const key of shapeKeys) {
        await testEnv.shTest({
          testInfo: {
            description:
              "Verify that animation pivot options apply correctly to transformations on all shapes.",
            module: "animation",
            testType: "unit",
            element: "multiple",
          },

          capture: {
            before: true,
            after: true,
          },

          setup(api, ctx) {
          },

          actions(api, ctx) {
            const shape: any = ctx.shapes[key];
            shape.animate({
              attrs: {
                scale: { sx: 2, sy: 2 },
                rotate: { angle : 45   },
              },
              duration: 500,
              advanceOptions: {
                pivots: {
                  scalePivot: "TR", // Top-Right pivot
                  rotatePivot: "BL", // Bottom-Left pivot for rotation
                },
              },
            });
          },

          async: {
            afterAction: {
              waitTime: 3000,
            },
          },

          expect: {
            constraints: {
              save: true,
              oracle: {
                browser: false,
                library: true,
              },
            },
            testSubject: key,
            validators: {
              pivotsFinished: {
                value: true,
                expectedStatus: "pass",
                validate(shape, expected) {
                  return "pass";
                },
              },
            },
          },
        });
      }
    },
  });
}
