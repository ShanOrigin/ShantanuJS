import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function getBBoxGroupMethod(): Promise<void> {
  const testEnv = new ShantanuJSTestTool(import.meta.url);
  return testEnv.env({
    initialize(api, ctx) {
      ctx.canvas = new api.Canvas({ id: "testing", width: 400, height: 300 });
      ctx.shapes = {};
      ctx.custom = {};
    },
    async run(ctx) {
      await testEnv.shTest({
        testInfo: { description: "Group.getBBox() computes combined bounding box", module: "group/basic/getBBox", testType: "unit", element: "group" },
        capture: { before: false, after: false },
        setup(api, ctx) {
          const group = new api.Group("g-bbox");
          const rect = new api.Shapes.Rect({ x: 10, y: 20, width: 40, height: 30 });
          ctx.canvas.add(group, rect);
          group.add(rect);
          ctx.canvas.engine.flush();
          ctx.shapes = { group, rect };
        },
        actions(api, ctx) {
          ctx.custom = { bbox: (ctx.shapes.group as any).getBBox() };
        },
        expect: {
          constraints: { save: true, oracle: { browser: false } },
          testSubject: "rect",
          validators: {
            bboxValid: {
              value: true,
              expectedStatus: "pass",
              validate: () => {
                const b = ctx.custom?.bbox as any;
                return b && b.width > 0 && b.height > 0 ? "pass" : "fail";
              },
            },
          },
        },
      });
    },
  });
}
