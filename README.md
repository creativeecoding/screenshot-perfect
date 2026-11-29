# VeriEdit

**Automated Visual Regression QA for AI-Edited Images**

VeriEdit compares an original image with an AI-edited result, checks the requested mutation, and identifies unintended changes before a creative asset is released. It combines a visual inspection workspace with structured, vision-language model (VLM) assertions and exportable release verdicts.

## Overview & problem statement

Generative image editing is rarely perfectly localized. A model asked to change a sneaker's color may also shift its shadow, alter the background lighting, reshape the silhouette, or warp brand typography. These unintended changes—**collateral drift**—can invalidate otherwise convincing product imagery.

VeriEdit evaluates the BEFORE and AFTER images against the edit instruction. A live VLM audit produces scored diagnostic pillars, explicit visual assertions with expected outcomes and reasoning, and bounding boxes for detected drift. Teams can inspect the evidence, adjust their invariance tolerance, and export a machine-readable report for downstream quality gates.

VLM results are probabilistic visual judgments, not pixel-perfect measurements or a guarantee of brand compliance. Critical releases still require human review.

## Key capabilities

### Dual-mode auditing

- **Demo Presets:** zero-setup sneaker colorway, interior material, and packaging examples with self-contained images and deterministic, precomputed audits. No provider key or model call is required. Demo instructions and results are preset fixtures, not analysis of arbitrary edits.
- **Live VLM Audit:** audit your own image pair and edit instruction using a caller-owned provider key:

  | Provider | Model | Integration |
  | --- | --- | --- |
  | Google Gemini | `gemini-2.5-flash` | Gemini `generateContent` API |
  | OpenAI | `gpt-4o` | Chat Completions with image inputs |

  Switching to live mode clears the instruction. **Use demo pair** explicitly loads the selected preset's images and instruction for a real provider audit.

### Interactive visual inspection

- **Split Slider:** drag the divider to compare original and edited content.
- **Side by side:** inspect both complete images without cropping.
- **Drift Map:** inspect detected regions on the edited image.
- **Pixel Diff:** a client-side RGB pixel difference heatmap computed on an offscreen canvas—changed pixels glow magenta (brighter) or cyan (darker) over a dimmed grayscale base, with an adjustable sensitivity slider. Works locally for demo presets and uploads.
- **Show drift bounding boxes:** toggle overlays across all views; split-view boxes are clipped to the visible AFTER portion.
- Expand generated assertion rows to inspect reasoning, expected outcomes, and pass/fail observations. These are VLM-generated checks, not executable test files.
- Dark and light themes share the same three-zone audit workspace.

### Adjustable release policy

Invariance tolerance can be adjusted, with **Strict = 90**, **Balanced = 75**, and **Lenient = 60** presets. Changing tolerance recalculates the verdict without calling the provider again.

Rules are evaluated in this order:

1. **`REJECTED`** if Target Mutation, Subject & Brand Lock, or Artifact Scan scores below 60, or if any drift region is `critical`.
2. **`NEEDS REVIEW`** if scene invariance or any of the four pillar scores falls below the selected tolerance.
3. **`APPROVED`** otherwise.

The edit accuracy score is displayed separately; the verdict uses the rules above. Metric colors are independent of tolerance: green at 85 or higher, amber from 70 through 84, and red below 70.

### CI/CD report export

Download the current audit as formatted JSON using **Export JSON**. Reports include the instruction, scores, assertions, drift coordinates, tolerance, and verdict—but no provider key or image bytes. The app supplies a downloadable artifact; it does not currently include a CLI, automatic pipeline integration, or a hosted CI audit endpoint.

- **Copy MD** copies a formatted Markdown summary table (verdict, edit accuracy, scene invariance, all four pillar scores, tolerance, and flagged drift items) ready to paste into a pull request or Slack thread.
- **Suggested Fix Prompt:** when the verdict is `NEEDS REVIEW` or `REJECTED`, the Assertion Breakdown panel shows a copyable corrective prompt that combines the original instruction with explicit preservation constraints derived from failed assertions and drift labels.

## Four diagnostic pillars

| Pillar | Evaluates |
| --- | --- |
| **Target Mutation** | Whether the requested edit was applied accurately and in the intended region. |
| **Subject & Brand Lock** | Preservation of subject geometry, logos, labels, and typography. |
| **Environment Invariance** | Preservation of background, lighting, shadows, composition, and framing. |
| **Artifact Scan** | Visual defects, hallucinated details, malformed edges, and implausible structures. |

