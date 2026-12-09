import type {
  FieldSpec,
  FieldValue,
  GeneratorPatch,
  GeneratorState,
  ModelDefinition,
  WorkflowSpec,
} from './types';

export function isFieldValueValid(
  value: unknown,
  field: FieldSpec
): value is FieldValue {
  if (typeof value !== typeof field.default) return false;
  if (typeof value === 'number') {
    if (
      !Number.isFinite(value) ||
      (field.min !== undefined && value < field.min) ||
      (field.max !== undefined && value > field.max)
    )
      return false;
    if (field.step !== undefined) {
      const steps = (value - (field.min ?? 0)) / field.step;
      if (Math.abs(steps - Math.round(steps)) > 1e-9) return false;
    }
  }
  return (
    !field.options || field.options.some((option) => option.value === value)
  );
}

export function getWorkflow(
  model: ModelDefinition,
  workflow: string
): WorkflowSpec {
  if (!Object.hasOwn(model.workflows, workflow))
    throw new Error('Unsupported workflow: ' + workflow);
  return model.workflows[workflow];
}

/** Resolve active constraints by intersection. Reject inconsistent configurations. */
export function availableValues(
  spec: WorkflowSpec,
  params: GeneratorState['params'],
  name: string
): FieldValue[] | undefined {
  const field = spec.fields[name];
  if (!field || !Object.hasOwn(spec.fields, name))
    throw new Error('Unknown field: ' + name);
  let values = field.options?.map((option) => option.value);
  for (const rule of spec.constraints ?? []) {
    if (rule.field !== name || params[rule.when.field] !== rule.when.equals)
      continue;
    values = (values ?? [...rule.allowedValues]).filter((value) =>
      rule.allowedValues.includes(value)
    );
  }
  return values;
}

/** Normalize drafts, not untrusted requests. Incompatible values/media are discarded. */
export function normalizeState(
  previous: GeneratorState,
  model: ModelDefinition,
  requestedWorkflow = previous.workflow
): GeneratorState {
  const workflow = Object.hasOwn(model.workflows, requestedWorkflow)
    ? requestedWorkflow
    : model.defaultWorkflow;
  const spec = getWorkflow(model, workflow);
  const source = previous.params;
  const params = Object.fromEntries(
    Object.entries(spec.fields).map(([name, field]) => [
      name,
      Object.hasOwn(source, name) && isFieldValueValid(source[name], field)
        ? source[name]
        : field.default,
    ])
  );
  // Bound the iteration; conflicting/cyclic transitions must never loop.
  const maxPasses = (spec.constraints?.length ?? 0) + 2;
  for (let pass = 0; pass < maxPasses; pass++) {
    let changed = false;
    for (const [name, field] of Object.entries(spec.fields)) {
      const values = availableValues(spec, params, name);
      if (!values) continue;
      if (!values.length)
        throw new Error('Conflicting field constraints: ' + name);
      if (!values.includes(params[name])) {
        params[name] = values.includes(field.default)
          ? field.default
          : values[0];
        changed = true;
      }
    }
    if (!changed) {
      const inputs = Object.fromEntries(
        Object.entries(spec.slots).map(([name, slot]) => [
          name,
          (Object.hasOwn(previous.inputs, name)
            ? previous.inputs[name]
            : []
          ).slice(0, slot.max),
        ])
      );
      return {
        modelId: model.id,
        workflow,
        prompt: previous.prompt,
        params,
        inputs,
      };
    }
  }
  throw new Error('Cyclic field constraints');
}

export function createState(
  model: ModelDefinition,
  workflow = model.defaultWorkflow
): GeneratorState {
  getWorkflow(model, workflow);
  return normalizeState(
    { modelId: model.id, workflow, prompt: '', params: {}, inputs: {} },
    model,
    workflow
  );
}

export function updateState(
  previous: GeneratorState,
  model: ModelDefinition,
  patch: GeneratorPatch = {}
): GeneratorState {
  return normalizeState(
    {
      ...previous,
      prompt: patch.prompt ?? previous.prompt,
      params: { ...previous.params, ...patch.params },
      inputs: { ...previous.inputs, ...patch.inputs },
    },
    model,
    patch.workflow ?? previous.workflow
  );
}

/** Strict validation, never silently repair incoming server requests. */
export function assertDraft(
  state: GeneratorState,
  model: ModelDefinition
): void {
  if (state.modelId !== model.id) throw new Error('Model mismatch');
  const spec = getWorkflow(model, state.workflow);
  if (typeof state.prompt !== 'string') throw new Error('Invalid prompt');
  if (
    Object.keys(state.params).some((name) => !Object.hasOwn(spec.fields, name))
  )
    throw new Error('Unsupported field');
  for (const [name, field] of Object.entries(spec.fields)) {
    if (
      !Object.hasOwn(state.params, name) ||
      !isFieldValueValid(state.params[name], field)
    )
      throw new Error('Invalid field: ' + name);
    const values = availableValues(spec, state.params, name);
    if (values && !values.includes(state.params[name]))
      throw new Error('Unsupported combination: ' + name);
  }
  for (const [name, values] of Object.entries(state.inputs)) {
    if (!Object.hasOwn(spec.slots, name))
      throw new Error('Unsupported media slot: ' + name);
    if (
      !Array.isArray(values) ||
      values.some((value) => typeof value !== 'string' || !value.trim()) ||
      values.length > spec.slots[name].max
    )
      throw new Error('Invalid media slot: ' + name);
  }
}

export function assertReady(
  state: GeneratorState,
  model: ModelDefinition
): void {
  assertDraft(state, model);
  const spec = getWorkflow(model, state.workflow);
  if (
    (spec.prompt.required && !state.prompt.trim()) ||
    state.prompt.length > spec.prompt.maxChars
  )
    throw new Error('Invalid prompt length');
  for (const [name, slot] of Object.entries(spec.slots)) {
    if (
      (Object.hasOwn(state.inputs, name) ? state.inputs[name].length : 0) <
      slot.min
    )
      throw new Error('Missing media slot: ' + name);
  }
}

export function validateMediaFile(
  file: { type: string; size: number },
  slot: WorkflowSpec['slots'][string]
): void {
  if (
    !slot.accept.includes(file.type) ||
    !Number.isSafeInteger(file.size) ||
    file.size <= 0 ||
    (slot.maxBytes !== undefined && file.size > slot.maxBytes)
  )
    throw new Error('Unsupported media file');
}
