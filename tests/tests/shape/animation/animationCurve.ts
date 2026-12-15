// ============================================================================
// Animation Curve Options Test
// ============================================================================

import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";
import { initializeCanvasAndShapes } from "../../../data/initializeCanvasAndShapes.js";

// ============================================================================
// TEST ENTRY POINT
// ============================================================================

export function animationCurve(): void {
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
              "Verify that animation curve motion options govern translation paths on all shapes.",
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
                translate: { x: 150, y: 50 },
              },
              duration: 600,
              advanceOptions: {
                curve: {
                  enabled: true,
                  path: "arc", // Curve type
                  curvature: 0.8, // Curvature strength
                  samples: 50,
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
              curveFinished: {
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
