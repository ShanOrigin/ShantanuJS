import ShantanuJSTestTool from "../../../testingTool/shantanuJS-test.js";

export function attrsGroupMethod(): Promise<void> {
  const testEnv = new ShantanuJSTestTool(import.meta.url);
  return testEnv.env({
    initialize(api, ctx) {
      ctx.canvas = new api.Canvas({ id: "testing", width: 400, height: 300 });
      ctx.shapes = {};
      ctx.custom = {};
    },
    async run(ctx) {
      await testEnv.shTest({
        testInfo: {
          description: "Group.attrs() sets and gets group style attributes",
          module: "group/basic/attrs",
          testType: "unit",
          element: "group",
        },
        capture: { before: false, after: false },
        setup(api, ctx) {
          const group = new api.Group("g-attrs");
          const rect = new api.Shapes.Rect({
            x: 10,
            y: 20,
            width: 40,
            height: 30,
          });
          ctx.canvas.add(group, rect);
          group.add(rect);
          ctx.shapes = { group, rect };
        },
        actions(api, ctx) {
          const group = ctx.shapes.group as any;
          group.attrs({ fill: "green" });
          ctx.custom = { fill: group.attrs("fill") };
        },
        expect: {
          constraints: { save: true , oracle: { browser: false } },
          testSubject: "rect",
          validators: {
            fillAttr: {
              value: "green",
              expectedStatus: "pass",
              validate: () => (ctx.custom?.fill === "green" ? "pass" : "fail"),
            },
          },
        },
      });
    },
  });
}
