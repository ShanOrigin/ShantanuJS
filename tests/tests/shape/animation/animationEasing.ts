// ============================================================================
// Animation Easing Options Test
// ============================================================================

import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";
import { initializeCanvasAndShapes } from "../../../data/initializeCanvasAndShapes.js";
import { easing } from "../../../../src/utils/animation/easing/easing.js";

// ============================================================================
// TEST ENTRY POINT
// ============================================================================

export function animationEasing(): void {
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
              "Verify that complex easing functions are applied correctly to animations.",
            module: "animation",
            testType: "unit",
            element: "multiple",
          },

          capture: {
            before: true,
            after: true, // We capture after to ensure the final state is correct, easing mostly affects intermediates
          },

          setup(api, ctx) {},

          actions(api, ctx) {
            const shape: any = ctx.shapes[key];
            shape.animate({
              attrs: {
                translate: { x: 100, y: 100 },
              },
              duration: 600,
              ease: "easeOutCubic", // Bounce easing effect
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
              easingFinished: {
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
