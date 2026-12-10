import { useState } from 'react';

import {
  assertReady,
  availableValues,
  createState,
  getWorkflow,
  updateState,
  type GeneratorPatch,
  type ModelRegistry,
} from '../core';

/** Headless only: auth, uploads, submit, billing and polling stay in the host.
 * Mount with a stable registry; remount if site configuration changes.
 */
export function useGenerator(
  registry: ModelRegistry,
  initialModelId: string,
  initialWorkflow?: string
) {
  const [state, setState] = useState(() =>
    createState(registry.get(initialModelId), initialWorkflow)
  );
  const model = registry.get(state.modelId);
  const spec = getWorkflow(model, state.workflow);
  const fields = Object.entries(spec.fields).map(([name, field]) => ({
    name,
    ...field,
    value: state.params[name],
    availableValues: availableValues(spec, state.params, name),
  }));
  let readinessError: string | null = null;
  try {
    assertReady(state, model);
  } catch (error) {
    readinessError = error instanceof Error ? error.message : 'Invalid draft';
  }
  return {
    state,
    model,
    spec,
    fields,
    readinessError,
    patch: (patch: GeneratorPatch) =>
      setState((previous) =>
        updateState(previous, registry.get(previous.modelId), patch)
      ),
    selectModel: (id: string, patch?: GeneratorPatch) =>
      setState((previous) => updateState(previous, registry.get(id), patch)),
    reset: () =>
      setState((previous) =>
        createState(registry.get(previous.modelId), previous.workflow)
      ),
  };
}
