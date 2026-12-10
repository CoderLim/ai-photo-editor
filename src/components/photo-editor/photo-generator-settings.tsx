import {
  GeneratorFields,
  ModelSelector,
  type FieldRendererProps,
  type ModelSelectorClasses,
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
// Styling stays in the host, so the SDK has no Tailwind/shadcn dependency.
const MODEL_SELECTOR_CLASSES: ModelSelectorClasses = {
  root: 'relative min-w-0',
  triggerName: 'min-w-0 flex-1 truncate',
  familyName: 'min-w-0 flex-1 truncate',
  indicator: 'shrink-0 text-slate-500',
  label: 'sr-only',
  trigger:
    'flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-sm font-semibold text-slate-800 disabled:opacity-50',
  panel:
    'mt-2 grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-lg sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
  families: 'flex min-w-0 flex-col gap-1',
  family:
    'flex w-full min-w-0 items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100',
  activeFamily: 'bg-blue-50 text-blue-700',
  variants:
    'flex min-w-0 flex-col gap-1 border-t border-slate-100 pt-2 sm:border-l sm:border-t-0 sm:pl-2 sm:pt-0',
  variant:
    'flex flex-col gap-0.5 rounded-lg px-2 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100',
  activeVariant: 'bg-blue-50 text-blue-700',
  description: 'text-[11px] font-normal leading-relaxed text-slate-500',
  hint: 'text-[10px] font-medium text-blue-600',
  variantTitle: 'flex flex-wrap items-center gap-1.5',
  badge:
    'inline-flex shrink-0 items-center rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-blue-700',
  icon: 'inline-flex size-5 shrink-0 items-center justify-center rounded-md bg-white ring-1 ring-slate-200 text-[10px] font-semibold text-slate-700',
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

type SettingsProps = {
  edit: EditSettings;
  workflow?: 'image-to-image' | 'text-to-image';
};

/** Place the model picker before uploads and prompts. */
export function PhotoGeneratorModelSelector({
  edit,
  workflow = 'image-to-image',
}: SettingsProps) {
  if (!edit.modelSelectionEnabled) return null;
  return (
    <ModelSelector
      registry={PHOTO_GENERATOR_REGISTRY}
      value={edit.modelId}
      workflow={workflow}
      mediaType="image"
      disabled={edit.loading}
      onChange={edit.changeModel}
      classes={MODEL_SELECTOR_CLASSES}
      renderIcon={(family) => {
        const logo =
          family.icon === 'gpt-image'
            ? 'openai.svg'
            : family.icon === 'nano-banana'
              ? 'google.svg'
              : undefined;
        return logo ? (
          <img
            src={'/images/logos/image-models/' + logo}
            alt=""
            width={16}
            height={16}
            className="size-4 object-contain"
          />
        ) : (
          family.name.slice(0, 1)
        );
      }}
    />
  );
}

/** Render model parameters independently of the model picker. */
export function PhotoGeneratorSettings({
  edit,
  workflow = 'image-to-image',
}: SettingsProps) {
  const model = PHOTO_GENERATOR_REGISTRY.get(edit.modelId);
  const isGPT = model.family === 'gpt-image';
  return (
    <GeneratorFields
      state={{ workflow, params: edit.generatorParams }}
      model={model}
      disabled={edit.loading}
      fieldRenderers={isGPT ? FIELD_RENDERERS : NANO_FIELD_RENDERERS}
      onChange={edit.changeGeneratorParam}
    />
  );
}
