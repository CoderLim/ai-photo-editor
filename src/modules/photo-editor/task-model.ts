/**
 * Stable display names for persisted provider models, including retired routes.
 * Do not infer from the current form selection or the currently enabled catalog.
 * Unknown models retain their recorded identifier rather than being mislabeled.
 */
const MODEL_NAMES: Readonly<Record<string, string>> = {
  'openai/gpt-image-2.6/flare/edit': 'GPT Image 2.6',
  'openai/gpt-image-2.6/flare/text-to-image': 'GPT Image 2.6',
  'openai/gpt-image-2.6-flare': 'GPT Image 2.6',
  'google/nano-banana-3': 'Nano Banana 3',
  'google/nano-banana-3/edit': 'Nano Banana 3',
  'google/nano-banana-2.1': 'Nano Banana 2.1',
  'google/nano-banana-2.1/edit': 'Nano Banana 2.1',
  'fal-ai/nano-banana-2': 'Nano Banana 2',
  'fal-ai/nano-banana-2/edit': 'Nano Banana 2',
  'fal-ai/nano-banana-pro': 'Nano Banana Pro',
  'fal-ai/nano-banana-pro/edit': 'Nano Banana Pro',
  'fal-ai/bria/background/remove': 'BRIA Background Removal',
};

export function taskModelName(model: string | null | undefined): string | null {
  if (!model) return null;
  return Object.hasOwn(MODEL_NAMES, model) ? MODEL_NAMES[model] : model;
}
