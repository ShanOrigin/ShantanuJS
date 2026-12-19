import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function groupAnimationTest(): Promise<void> {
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
      await testEnv.shTest({
        testInfo: {
          description: "Group.animation() animates group and propagates final bounds to child elements",
          module: "group/animation",
          testType: "unit",
          element: "group",
        },

        capture: { before: true, after: true },

        setup(api, ctx) {
          const group = new api.Group("group-anim-1");
          const rect = new api.Shapes.Rect({ x: 20, y: 40, width: 50, height: 40 });
          ctx.canvas.add(group, rect);
          group.add(rect);
          ctx.canvas.engine.flush();

          ctx.shapes = { group, rect };
          ctx.custom = {
            animationCompleted: false,
            animation: group.animation({
              attrs: {
                translate: { x: 80, y: 40 },
              },
              advanceOptions: {
                pivots: { mode: "c" },
              },
              duration: 500,
              onComplete() {
                ctx.custom!.animationCompleted = true;
              },
            }),
          };
        },

        actions(api, ctx) {
          (ctx.custom as any).animation.start();
        },

        async: {
          afterAction: {
            waitTime: 1500,
          },
        },

        expect: {
          constraints: { save: true, oracle: { browser: false } },
          testSubject: "rect",

          validators: {
            animationCompleted: {
              value: true,
              expectedStatus: "pass",
              validate() {
                return ctx.custom?.animationCompleted === true ? "pass" : "fail";
              },
            },
            childBoundsUpdated: {
              value: true,
              expectedStatus: "pass",
              validate(shape) {
                const bbox = shape.getBBox();
                return Math.abs(bbox.x - 100) <= 1.5 && Math.abs(bbox.y - 80) <= 1.5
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
