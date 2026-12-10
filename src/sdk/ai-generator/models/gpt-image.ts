import type { ModelDefinition } from '../core';

export const GPT_IMAGE_QUALITIES = [
  {
    id: 'low',
    label: 'Low',
    description: 'Fast, cheap previews while you iterate on the prompt.',
  },
  {
    id: 'medium',
    label: 'Medium',
    description: 'Everyday edits with a balanced cost.',
  },
  {
    id: 'high',
    label: 'High',
    description: 'Sharper detail for portraits and product shots.',
  },
  {
    id: 'xhigh',
    label: 'Extra high',
    description: 'Fine text and complex scenes.',
  },
  {
    id: 'max',
    label: 'Max',
    description: 'Highest fidelity finals. Slowest and most expensive.',
  },
] as const;
export const GPT_IMAGE_RESOLUTIONS = [
  { id: '1k', label: '1K' },
  { id: '2k', label: '2K' },
  { id: '4k', label: '4K' },
] as const;
export const GPT_IMAGE_ASPECT_RATIOS = [
  'auto',
  '1:1',
  '4:3',
  '3:4',
  '16:9',
  '9:16',
] as const;
export const IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;
export const GPT_IMAGE_DEFAULT_QUALITY = 'medium' as const;
export const GPT_IMAGE_DEFAULT_RESOLUTION = '1k' as const;
export const GPT_IMAGE_DEFAULT_ASPECT_RATIO = 'auto' as const;
// Conservative supported profile from the current editor, not upstream maxima.
export const GPT_IMAGE_MAX_REFERENCES = 8;
export const GPT_IMAGE_MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const fields = {
  resolution: {
    label: 'Image Resolution',
    renderer: 'chips',
    default: GPT_IMAGE_DEFAULT_RESOLUTION,
    options: GPT_IMAGE_RESOLUTIONS.map(({ id, label }) => ({
      value: id,
      label,
    })),
  },
  aspectRatio: {
    label: 'Aspect Ratio',
    renderer: 'aspect-ratio',
    default: GPT_IMAGE_DEFAULT_ASPECT_RATIO,
    options: GPT_IMAGE_ASPECT_RATIOS.map((value) => ({ value, label: value })),
  },
  quality: {
    label: 'Quality',
    renderer: 'select',
    default: GPT_IMAGE_DEFAULT_QUALITY,
    options: GPT_IMAGE_QUALITIES.map(({ id, ...rest }) => ({
      value: id,
      ...rest,
    })),
  },
} as const;
const prompt = { required: true, maxChars: 2000 } as const;
export const gptImage26 = {
  id: 'gpt-image-2.6',
  name: 'GPT Image 2.6',
  description: 'Fine-grained quality and resolution controls',
  order: 10,
  family: 'gpt-image',
  mediaType: 'image',
  defaultWorkflow: 'image-to-image',
  workflows: {
    'text-to-image': { label: 'Text to Image', fields, slots: {}, prompt },
    'image-to-image': {
      label: 'Image Edit',
      fields,
      prompt,
      slots: {
        referenceImages: {
          label: 'Reference Images',
          min: 1,
          max: GPT_IMAGE_MAX_REFERENCES,
          accept: IMAGE_MIME_TYPES,
          maxBytes: GPT_IMAGE_MAX_IMAGE_BYTES,
        },
        mask: {
          label: 'Precision Mask',
          min: 0,
          max: 1,
          accept: ['image/png'],
        },
      },
    },
  },
} satisfies ModelDefinition;
