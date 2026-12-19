import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function groupAnimationOnComplete(): Promise<void> {
  const testEnv = new ShantanuJSTestTool(import.meta.url);
  return testEnv.env({
    initialize(api, ctx) {
      ctx.canvas = new api.Canvas({ id: "testing", width: 400, height: 300 });
      ctx.shapes = {};
      ctx.custom = {};
    },
    async run(ctx) {
      await testEnv.shTest({
        testInfo: { description: "Group.animation() invokes onComplete callback", module: "group/animation/onComplete", testType: "unit", element: "group" },
        capture: { before: false, after: false },
        setup(api, ctx) {
          const group = new api.Group("g-anim-complete");
          const rect = new api.Shapes.Rect({ x: 20, y: 40, width: 50, height: 40 });
          ctx.canvas.add(group, rect);
          group.add(rect);
          ctx.canvas.engine.flush();
          ctx.shapes = { group, rect };
          ctx.custom = {
            completed: false,
            animation: group.animation({
              attrs: { translate: { x: 40, y: 0 } },
              advanceOptions: { pivots: { mode: "c" } },
              duration: 250,
              onComplete() { ctx.custom!.completed = true; },
            }),
          };
        },
        actions(api, ctx) { (ctx.custom as any).animation.start(); },
        async: { afterAction: { waitTime: 1000 } },
        expect: {
          constraints: { save: true, oracle: { browser: false } },
          testSubject: "rect",
          validators: {
            onCompleteCalled: { value: true, expectedStatus: "pass", validate: () => (ctx.custom?.completed === true ? "pass" : "fail") },
          },
        },
      });
    },
  });
}
