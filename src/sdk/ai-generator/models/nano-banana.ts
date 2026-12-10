import type { ModelDefinition } from '../core';
import { IMAGE_MIME_TYPES } from './gpt-image';

// Imported capability profile from Genjutsu AI (82a0a61).
// Catalog entries are NOT automatically enabled for paid generation.
const fields = {
  aspectRatio: {
    label: 'Aspect Ratio',
    renderer: 'aspect-ratio',
    default: '1:1',
    options: [
      'auto',
      '21:9',
      '16:9',
      '3:2',
      '4:3',
      '5:4',
      '1:1',
      '4:5',
      '3:4',
      '2:3',
      '9:16',
      '4:1',
      '1:4',
      '8:1',
      '1:8',
    ].map((value) => ({ value, label: value })),
  },
  resolution: {
    label: 'Image Resolution',
    renderer: 'chips',
    default: '1k',
    options: ['1k', '2k', '4k'].map((value) => ({
      value,
      label: value.toUpperCase(),
    })),
  },
  outputCount: {
    label: 'Outputs',
    default: 1,
    options: [1, 2, 3, 4].map((value) => ({ value, label: String(value) })),
  },
  outputFormat: {
    label: 'Format',
    default: 'png',
    options: ['png', 'jpeg', 'webp'].map((value) => ({
      value,
      label: value.toUpperCase(),
    })),
  },
} as const;
const prompt = { required: true, maxChars: 2000 } as const;
export const nanoBanana2 = {
  id: 'nano-banana-2',
  name: 'Nano Banana 2',
  description: 'General-purpose image generation and editing',
  order: 20,
  family: 'nano-banana',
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
          max: 14,
          accept: IMAGE_MIME_TYPES,
          maxBytes: 12 * 1024 * 1024,
        },
      },
    },
  },
} satisfies ModelDefinition;

// These variants share the verified 1K/2K/4K image-only capability profile.
// Provider-specific options (thinking, web search) are binding concerns.
export const nanoBanana21 = {
  ...nanoBanana2,
  id: 'nano-banana-2.1',
  name: 'Nano Banana 2.1',
  description: 'Cost-efficient image generation and editing',
  order: 10,
} satisfies ModelDefinition;

export const nanoBananaPro = {
  ...nanoBanana2,
  id: 'nano-banana-pro',
  name: 'Nano Banana Pro',
  description: 'Pro image generation and complex edits',
  order: 30,
} satisfies ModelDefinition;

// Fal supports 8K and additional editing features. This initial raster profile
// intentionally retains 1K–4K and the existing single-output host constraints.
// API: https://fal.ai/models/google/nano-banana-3/edit/api
export const nanoBanana3 = {
  ...nanoBanana2,
  id: 'nano-banana-3',
  name: 'Nano Banana 3',
  description: 'Latest model for precise image editing and generation',
  badge: 'New',
  order: 0,
} satisfies ModelDefinition;
