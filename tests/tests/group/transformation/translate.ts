import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function groupTranslateTest(): Promise<void> {
  const testEnv = new ShantanuJSTestTool(import.meta.url);
  return testEnv.env({
    initialize(api, ctx) {
      ctx.canvas = new api.Canvas({ id: "testing", width: 400, height: 300 });
      ctx.shapes = {};
      ctx.custom = {};
    },
    async run(ctx) {
      await testEnv.shTest({
        testInfo: { description: "Group.translate() propagates translation to children", module: "group/transformation/translate", testType: "unit", element: "group" },
        capture: { before: true, after: true },
        setup(api, ctx) {
          const group = new api.Group("g-translate");
          const rect = new api.Shapes.Rect({ x: 20, y: 30, width: 40, height: 30 });
          ctx.canvas.add(group, rect);
          group.add(rect);
          ctx.canvas.engine.flush();
          ctx.shapes = { group, rect };
          ctx.custom = { initialBBox: rect.getBBox() };
        },
        actions(api, ctx) {
          (ctx.shapes.group as any).translate({ x: 50, y: 40, tType: "r" });
          ctx.canvas.engine.flush();
        },
        expect: {
          constraints: { save: true, oracle: { browser: false } },
          testSubject: "rect",
          validators: {
            translated: {
              value: true,
              expectedStatus: "pass",
              validate(shape) {
                const init = ctx.custom?.initialBBox as any;
                const curr = shape.getBBox();
                return init && Math.abs(curr.x - (init.x + 50)) <= 0.5 && Math.abs(curr.y - (init.y + 40)) <= 0.5 ? "pass" : "fail";
              },
            },
          },
        },
      });
    },
  });
}
