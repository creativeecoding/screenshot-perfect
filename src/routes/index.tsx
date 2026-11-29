import { createFileRoute } from "@tanstack/react-router";
import { Workspace } from "@/components/veriedit/workspace";
import { initialPreset } from "@/lib/veriedit/presets";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VeriEdit — Visual QA Workspace" },
      {
        name: "description",
        content:
          "Audit AI-edited images with visual assertions, before-and-after comparisons, drift detection, and release-ready JSON reports.",
      },
      { property: "og:title", content: "VeriEdit — Visual QA Workspace" },
      {
        property: "og:description",
        content:
          "Automated visual regression testing for product images. Compare edits, inspect unintended changes, and verify every release.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
function Index() {
  if (!initialPreset)
    return <div className="p-8 text-muted-foreground">No audit presets available.</div>;
  return <Workspace initial={initialPreset} />;
}
