import {
  GeneratorFields,
  type FieldRendererProps,
} from '@/sdk/ai-generator/react';

import {
  isPhotoEditQuality,
  isPhotoResolution,
  PHOTO_GENERATOR_DEFAULT_MODEL_ID,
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
const model = PHOTO_GENERATOR_REGISTRY.get(PHOTO_GENERATOR_DEFAULT_MODEL_ID);

type EditSettings = Pick<
  ReturnType<typeof usePhotoEditSession>,
  | 'resolution'
  | 'quality'
  | 'imageSize'
  | 'loading'
  | 'changeResolution'
  | 'changeQuality'
  | 'changeImageSize'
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
  const ratio = PHOTO_IMAGE_SIZES.find((item) => item.id === edit.imageSize);
  if (!ratio) throw new Error('Unsupported photo image size');
  return (
    <GeneratorFields
      state={{
        workflow,
        params: {
          quality: edit.quality,
          resolution: edit.resolution,
          aspectRatio: ratio.label,
        },
      }}
      model={model}
      disabled={edit.loading}
      fieldRenderers={FIELD_RENDERERS}
      onChange={(name, value) => {
        if (name === 'quality' && isPhotoEditQuality(value))
          edit.changeQuality(value);
        if (name === 'resolution' && isPhotoResolution(value))
          edit.changeResolution(value);
        if (name === 'aspectRatio') {
          const size = PHOTO_IMAGE_SIZES.find((item) => item.label === value);
          if (size) edit.changeImageSize(size.id);
        }
      }}
    />
  );
}
