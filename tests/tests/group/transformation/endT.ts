import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function groupEndTTest(): Promise<void> {
  const testEnv = new ShantanuJSTestTool(import.meta.url);
  return testEnv.env({
    initialize(api, ctx) {
      ctx.canvas = new api.Canvas({ id: "testing", width: 400, height: 300 });
      ctx.shapes = {};
      ctx.custom = {};
    },
    async run(ctx) {
      await testEnv.shTest({
        testInfo: { description: "Group.endT() finalizes batch and returns group instance", module: "group/transformation/endT", testType: "unit", element: "group" },
        capture: { before: false, after: false },
        setup(api, ctx) {
          const group = new api.Group("g-endT");
          const rect = new api.Shapes.Rect({ x: 20, y: 30, width: 40, height: 30 });
          ctx.canvas.add(group, rect);
          group.add(rect);
          ctx.shapes = { group, rect };
        },
        actions(api, ctx) {
          const group = ctx.shapes.group as any;
          const ret = group.beginT().translate({ x: 10, y: 10, tType: "r" }).endT();
          ctx.canvas.engine.flush();
          ctx.custom = { returnedSelf: ret === group };
        },
        expect: {
          constraints: { save: true, oracle: { browser: false } },
          testSubject: "rect",
          validators: {
            endTChaining: { value: true, expectedStatus: "pass", validate: () => (ctx.custom?.returnedSelf === true ? "pass" : "fail") },
          },
        },
      });
    },
  });
}