## CI/CD JSON output schema (`veriedit.report.v1`)

`veriedit.report.v1` is the documentation name for the current report contract. The exported version field is **`"schema_version": "1.0"`**; there is no `$schema` or schema-name field in the current payload.

The following illustrative report shows a successful color edit with noncritical shadow drift requiring review at Balanced tolerance:

```json
{
  "schema_version": "1.0",
  "audit_id": "ve_example_colorway",
  "source": "gemini-2.5-flash",
  "instruction": "Change the sneaker upper from white to red. Preserve the logo, shape, background, and lighting.",
  "invariance_tolerance": 75,
  "verdict": "NEEDS REVIEW",
  "edit_accuracy_score": 98,
  "scene_invariance_score": 72,
  "pillar_scores": {
    "target": 98,
    "subject": 96,
    "environment": 72,
    "artifact": 94
  },
  "assertions": [
    {
      "id": "T-001",
      "category": "target",
      "question": "Was the sneaker upper changed to red?",
      "expected": "The upper is red while the sole remains unchanged.",
      "actual_pass": true,
      "confidence": 98,
      "reasoning": "The edited upper is red and the original sole color is preserved."
    },
    {
      "id": "E-001",
      "category": "environment",
      "question": "Is the original ground shadow preserved?",
      "expected": "The shadow retains its original position and appearance.",
      "actual_pass": false,
      "confidence": 91,
      "reasoning": "The shadow beneath the heel appears darker and wider in the edited image."
    }
  ],
  "drift_regions": [
    {
      "label": "Ground shadow drift",
      "severity": "warning",
      "box_2d": [680, 160, 860, 780]
    }
  ]
}
```

### Contract details

- `source`: `demo-preset`, `gemini-2.5-flash`, or `gpt-4o`.
- Scores and assertion confidence are numbers in **0–100**, not fractions.
- Assertion categories are `target`, `subject`, `environment`, or `artifact`; the validated audit contains **1–20 assertions**. The live prompt requests 6–8 checks.
- `actual_pass` is a boolean. There is no separate free-text `observed` field; visual findings are explained in `reasoning`.
- `drift_regions` contains **0–20 regions**, with severity `warning` or `critical`. No detected drift is represented by `[]`.
- `box_2d` uses **`[ymin, xmin, ymax, xmax]`**, normalized to **0–1000** on the AFTER image, with maxima greater than minima. Convert x coordinates using image width and y coordinates using image height.
- Zod validates provider audit payloads in `src/lib/veriedit/audit.ts`; report envelope fields are assembled by the workspace.
- The export filename is `veriedit-<audit_id>.json`. Audit IDs identify a workspace result; they are not cryptographic attestations or globally guaranteed unique identifiers.

### Example pipeline gate

After placing an exported report at `report.json`, a CI job with `jq` can fail closed unless the report is approved:

```sh
jq -e '.schema_version == "1.0" and .verdict == "APPROVED"' report.json > /dev/null
```

Retain reports as CI artifacts for review. Choose your own handling for `NEEDS REVIEW`, and validate the full payload before trusting reports received from an external source. Reports are unsigned and can be edited; a downloaded verdict alone is not a tamper-resistant release control.

## Tech stack & architecture

- **React 19 + TypeScript:** typed workspace, configuration, inspector, and diagnostics.
- **TanStack Start v1 + TanStack Router:** full-stack React rendering, file-based routes, and server functions.
- **Vite:** development server and production bundling.
- **Tailwind CSS v4 + Radix/shadcn UI:** semantic visual tokens and accessible controls.
- **Zod:** runtime validation of VLM responses and normalized drift coordinates.
- **Vitest + Testing Library:** release-policy and routing tests.
- **Browser APIs:** image decoding, canvas rasterization, comparison controls, and Blob-based JSON downloads.

**Client-managed VLM integration, server-mediated provider calls:** provider selection and key entry are handled in the browser. The key lives only in React memory for the current page session—not `localStorage` or `sessionStorage`—and is sent with the images to a TanStack `createServerFn`. That server function calls Gemini or OpenAI and returns a validated audit, without returning or persisting the key. This is not a direct browser-to-provider API integration or a static-only application.

### Repository layout

