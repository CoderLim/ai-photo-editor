/** Server-side host binding. Keep provider keys and network calls outside SDK. */
import {
  assertReady,
  getWorkflow,
  type FieldValue,
  type GeneratorState,
} from '@/sdk/ai-generator/core';
import { createBindingRegistry } from '@/sdk/ai-generator/server';

import {
  FAL_EDIT_MODEL,
  FAL_TEXT_TO_IMAGE_MODEL,
  isPhotoEditQuality,
  isPhotoResolution,
  NANO_BANANA_3_MODEL_ID,
  NANO_BANANA_21_MODEL_ID,
  NANO_BANANA_MODEL_ID,
  NANO_BANANA_PRO_MODEL_ID,
  PHOTO_GENERATOR_DEFAULT_MODEL_ID,
  PHOTO_GENERATOR_PRICING_VERSION,
  PHOTO_GENERATOR_REGISTRY,
  PHOTO_IMAGE_SIZES,
  quotePhotoGenerator,
  resolveFalImageSize,
  supportsPhotoModelSelection,
} from './config';

export const NANO_BANANA_FAL_MODEL = 'fal-ai/nano-banana-2';
export const NANO_BANANA_FAL_EDIT_MODEL = 'fal-ai/nano-banana-2/edit';

const workflows = ['text-to-image', 'image-to-image'] as const;
const bindings = createBindingRegistry(PHOTO_GENERATOR_REGISTRY, [
  ...workflows.map((workflow) => ({
    modelId: PHOTO_GENERATOR_DEFAULT_MODEL_ID,
    workflow,
    build(state: GeneratorState) {
      const size = PHOTO_IMAGE_SIZES.find(
        (option) => option.label === state.params.aspectRatio
      );
      const { quality, resolution } = state.params;
      if (
        !size ||
        !isPhotoEditQuality(quality) ||
        !isPhotoResolution(resolution)
      )
        throw new Error('Invalid GPT Image parameters');
      return {
        provider: 'fal',
        endpoint:
          workflow === 'text-to-image'
            ? FAL_TEXT_TO_IMAGE_MODEL
            : FAL_EDIT_MODEL,
        options: {
          image_size: resolveFalImageSize(size.id, resolution),
          quality,
          num_images: 1,
          output_format: 'png',
          ...(workflow === 'image-to-image'
            ? { image_urls: state.inputs.referenceImages }
            : {}),
          ...(state.inputs.mask?.[0] ? { mask_url: state.inputs.mask[0] } : {}),
        },
      };
    },
  })),
  ...[
    { modelId: NANO_BANANA_MODEL_ID, endpoint: NANO_BANANA_FAL_MODEL },
    { modelId: NANO_BANANA_21_MODEL_ID, endpoint: 'google/nano-banana-2.1' },
    { modelId: NANO_BANANA_3_MODEL_ID, endpoint: 'google/nano-banana-3' },
    { modelId: NANO_BANANA_PRO_MODEL_ID, endpoint: 'fal-ai/nano-banana-pro' },
  ].flatMap(({ modelId, endpoint }) =>
    workflows.map((workflow) => ({
      modelId,
      workflow,
      build(state: GeneratorState) {
        return {
          provider: 'fal',
          endpoint:
            workflow === 'text-to-image' ? endpoint : endpoint + '/edit',
          options: {
            aspect_ratio: state.params.aspectRatio,
            resolution: String(state.params.resolution).toUpperCase(),
            num_images: 1,
            output_format: 'png',
            limit_generations: true,
            ...(modelId === NANO_BANANA_21_MODEL_ID
              ? { thinking_level: 'minimal', enable_web_search: false }
              : {}),
            ...(modelId === NANO_BANANA_3_MODEL_ID
              ? {
                  thinking_level: 'minimal',
                  enable_web_search: false,
                  enable_image_search: false,
                }
              : {}),
            ...(modelId === NANO_BANANA_PRO_MODEL_ID
              ? { enable_web_search: false }
              : {}),
            ...(workflow === 'image-to-image'
              ? { image_urls: state.inputs.referenceImages }
              : {}),
          },
        };
      },
    }))
  ),
]);

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** Never normalize untrusted requests; the public schema and site policy are authoritative. */
export function preparePhotoGeneration(input: {
  generator: unknown;
  tool: string;
  prompt: string;
  imageUrls: string[];
  maskUrl: string;
}) {
  const { generator, tool, prompt, imageUrls, maskUrl } = input;
  if (
    !supportsPhotoModelSelection(tool) ||
    !record(generator) ||
    typeof generator.modelId !== 'string' ||
    !record(generator.params)
  )
    throw new Error('Unsupported generator request');
  if (generator.pricingVersion !== PHOTO_GENERATOR_PRICING_VERSION)
    throw new Error('Pricing changed. Refresh the page and try again.');
  const model = PHOTO_GENERATOR_REGISTRY.get(generator.modelId);
  const workflow =
    tool === 'general' && !imageUrls.length
      ? 'text-to-image'
      : 'image-to-image';
  const spec = getWorkflow(model, workflow);
  const state: GeneratorState = {
    modelId: model.id,
    workflow,
    prompt,
    params: generator.params as Record<string, FieldValue>,
    inputs: {
      ...(imageUrls.length ? { referenceImages: imageUrls } : {}),
      ...(maskUrl ? { mask: [maskUrl] } : {}),
    },
  };
  assertReady(state, model);
  const params = Object.fromEntries(
    Object.keys(spec.fields).map((name) => [name, state.params[name]])
  );
  const providerRequest = bindings.build({ ...state, params });
  const credits = quotePhotoGenerator(model.id, params);
  // Deterministic field order, include every input influencing generation.
  const signature = JSON.stringify([
    model.id,
    workflow,
    tool,
    prompt,
    params,
    imageUrls,
    maskUrl,
  ]);
  return {
    modelId: model.id,
    workflow,
    params,
    credits,
    providerRequest,
    signature,
  };
}
