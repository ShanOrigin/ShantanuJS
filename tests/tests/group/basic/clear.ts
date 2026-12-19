import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function clearGroupMethod(): Promise<void> {
  const testEnv = new ShantanuJSTestTool(import.meta.url);
  return testEnv.env({
    initialize(api, ctx) {
      ctx.canvas = new api.Canvas({ id: "testing", width: 400, height: 300 });
      ctx.shapes = {};
      ctx.custom = {};
    },
    async run(ctx) {
      await testEnv.shTest({
        testInfo: { description: "Group.clear() removes all elements from group", module: "group/basic/clear", testType: "unit", element: "group" },
        capture: { before: false, after: false },
        setup(api, ctx) {
          const group = new api.Group("g-clear");
          const rect1 = new api.Shapes.Rect({ x: 10, y: 20, width: 40, height: 30 });
          const rect2 = new api.Shapes.Rect({ x: 60, y: 20, width: 40, height: 30 });
          ctx.canvas.add(group, rect1, rect2);
          group.add(rect1, rect2);
          ctx.shapes = { group, rect1, rect2 };
        },
        actions(api, ctx) {
          (ctx.shapes.group as any).clear();
          ctx.canvas.engine.flush();
          ctx.custom = { count: (ctx.shapes.group as any).getAllElements().length };
        },
        expect: {
          constraints: { save: true, oracle: { browser: false } },
          testSubject: "rect1",
          validators: {
            clearCount: { value: 0, expectedStatus: "pass", validate: () => (ctx.custom?.count === 0 ? "pass" : "fail") },
          },
        },
      });
    },
  });
}
