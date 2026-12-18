import { initializeCanvasAndShapes } from "../../../data/initializeCanvasAndShapes.js";
import { batchingTestData } from "../../../data/transformationsData.js";
import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function endTTransformMethod(): Promise<void> {
  const testEnv = new ShantanuJSTestTool(import.meta.url);

  return testEnv.env({
    initialize(api, ctx) {
      initializeCanvasAndShapes(api, ctx);
    },

    async run(ctx) {
      const shapeNames = Object.keys(ctx.shapes);

      for (const name of shapeNames) {
        let unbatchedResult: unknown;

        await testEnv.shTest({
          testInfo: {
            description: `[${name}] ${batchingTestData.safeUnbatchedEndT.description}`,
            module: "transformations/endT",
            testType: "unit",
            element: name,
          },

          capture: { before: false, after: false },

          actions(api, ctx) {
            const shape = ctx.shapes[name] as any;
            unbatchedResult = shape.endT();
          },

          expect: {
            constraints: { save: true, oracle: { browser: false } },
            testSubject: name,

            validators: {
              safeUnbatchedEndT: {
                value: true,
                expectedStatus: "pass",
                validate(shape) {
                  return unbatchedResult === shape ? "pass" : "fail";
                },
              },
            },
          },
        });

        let batchedResult: unknown;

        await testEnv.shTest({
          testInfo: {
            description: `[${name}] endT() returns shape instance after batching`,
            module: "transformations/endT",
            testType: "unit",
            element: name,
          },

          capture: { before: false, after: false },

          actions(api, ctx) {
            const shape = ctx.shapes[name] as any;
            const cfg = batchingTestData.chainedMultiTransform;
            shape.beginT();
            shape.translate(cfg.translate);
            batchedResult = shape.endT();
          },

          expect: {
            constraints: { save: true, oracle: { browser: false } },
            testSubject: name,

            validators: {
              endTReturnType: {
                value: true,
                expectedStatus: "pass",
                validate(shape) {
                  return batchedResult === shape ? "pass" : "fail";
                },
              },
            },
          },
        });

        let secondEndResult: unknown;

        await testEnv.shTest({
          testInfo: {
            description: `[${name}] endT() clears batch state — subsequent endT() returns shape`,
            module: "transformations/endT",
            testType: "unit",
            element: name,
          },

          capture: { before: false, after: false },

          actions(api, ctx) {
            const shape = ctx.shapes[name] as any;
            const cfg = batchingTestData.chainedMultiTransform;
            shape.beginT();
            shape.translate(cfg.translate);
            shape.endT();
            secondEndResult = shape.endT();
          },

          expect: {
            constraints: { save: true, oracle: { browser: false } },
            testSubject: name,

            validators: {
              stateResetAfterEndT: {
                value: true,
                expectedStatus: "pass",
                validate(shape) {
                  return secondEndResult === shape ? "pass" : "fail";
                },
              },
            },
          },
        });
      }
    },
  });
}
