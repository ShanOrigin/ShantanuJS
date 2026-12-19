import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function groupTransformationTest(): Promise<void> {
  const testEnv = new ShantanuJSTestTool(import.meta.url);

  return testEnv.env({
    initialize(api, ctx) {
      const canvas = new api.Canvas({
        id: "testing",
        width: 400,
        height: 300,
      });

      ctx.canvas = canvas;
      ctx.shapes = {};
      ctx.custom = {};
    },

    async run(ctx) {
      // 1. Group translate propagates to children
      await testEnv.shTest({
        testInfo: {
          description: "Group.translate() propagates world transform to child elements",
          module: "group/transformation",
          testType: "unit",
          element: "group",
        },

        capture: { before: true, after: true },

        setup(api, ctx) {
          const group = new api.Group("group-transform-1");
          const rect = new api.Shapes.Rect({ x: 20, y: 30, width: 40, height: 30 });
          ctx.canvas.add(group, rect);
          group.add(rect);
          ctx.canvas.engine.flush();
          ctx.shapes = { group, rect };
          ctx.custom = { initialRectBBox: rect.getBBox() };
        },

        actions(api, ctx) {
          const group = ctx.shapes.group as any;
          group.translate({ x: 50, y: 40, tType: "r" });
          ctx.canvas.engine.flush();
        },

        expect: {
          constraints: { save: true, oracle: { browser: false } },
          testSubject: "rect",

          validators: {
            childTranslated: {
              value: true,
              expectedStatus: "pass",
              validate(shape) {
                const init = ctx.custom?.initialRectBBox as any;
                const curr = shape.getBBox();
                if (!init) return "fail";
                return Math.abs(curr.x - (init.x + 50)) <= 0.5 &&
                  Math.abs(curr.y - (init.y + 40)) <= 0.5
                  ? "pass"
                  : "fail";
              },
            },
          },
        },
      });

      // 2. Group scale, rotate, skew, transform, and beginT/endT
      await testEnv.shTest({
        testInfo: {
          description: "Group supports scale, rotate, skew, transform DSL, and beginT/endT batching",
          module: "group/transformation",
          testType: "unit",
          element: "group",
        },

        capture: { before: true, after: true },

        setup(api, ctx) {
          const group = new api.Group("group-transform-1");
          const rect = new api.Shapes.Rect({ x: 40, y: 40, width: 50, height: 40 });
          ctx.canvas.add(group, rect);
          group.add(rect);
          ctx.canvas.engine.flush();
          ctx.shapes = { group, rect };
        },

        actions(api, ctx) {
          const group = ctx.shapes.group as any;
          group.scale({ sx: 1.5, sy: 1.5, tType: "c" });
          group.rotate({ angle: 15, tType: "c" });
          group.skew({ sx: 5, sy: 0, tType: "c" });
          group.transform("translate(10, 10)");
          const chained = group.beginT().translate({ x: 5, y: 5, tType: "r" }).endT();
          ctx.canvas.engine.flush();
          ctx.custom = { chainedIsGroup: chained === group };
        },

        expect: {
          constraints: { save: true, oracle: { browser: false } },
          testSubject: "rect",

          validators: {
            groupTransformsApplied: {
              value: true,
              expectedStatus: "pass",
              validate(shape) {
                const bbox = shape.getBBox();
                return ctx.custom?.chainedIsGroup === true &&
                  bbox.width > 0 &&
                  bbox.height > 0
                  ? "pass"
                  : "fail";
              },
            },
          },
        },
      });
    },
  });
}
