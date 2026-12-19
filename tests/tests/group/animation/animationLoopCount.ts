import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function groupAnimationLoopCount(): Promise<void> {
  const testEnv = new ShantanuJSTestTool(import.meta.url);
  return testEnv.env({
    initialize(api, ctx) {
      ctx.canvas = new api.Canvas({ id: "testing", width: 400, height: 300 });
      ctx.shapes = {};
      ctx.custom = {};
    },
    async run(ctx) {
      await testEnv.shTest({
        testInfo: { description: "Group.animation() with loopCount: 2", module: "group/animation/loopCount", testType: "unit", element: "group" },
        capture: { before: true, after: true },
        setup(api, ctx) {
          const group = new api.Group("g-anim-loop");
          const rect = new api.Shapes.Rect({ x: 20, y: 40, width: 50, height: 40 });
          ctx.canvas.add(group, rect);
          group.add(rect);
          ctx.canvas.engine.flush();
          ctx.shapes = { group, rect };
          ctx.custom = {
            completed: false,
            animation: group.animation({
              attrs: { translate: { x: 60, y: 20 } },
              advanceOptions: { controls: { direction: "normal", loopCount: 2 }, pivots: { mode: "c" } },
              duration: 300,
              onComplete() { ctx.custom!.completed = true; },
            }),
          };
        },
        actions(api, ctx) { (ctx.custom as any).animation.start(); },
        async: { afterAction: { waitTime: 1500 } },
        expect: {
          constraints: { save: true, oracle: { browser: false } },
          testSubject: "rect",
          validators: {
            completed: { value: true, expectedStatus: "pass", validate: () => (ctx.custom?.completed === true ? "pass" : "fail") },
          },
        },
      });
    },
  });
}
