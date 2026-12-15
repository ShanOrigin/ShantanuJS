// ============================================================================
// Animation onComplete Test
// ============================================================================

import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";
import { initializeCanvasAndShapes } from "../../../data/initializeCanvasAndShapes.js";

// ============================================================================
// TEST ENTRY POINT
// ============================================================================

export function animationOnComplete(): void {
  const testEnv = new ShantanuJSTestTool(import.meta.url);

  testEnv.env({
    initialize(api, ctx) {
      initializeCanvasAndShapes(api, ctx);
      ctx.custom = {
        completedCount: 0,
      };
    },

    async run(ctx) {
      const shapeKeys = Object.keys(ctx.shapes);
      for (const key of shapeKeys) {
        await testEnv.shTest({
          testInfo: {
            description:
              "Verify that onComplete callback is triggered reliably when animations finish.",
            module: "animation",
            testType: "unit",
            element: "multiple",
          },

          capture: {
            before: false,
            after: false,
          },

          setup(api, ctx) {
            if (ctx.custom) (ctx.custom as any).completedCount = 0;
          },

          actions(api, ctx) {
            const shape: any = ctx.shapes[key];
            shape.animate({
              attrs: {
                translate: { x: 50, y: 0 },
              },
              duration: 300,
              onComplete: () => {
                (ctx.custom as any).completedCount++;
                console.log(ctx.custom)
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
              save: false,
              oracle: {
                browser: false,
                library: true,
              },
            },
            testSubject: key,
            validators: {
              onCompleteFired: {
                value: true,
                expectedStatus: "pass",
                validate(shape, expected) {
                  return ctx.custom?.completedCount === 1 ? "pass" : "fail";
                },
              },
            },
          },
        });
      }
    },
  });
}
