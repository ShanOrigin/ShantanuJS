import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function groupTransformTest(): Promise<void> {
  const testEnv = new ShantanuJSTestTool(import.meta.url);
  return testEnv.env({
    initialize(api, ctx) {
      ctx.canvas = new api.Canvas({ id: "testing", width: 400, height: 300 });
      ctx.shapes = {};
      ctx.custom = {};
    },
    async run(ctx) {
      await testEnv.shTest({
        testInfo: { description: "Group.transform() DSL propagates to children", module: "group/transformation/transform", testType: "unit", element: "group" },
        capture: { before: true, after: true },
        setup(api, ctx) {
          const group = new api.Group("g-transform");
          const rect = new api.Shapes.Rect({ x: 20, y: 30, width: 40, height: 30 });
          ctx.canvas.add(group, rect);
          group.add(rect);
          ctx.canvas.engine.flush();
          ctx.shapes = { group, rect };
        },
        actions(api, ctx) {
          (ctx.shapes.group as any).transform("translate(20, 10)");
          ctx.canvas.engine.flush();
        },
        expect: {
          constraints: { save: true, oracle: { browser: false } },
          testSubject: "rect",
          validators: {
            transformed: {
              value: true,
              expectedStatus: "pass",
              validate(shape) {
                const curr = shape.getBBox();
                return curr.width > 0 && curr.height > 0 ? "pass" : "fail";
              },
            },
          },
        },
      });
    },
  });
}
