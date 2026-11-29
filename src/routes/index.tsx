import { createFileRoute } from "@tanstack/react-router";
import { Workspace } from "@/components/veriedit/workspace";
import { initialPreset } from "@/lib/veriedit/presets";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VeriEdit — Visual Regression QA for AI-Edited Images" },
      {
        name: "description",
        content:
          "Automated visual regression QA for AI-edited images. Verify requested edits, detect collateral drift with VLM-driven assertions, and export CI/CD JSON reports.",
      },
      {
        property: "og:title",
        content: "VeriEdit — Visual Regression QA for AI-Edited Images",
      },
      {
        property: "og:description",
        content:
          "Verify AI image edits with Gemini or OpenAI, inspect collateral drift in interactive comparisons, and export structured visual QA verdicts.",
      },
      { property: "og:url", content: "/" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "/" }],
  }),
  component: Index,
});
function Index() {
  if (!initialPreset)
    return <div className="p-8 text-muted-foreground">No audit presets available.</div>;
  return <Workspace initial={initialPreset} />;
}
