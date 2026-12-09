import {
  assertDraft,
  createState,
  getWorkflow,
  isFieldValueValid,
} from './state';
import type { ModelDefinition } from './types';

function validKey(key: string): boolean {
  return (
    /^[a-zA-Z][a-zA-Z0-9_.-]*$/.test(key) &&
    !['constructor', 'prototype'].includes(key)
  );
}

/** Validate trusted model definitions at registration; fail fast before exposing a model. */
export function assertModelDefinition(model: ModelDefinition): void {
  if (
    !validKey(model.id) ||
    !model.name ||
    !model.family ||
    !['image', 'video', 'audio'].includes(model.mediaType)
  )
    throw new Error('Invalid model');
  getWorkflow(model, model.defaultWorkflow);
  for (const [workflow, spec] of Object.entries(model.workflows)) {
    if (
      !validKey(workflow) ||
      !spec.label ||
      !Number.isSafeInteger(spec.prompt.maxChars) ||
      spec.prompt.maxChars < 1 ||
      typeof spec.prompt.required !== 'boolean'
    )
      throw new Error('Invalid workflow: ' + workflow);
    for (const [name, field] of Object.entries(spec.fields)) {
      if (
        !validKey(name) ||
        !field.label ||
        !['string', 'number', 'boolean'].includes(typeof field.default) ||
        [field.min, field.max, field.step].some(
          (value) => value !== undefined && !Number.isFinite(value)
        ) ||
        (field.step !== undefined && field.step <= 0) ||
        (field.min !== undefined &&
          field.max !== undefined &&
          field.min > field.max) ||
        !isFieldValueValid(field.default, field) ||
        (field.options &&
          (!field.options.length ||
            new Set(field.options.map((option) => option.value)).size !==
              field.options.length ||
            field.options.some(
              (option) =>
                !option.label || !isFieldValueValid(option.value, field)
            )))
      ) {
        throw new Error('Invalid field configuration: ' + name);
      }
    }
    for (const [name, slot] of Object.entries(spec.slots)) {
      if (
        !validKey(name) ||
        !slot.label ||
        !Number.isSafeInteger(slot.min) ||
        !Number.isSafeInteger(slot.max) ||
        slot.min < 0 ||
        slot.max < slot.min ||
        !slot.accept.length ||
        (slot.maxBytes !== undefined &&
          (!Number.isSafeInteger(slot.maxBytes) || slot.maxBytes <= 0))
      )
        throw new Error('Invalid media slot: ' + name);
    }
    for (const rule of spec.constraints ?? []) {
      if (
        !Object.hasOwn(spec.fields, rule.when.field) ||
        !Object.hasOwn(spec.fields, rule.field) ||
        !isFieldValueValid(rule.when.equals, spec.fields[rule.when.field]) ||
        !rule.allowedValues.length ||
        rule.allowedValues.some(
          (value) => !isFieldValueValid(value, spec.fields[rule.field])
        )
      )
        throw new Error('Invalid field constraint');
    }
    assertDraft(createState(model, workflow), model);
  }
}

export function createRegistry(models: readonly ModelDefinition[]) {
  const entries = new Map<string, ModelDefinition>();
  for (const model of models) {
    assertModelDefinition(model);
    if (entries.has(model.id)) throw new Error('Duplicate model: ' + model.id);
    entries.set(model.id, model);
  }
  return {
    get(id: string): ModelDefinition {
      const model = entries.get(id);
      if (!model) throw new Error('Unknown model: ' + id);
      return model;
    },
    list: () => [...entries.values()],
  };
}
export type ModelRegistry = ReturnType<typeof createRegistry>;
