import {
  assertDraft,
  createState,
  getWorkflow,
  isFieldValueValid,
} from './state';
import type {
  MediaType,
  ModelDefinition,
  ModelFamilyDefinition,
} from './types';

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
    !validKey(model.family) ||
    (model.order !== undefined && !Number.isFinite(model.order)) ||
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

export type ModelFamilyGroup = ModelFamilyDefinition & {
  models: ModelDefinition[];
  defaultModelId: string;
};
export type ModelFilter = { mediaType?: MediaType; workflow?: string };

export function createRegistry(
  models: readonly ModelDefinition[],
  families: readonly ModelFamilyDefinition[] = []
) {
  const entries = new Map<string, ModelDefinition>();
  for (const model of models) {
    assertModelDefinition(model);
    if (entries.has(model.id)) throw new Error('Duplicate model: ' + model.id);
    entries.set(model.id, model);
  }
  const familyEntries = new Map<string, ModelFamilyDefinition>();
  for (const family of families) {
    if (
      !validKey(family.id) ||
      !family.name.trim() ||
      (family.order !== undefined && !Number.isFinite(family.order))
    )
      throw new Error('Invalid model family');
    if (familyEntries.has(family.id))
      throw new Error('Duplicate model family: ' + family.id);
    const defaultModel = family.defaultModelId
      ? entries.get(family.defaultModelId)
      : undefined;
    if (defaultModel && defaultModel.family !== family.id)
      throw new Error('Default model belongs to another family: ' + family.id);
    familyEntries.set(family.id, family);
  }
  function listFamilies(filter: ModelFilter = {}): ModelFamilyGroup[] {
    const grouped = new Map<string, ModelDefinition[]>();
    for (const model of entries.values()) {
      if (filter.mediaType && model.mediaType !== filter.mediaType) continue;
      if (filter.workflow && !Object.hasOwn(model.workflows, filter.workflow))
        continue;
      const members = grouped.get(model.family) ?? [];
      members.push(model);
      grouped.set(model.family, members);
    }
    return [...grouped.entries()]
      .map(([id, members]) => {
        // Backward-compatible fallback for callers that haven't registered family metadata.
        const family = familyEntries.get(id) ?? { id, name: id };
        const sorted = [...members].sort(
          (a, b) => (a.order ?? Infinity) - (b.order ?? Infinity)
        );
        return {
          ...family,
          models: sorted,
          defaultModelId: sorted.some(
            (model) => model.id === family.defaultModelId
          )
            ? family.defaultModelId!
            : sorted[0].id,
        };
      })
      .sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity));
  }
  return {
    get(id: string): ModelDefinition {
      const model = entries.get(id);
      if (!model) throw new Error('Unknown model: ' + id);
      return model;
    },
    list: () => [...entries.values()],
    listFamilies,
  };
}
export type ModelRegistry = ReturnType<typeof createRegistry>;
