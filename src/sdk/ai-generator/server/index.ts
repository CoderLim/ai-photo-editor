import { assertReady, type GeneratorState, type ModelRegistry } from '../core';

/** Mapping only. Credentials, transport, storage and task lifecycle belong to the host. */
export type ProviderRequest = {
  provider: string;
  endpoint: string;
  options: Record<string, unknown>;
};
export type ModelBinding = {
  modelId: string;
  workflow: string;
  build: (state: GeneratorState) => ProviderRequest;
};
export function createBindingRegistry(
  registry: ModelRegistry,
  bindings: readonly ModelBinding[]
) {
  const entries = new Map<string, ModelBinding>();
  const key = (id: string, workflow: string) => JSON.stringify([id, workflow]);
  for (const binding of bindings) {
    const model = registry.get(binding.modelId);
    if (!Object.hasOwn(model.workflows, binding.workflow))
      throw new Error('Unknown binding workflow');
    const id = key(binding.modelId, binding.workflow);
    if (entries.has(id)) throw new Error('Duplicate model binding');
    entries.set(id, binding);
  }
  return {
    build(state: GeneratorState): ProviderRequest {
      assertReady(state, registry.get(state.modelId));
      const binding = entries.get(key(state.modelId, state.workflow));
      if (!binding) throw new Error('Model binding unavailable');
      const request = binding.build(state);
      if (!request.provider || !request.endpoint)
        throw new Error('Invalid provider binding');
      return request;
    },
  };
}
