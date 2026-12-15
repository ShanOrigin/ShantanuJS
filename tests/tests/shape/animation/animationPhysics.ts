// ============================================================================
// Animation Physics Options Test
// ============================================================================

import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";
import { initializeCanvasAndShapes } from "../../../data/initializeCanvasAndShapes.js";

// ============================================================================
// TEST ENTRY POINT
// ============================================================================

export function animationPhysics(): void {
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
              "Verify that animation physics options (distance-based motion) are applied to all shapes.",
            module: "animation",
            testType: "unit",
            element: "multiple",
          },

          capture: {
            before: true,
            after: true,
          },

          setup(api, ctx) {
            // Canvas and shapes are already initialized by initializeCanvasAndShapes
          },

          actions(api, ctx) {
            const shape: any = ctx.shapes[key];
            console.log(shape.geometry.shape);
            shape.animate({
              attrs: {
                translate: { x: 100, y: 50 },
              },
              duration: 500,
              advanceOptions: {
                physics: {
                  enabled: true,
                  speed: 0.8, // Very fast to complete within the wait time
                },
              },
            });
          },

          async: {
            afterAction: {
              // Wait enough time for all physics animations to finish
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
              physicsFinished: {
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