```text
src/
  components/veriedit/    Configuration, inspector, diagnostics, API settings
  lib/veriedit/           Audit rules, schemas, demo scenes, image helpers, live server function
  routes/                Root document shell and workspace route metadata
  integrations/          Generated Lovable Cloud integration helpers
  test/                  Routing and release-policy tests
  styles.css             Shared visual tokens and workspace styling
AGENTS.md                Repository and architecture conventions
vite.config.ts           TanStack Start/Vite configuration
```

## Local development

### Prerequisites

- **Node.js 22.12+** and **npm** for the installed Vite toolchain.
- A modern browser supporting Canvas and standard file APIs.
- For live audits only: a valid Gemini or OpenAI API key with model access, available quota, and any required provider billing.

### Start the app

Clone this repository and open its root directory, then run:

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Demo auditing requires no provider credentials. The repository also includes a Bun lockfile; Bun users can use `bun install --frozen-lockfile` to install the locked dependency graph. `npm install` uses the declared dependency ranges and may create an npm lockfile.

Generated Lovable Cloud helpers read the public `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` configuration. Keep the project's existing configuration locally, or supply your own valid public Cloud configuration when running an independent checkout. Provider keys belong in **API Settings**, never in source code or a `VITE_*` variable. No application database tables or user login are required by the current audit workflow.

### Run a live audit

1. Select **Live VLM Audit**.
2. Open **API Settings**, choose Gemini or OpenAI, enter your own provider key, and apply it.
3. Upload BEFORE and AFTER images, or select **Use demo pair**.
4. Enter the requested edit, choose tolerance, and run the audit.
5. Inspect comparisons and assertions, then export the JSON report.

Uploads accept **PNG, JPEG, or WebP**, up to **10 MiB per file**. Before sending them, the browser converts images to PNG and scales their longest edge to at most **1600 pixels**, without upscaling. Demo SVGs are rasterized through the same preparation path. Dense typography or small details may be lost during resizing.

### Available commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm test -- --maxWorkers=2` | Run automated tests with bounded concurrency. |
| `npm run test:watch` | Run tests in watch mode. |
| `npm run lint` | Run ESLint. |
| `npm run format` | Format the repository with Prettier; modifies files. |
| `npm run build` | Create a production build. |
| `npm run preview` | Start the configured Vite preview; production hosting must support the server runtime. |

## Deployment & metadata

The production configuration targets a **Cloudflare Worker-compatible server runtime** through TanStack Start/Nitro. Deploy both the server runtime and its generated assets; serving only static files is insufficient for live audits. Keep provider requests in server functions rather than moving credentials into the browser bundle.

This application has **no root `index.html`**. TanStack Start generates the document through `src/routes/__root.tsx`; the workspace's title, description, OpenGraph tags, and canonical link are declared with `head()` in `src/routes/index.tsx`. Canonical and `og:url` paths are self-referencing and relative until a production domain is configured. No placeholder share image is supplied. Metadata edits reach a live deployment only after publishing a new build.

## Security, privacy & operational limits

- Keys remain in page memory until cleared or the page is reloaded. **Clear key** removes the configured key. Closing the settings dialog does not clear it.
- Live auditing sends both prepared images and the instruction through the application server to the selected provider. Provider data retention and billing policies apply; use only content you are authorized to send.
- The audit handler does not intentionally log, persist, or include keys in reports. Production request-body logging and monitoring must redact keys and sensitive image data.
- The current workflow does not persist audit history or uploads to a database. Downloaded reports may contain sensitive instructions and findings; store them appropriately.
- Invalid keys, denied model access, provider quota limits, network failures, and malformed responses produce an error rather than a release verdict. A saved key is not proof of a successful provider connection.
- The live server function is callable without application sign-in and uses the caller's key. Add deployment-level access controls, rate limiting, request-size limits, and abuse protection before exposing it to untrusted traffic; these are not built-in production guarantees.
- Automated tests cover release rules and routing. A successful real provider round trip still needs a valid user-owned key and is not covered by the offline test suite.

## Contributing

Keep audit validation and verdict policy in browser-safe `src/lib/veriedit` modules so the UI, exports, and tests share the same behavior. Add focused tests for any policy change, preserve the existing design tokens, and follow `AGENTS.md`. Never commit private provider credentials or generated build output.

## License


Distributed under the MIT License. See [`LICENSE`](./LICENSE) for more information.
