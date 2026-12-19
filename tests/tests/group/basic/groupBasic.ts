import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function groupBasicTest(): Promise<void> {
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
          description: "Group add, contains, getAllElements, remove, clear, attrs, and getBBox",
          module: "group/basic",
          testType: "unit",
          element: "group",
        },

        capture: { before: false, after: false },

        setup(api, ctx) {
          const group = new api.Group("group-basic");
          group.attrs({ fill: "blue", stroke: "black", "stroke-width": 2 });
          const rect1 = new api.Shapes.Rect({ x: 10, y: 20, width: 40, height: 30 });
          const rect2 = new api.Shapes.Rect({ x: 80, y: 50, width: 50, height: 40 });

          ctx.canvas.add(group, rect1, rect2);
          ctx.shapes = { group, rect1, rect2 };
          ctx.custom = {};
        },

        actions(api, ctx) {
          const group = ctx.shapes.group as any;
          const rect1 = ctx.shapes.rect1 as any;
          const rect2 = ctx.shapes.rect2 as any;

          group.add(rect1, rect2);
          ctx.canvas.engine.flush();

          const afterAddCount = group.getAllElements().length;
          const containsRect1 = group.contains(rect1);
          const bboxAfterAdd = group.getBBox();

          group.attrs({ fill: "green" });
          const fillAttr = group.attrs("fill");

          group.remove(rect1);
          const afterRemoveCount = group.getAllElements().length;
          const containsRect1AfterRemove = group.contains(rect1);

          group.clear();
          const afterClearCount = group.getAllElements().length;

          ctx.custom!.results = {
            afterAddCount,
            containsRect1,
            bboxValid: bboxAfterAdd.width > 0 && bboxAfterAdd.height > 0,
            fillAttr,
            afterRemoveCount,
            containsRect1AfterRemove,
            afterClearCount,
          };
        },

        expect: {
          constraints: { save: true, oracle: { browser: false } },
          testSubject: "rect1",

          validators: {
            groupBasicOperations: {
              value: true,
              expectedStatus: "pass",
              validate() {
                const r = ctx.custom?.results as any;
                if (!r) return "fail";
                return r.afterAddCount === 2 &&
                  r.containsRect1 >= 0 &&
                  r.bboxValid === true &&
                  r.fillAttr === "green" &&
                  r.afterRemoveCount === 1 &&
                  r.containsRect1AfterRemove === -1 &&
                  r.afterClearCount === 0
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
