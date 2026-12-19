import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function removeGroupMethod(): Promise<void> {
  const testEnv = new ShantanuJSTestTool(import.meta.url);
  return testEnv.env({
    initialize(api, ctx) {
      ctx.canvas = new api.Canvas({ id: "testing", width: 400, height: 300 });
      ctx.shapes = {};
      ctx.custom = {};
    },
    async run(ctx) {
      await testEnv.shTest({
        testInfo: { description: "Group.remove() removes element from group", module: "group/basic/remove", testType: "unit", element: "group" },
        capture: { before: false, after: false },
        setup(api, ctx) {
          const group = new api.Group("g-remove");
          const rect = new api.Shapes.Rect({ x: 10, y: 20, width: 40, height: 30 });
          ctx.canvas.add(group, rect);
          group.add(rect);
          ctx.shapes = { group, rect };
        },
        actions(api, ctx) {
          (ctx.shapes.group as any).remove(ctx.shapes.rect);
          ctx.canvas.engine.flush();
          ctx.custom = { count: (ctx.shapes.group as any).getAllElements().length };
        },
        expect: {
          constraints: { save: true, oracle: { browser: false } },
          testSubject: "rect",
          validators: {
            removeCount: { value: 0, expectedStatus: "pass", validate: () => (ctx.custom?.count === 0 ? "pass" : "fail") },
          },
        },
      });
    },
  });
}
