/** Serializable, provider-independent capability schema. No application imports. */
export type FieldValue = string | number | boolean;
export type MediaType = 'image' | 'video' | 'audio';
export type FieldOption<T extends FieldValue = FieldValue> = {
  value: T;
  label: string;
  description?: string;
};
export type FieldSpec = {
  label: string;
  renderer?: string;
  default: FieldValue;
  options?: readonly FieldOption[];
  min?: number;
  max?: number;
  step?: number;
};
export type Condition = { field: string; equals: FieldValue };
export type FieldConstraint = {
  when: Condition;
  field: string;
  allowedValues: readonly FieldValue[];
};
export type MediaSlot = {
  label: string;
  accept: readonly string[];
  min: number;
  max: number;
  maxBytes?: number;
};
export type WorkflowSpec = {
  label: string;
  fields: Readonly<Record<string, FieldSpec>>;
  slots: Readonly<Record<string, MediaSlot>>;
  prompt: { required: boolean; maxChars: number };
  constraints?: readonly FieldConstraint[];
};
/** Presentation metadata only; model capabilities and provider bindings stay separate. */
export type ModelFamilyDefinition = {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  order?: number;
  defaultModelId?: string;
};
export type ModelDefinition = {
  id: string;
  name: string;
  family: string;
  badge?: string;
  description?: string;
  order?: number;
  mediaType: MediaType;
  defaultWorkflow: string;
  workflows: Readonly<Record<string, WorkflowSpec>>;
};
export type GeneratorState = {
  modelId: string;
  workflow: string;
  prompt: string;
  params: Record<string, FieldValue>;
  /** Opaque local IDs or authorized upload references; never trust ownership here. */
  inputs: Record<string, string[]>;
};
export type GeneratorPatch = Partial<
  Pick<GeneratorState, 'prompt' | 'workflow'>
> & {
  params?: Record<string, FieldValue>;
  inputs?: Record<string, string[]>;
};
