# Third-party code in this project

| Path | Source | Version | License |
| --- | --- | --- | --- |
| `public/runtime/` (32 files) | `cognizant-ai-labs/agentic-web` → `skills/agentify-website/runtime/` (itself nsdeploy's browser runtime at nsdeploy `23df164`, with agentic-web edits) | tag `0.1.0`, commit `e4a8727d5c6807233b8976f28494bbdac7bc1c6e` | Apache-2.0 (`public/runtime/LICENSE.txt`) |
| `vendor/agentify-website/build_network.mjs` | same repo → `skills/agentify-website/scripts/build_network.mjs` | same tag | Apache-2.0 (`LICENSE-agentic-web.txt`) |
| `tests/scripted_model.mjs` | same repo → `skills/agentify-website/templates/tests/scripted_model.mjs` | same tag | Apache-2.0 |

All three are copied unchanged. `runtime.sha256` lists the SHA-256 of every runtime file as copied;
`npm run check:public` fails if any runtime file changes.

Patterns adapted (not copied verbatim) from the same skill's templates: the HOCON grounding rules, the
`agent-manifest.json` shape, the assistant mount markup and the `#agent-app` CSS rules in `public/styles.css`, and the
confirmation-dialog approach.

Everything else (TypeScript in `src/`, `scripts/`, the other tests, `favicon.svg`, styles and docs) was written for
GearBridge. No images, fonts or audio from elsewhere are included.
