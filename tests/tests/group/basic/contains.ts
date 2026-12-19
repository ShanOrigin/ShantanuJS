import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function containsGroupMethod(): Promise<void> {
  const testEnv = new ShantanuJSTestTool(import.meta.url);
  return testEnv.env({
    initialize(api, ctx) {
      ctx.canvas = new api.Canvas({ id: "testing", width: 400, height: 300 });
      ctx.shapes = {};
      ctx.custom = {};
    },
    async run(ctx) {
      await testEnv.shTest({
        testInfo: { description: "Group.contains() checks element membership", module: "group/basic/contains", testType: "unit", element: "group" },
        capture: { before: false, after: false },
        setup(api, ctx) {
          const group = new api.Group("g-contains");
          const rect = new api.Shapes.Rect({ x: 10, y: 20, width: 40, height: 30 });
          ctx.canvas.add(group, rect);
          group.add(rect);
          ctx.shapes = { group, rect };
        },
        actions(api, ctx) {
          ctx.custom = { idx: (ctx.shapes.group as any).contains(ctx.shapes.rect) };
        },
        expect: {
          constraints: { save: true, oracle: { browser: false } },
          testSubject: "rect",
          validators: {
            containsIndex: { value: true, expectedStatus: "pass", validate: () => ((ctx.custom?.idx as number) >= 0 ? "pass" : "fail") },
          },
        },
      });
    },
  });
}
