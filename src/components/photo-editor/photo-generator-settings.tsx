import {
  GeneratorFields,
  type FieldRendererProps,
} from '@/sdk/ai-generator/react';

import {
  isPhotoEditQuality,
  isPhotoResolution,
  PHOTO_GENERATOR_REGISTRY,
  PHOTO_IMAGE_SIZES,
} from '@/modules/photo-editor/config';

import { AspectRatioSelector } from './aspect-ratio-selector';
import { QualitySelector } from './quality-selector';
import { ResolutionSelector } from './resolution-selector';
import type { usePhotoEditSession } from './use-photo-edit-session';

/** Existing GPT-specific site controls retain their look and request contracts.
 * Future models should register appropriate controls rather than reuse a
 * renderer whose options don't match that model's capabilities.
 */
function ResolutionField({ value, disabled, onChange }: FieldRendererProps) {
  if (!isPhotoResolution(value))
    throw new Error('Unsupported photo resolution');
  return (
    <ResolutionSelector value={value} disabled={disabled} onChange={onChange} />
  );
}
function QualityField({ value, disabled, onChange }: FieldRendererProps) {
  if (!isPhotoEditQuality(value)) throw new Error('Unsupported photo quality');
  return (
    <QualitySelector value={value} disabled={disabled} onChange={onChange} />
  );
}
function AspectRatioField({ value, disabled, onChange }: FieldRendererProps) {
  const option = PHOTO_IMAGE_SIZES.find((item) => item.label === value);
  if (!option) throw new Error('Unsupported photo aspect ratio');
  return (
    <AspectRatioSelector
      value={option.id}
      disabled={disabled}
      onChange={(next) => {
        const aspect = PHOTO_IMAGE_SIZES.find((item) => item.id === next);
        if (aspect) onChange(aspect.label);
      }}
    />
  );
}
const FIELD_RENDERERS = {
  resolution: ResolutionField,
  quality: QualityField,
  aspectRatio: AspectRatioField,
};

function ChoiceField({
  field,
  value,
  options,
  disabled,
  onChange,
}: FieldRendererProps) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-slate-800">{field.label}</p>
      <div
        role="group"
        aria-label={field.label}
        className="flex flex-wrap gap-1.5"
      >
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            disabled={disabled}
            aria-pressed={value === option.value}
            className={
              value === option.value
                ? 'rounded-md border border-blue-500 bg-blue-50 px-2.5 py-2 text-xs font-medium text-blue-700'
                : 'rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-600 hover:border-blue-200'
            }
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
const NANO_FIELD_RENDERERS = {
  resolution: ChoiceField,
  aspectRatio: ChoiceField,
};
type EditSettings = Pick<
  ReturnType<typeof usePhotoEditSession>,
  | 'resolution'
  | 'quality'
  | 'imageSize'
  | 'loading'
  | 'changeResolution'
  | 'changeQuality'
  | 'changeImageSize'
  | 'modelId'
  | 'modelSelectionEnabled'
  | 'generatorParams'
  | 'changeModel'
  | 'changeGeneratorParam'
>;

/** Render the live editor's settings from the SDK schema, without replacing
 * the host-owned draft, upload, or generation lifecycle.
 */
export function PhotoGeneratorSettings({
  edit,
  workflow = 'image-to-image',
}: {
  edit: EditSettings;
  workflow?: 'image-to-image' | 'text-to-image';
}) {
  const model = PHOTO_GENERATOR_REGISTRY.get(edit.modelId);
  const isGPT = model.family === 'gpt-image';
  return (
    <>
      {edit.modelSelectionEnabled && (
        <label className="block text-sm font-semibold text-slate-800">
          Model
          <select
            aria-label="Model"
            className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            value={model.id}
            disabled={edit.loading}
            onChange={(event) => edit.changeModel(event.currentTarget.value)}
          >
            {PHOTO_GENERATOR_REGISTRY.list().map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <GeneratorFields
        state={{ workflow, params: edit.generatorParams }}
        model={model}
        disabled={edit.loading}
        fieldRenderers={isGPT ? FIELD_RENDERERS : NANO_FIELD_RENDERERS}
        onChange={edit.changeGeneratorParam}
      />
    </>
  );
}
