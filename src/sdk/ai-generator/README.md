# AI Generator SDK (in-repository v1)

This directory is the package boundary for a future npm package. The root
entry is browser-safe; React support is opt-in via `./react`. Core and catalog
must not import the host application, environment variables, auth, DB, storage,
provider SDKs, or route handlers. React is the only peer dependency for the
React entry. All imports within the SDK are relative.

## What works now

- Typed model/workflow/field/media schemas and registry validation.
- Model/workflow switching, defaults, compatible draft preservation, constraint
  intersection, strict validation, and file size/type checks.
- Site-supplied fixed/matrix credit quotes; no provider prices or API keys.
- Headless React hook and controlled parameter renderer with custom renderers.
- GPT Image 2.6 (current site's conservative supported profile) and Nano Banana
  2 (capabilities initially copied from our Genjutsu AI catalog at 82a0a61; Fal API schema checked, real paid generation not yet tested).
- Current Photo Editor config derives options/defaults from GPT Image model,
  preserves existing legacy API enum names and site price table, and uses the SDK
  pricing helper on client and server.

## Usage

```ts
import { assertReady, createRegistry, createState, updateState } from './core';
import { gptImage26, nanoBanana2 } from './models';

const registry = createRegistry([gptImage26, nanoBanana2]);
const draft = createState(registry.get('gpt-image-2.6'));
const next = updateState(draft, registry.get('nano-banana-2'), {
  prompt: 'Change the background',
  inputs: { referenceImages: ['authorized-upload-id'] },
});
assertReady(next, registry.get(next.modelId));
```

```tsx
import { GeneratorFields, useGenerator } from './react';

const form = useGenerator(registry, 'gpt-image-2.6');
<GeneratorFields
  state={form.state}
  model={form.model}
  onChange={(name, value) => form.patch({ params: { [name]: value } })}
/>;
```

The registry given to the hook must be stable; remount for configuration changes.
On switch, incompatible values and slots are discarded, compatible references
are truncated to the new limit. A host should confirm destructive switches if
its UX requires it. Uploaded media identifiers are opaque; host ownership,
MIME/content verification, URL safety, authorization and upload cleanup are
outside the SDK.

## Integration and rollout

The homepage and Image to Image page now use the headless hook and
GeneratorFields with host renderers. The host allowlist in
`src/modules/photo-editor/config.ts` exposes GPT Image 2.6 and Nano Banana 3, 2.1, 2 and Pro.
Specialized tool pages keep their existing model and API contract.

- SDK `./server` provides a validated binding registry (mapping, not network
  transport). The host's `generator-binding.ts` binds each model and workflow to
  a specific Fal endpoint and request payload. Only the server picks an endpoint.
- Client submits `generator: { modelId, params, pricingVersion }` with the
  existing authenticated upload references, prompt and requestId.
- The server derives the workflow from the tool and input images, validates
  exact parameters and slot support, checks upload ownership, calculates its
  own price and reserves credits atomically. Unknown models, arbitrary
  endpoints, stale tariffs and unsupported fields are rejected.
- SDK requests bind each user/requestId to a deterministic generation signature
  (model, workflow, prompt, tool, params and input references). An identical
  retry reuses the task; conflicting reuse is rejected. Legacy request IDs
  retain their existing behavior.
- Persist the exact provider endpoint on each task. Polling and signed webhooks
  reuse the host lifecycle, storage and credit refunds.
- Nano Banana site profile deliberately limits outputs to a single PNG and
  eight input photos (10 MB per photo, same upload UI). No mask, web search,
  alternate formats or multi-output billing. Site price is 20/30/40 credits
  for 1K/2K/4K respectively; 2.1 uses 10/15/35 credits with minimal thinking, Pro uses 40/40/80. Nano Banana 3 uses 10/15/35 with minimal thinking and both search options off. The initial site profile does not expose 8K, layered SVG, masks or layer decomposition. These are provisional site tariffs, not guaranteed upstream costs. Review before production deployment. GPT pricing is unchanged.

A new model requires a verified capability profile, a site tariff, bindings
for every offered workflow, appropriate field renderers, and tests. Do not
expose a catalog entry solely because it exists in the SDK.

Billing, refunds, persistence, auth, R2 and provider transport remain in the
host. No independent npm package yet. Extract after real integration is
verified and another site consumes the stable API.

Tests: `pnpm test:generator-sdk`, `pnpm test:photo-edit`,
`pnpm exec tsc --noEmit --incremental false`, `pnpm build`.
Mocked provider tests cover submit, replay, ownership, model/workflow
validation, result query, webhook and refund; paid upstream generation and
live R2 persistence need a manual smoke test before rollout.

## Model families

Pass optional `ModelFamilyDefinition[]` as the second argument to
`createRegistry`. Each concrete model declares its `family` explicitly.
`registry.listFamilies({ mediaType, workflow })` returns only available groups
and compatible variants, ordered by configured presentation order, with a
default that falls back to the first available variant. A family can have a
preferred variant not offered by a particular host. Family IDs are never sent
to generation endpoints.

```tsx
import { ModelSelector } from './react';

<ModelSelector
  registry={registry}
  value={form.state.modelId}
  workflow={form.state.workflow}
  mediaType="image"
  onChange={form.selectModel}
/>;
```

The selector is controlled and framework-independent beyond React. A single
variant selects directly; a multi-variant family opens its member list without
changing the form until a concrete variant is chosen. Host classes and icon
renderers customize styling. Escape/outside click dismisses the picker, and
disabled state blocks changes. Only existing site allowlist models are shown.
