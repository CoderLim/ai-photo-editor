import { useId, type ComponentType } from 'react';

import {
  availableValues,
  getWorkflow,
  type FieldSpec,
  type FieldValue,
  type GeneratorState,
  type ModelDefinition,
} from '../core';

export type FieldRendererProps = {
  name: string;
  field: FieldSpec;
  value: FieldValue;
  options: readonly {
    value: FieldValue;
    label: string;
    description?: string;
  }[];
  disabled?: boolean;
  onChange: (value: FieldValue) => void;
};

function DefaultField({
  name,
  field,
  value,
  options,
  disabled,
  onChange,
}: FieldRendererProps) {
  const id = useId();
  if (options.length) {
    return (
      <div>
        <label htmlFor={id}>{field.label}</label>
        <select
          id={id}
          name={name}
          disabled={disabled}
          value={String(options.findIndex((option) => option.value === value))}
          onChange={(event) => {
            const option = options[Number(event.currentTarget.value)];
            if (option) onChange(option.value);
          }}
        >
          {options.map((option, index) => (
            <option key={index} value={index}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    );
  }
  if (typeof value === 'boolean')
    return (
      <label>
        <input
          type="checkbox"
          name={name}
          checked={value}
          disabled={disabled}
          onChange={(event) => onChange(event.currentTarget.checked)}
        />
        {field.label}
      </label>
    );
  return (
    <div>
      <label htmlFor={id}>{field.label}</label>
      <input
        id={id}
        name={name}
        disabled={disabled}
        type={typeof value === 'number' ? 'number' : 'text'}
        value={String(value)}
        min={field.min}
        max={field.max}
        step={field.step}
        onChange={(event) => {
          if (typeof value === 'number') {
            const number = event.currentTarget.valueAsNumber;
            if (Number.isFinite(number)) onChange(number);
          } else onChange(event.currentTarget.value);
        }}
      />
    </div>
  );
}

/** Controlled parameter fields. A host can replace every renderer, including chips
 * and aspect-ratio tiles, without importing the SDK's UI into its design system.
 * Prompt and media upload controls remain host-owned.
 */
export function GeneratorFields({
  state,
  model,
  onChange,
  disabled,
  renderers = {},
  fieldRenderers = {},
}: {
  state: Pick<GeneratorState, 'workflow' | 'params'>;
  model: ModelDefinition;
  onChange: (name: string, value: FieldValue) => void;
  disabled?: boolean;
  renderers?: Readonly<Record<string, ComponentType<FieldRendererProps>>>;
  fieldRenderers?: Readonly<Record<string, ComponentType<FieldRendererProps>>>;
}) {
  const spec = getWorkflow(model, state.workflow);
  return (
    <>
      {Object.entries(spec.fields).map(([name, field]) => {
        const allowed = availableValues(spec, state.params, name);
        const options =
          allowed?.map(
            (value) =>
              field.options?.find((option) => option.value === value) ?? {
                value,
                label: String(value),
              }
          ) ?? [];
        const Renderer = Object.hasOwn(fieldRenderers, name)
          ? fieldRenderers[name]
          : field.renderer && Object.hasOwn(renderers, field.renderer)
            ? renderers[field.renderer]
            : DefaultField;
        return (
          <Renderer
            key={name}
            name={name}
            field={field}
            value={state.params[name]}
            options={options}
            disabled={disabled}
            onChange={(value) => onChange(name, value)}
          />
        );
      })}
    </>
  );
}
