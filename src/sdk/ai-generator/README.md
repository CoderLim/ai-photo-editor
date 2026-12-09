# AI Generator SDK (in-repository v0)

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
  2 (capabilities copied from our Genjutsu AI catalog at 82a0a61, not live-tested).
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

The host's allowlist (`src/modules/photo-editor/config.ts`) contains only GPT
Image 2.6. Nano Banana 2 is intentionally **not** offered to customers. Do not
enable a catalog entry until the server validates the model/workflow, checks
uploads and masks, maps parameters to a verified endpoint, quotes authoritative
site credits and persists model/provider identity on the task. Existing
Photo Editor selectors and usePhotoEditSession remain unchanged in behavior.
The homepage and image-to-image settings now use GeneratorFields with host
renderers, keeping their original order, controls and request contracts.

Next: add a host-specific model policy and server-only provider binding, add
versioned authoritative pricing and request identity including model/workflow,
and verify webhook, polling, retries, mask handling and existing historical tasks.
Then wire full model selection and the editor draft to the headless API and enable one new model.
Keep billing, refunds, task persistence, auth, and R2 in host modules. After two
sites consume this API, extract the stable directory and publish with separate
browser and React entry points. No public npm package or provider adapter yet.

Tests: `pnpm test:generator-sdk` and `pnpm test:photo-edit`.
