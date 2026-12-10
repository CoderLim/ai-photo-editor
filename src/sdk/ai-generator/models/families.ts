import type { ModelFamilyDefinition } from '../core';

export const imageModelFamilies = [
  {
    id: 'gpt-image',
    name: 'GPT Image',
    icon: 'gpt-image',
    order: 10,
    defaultModelId: 'gpt-image-2.6',
  },
  {
    id: 'nano-banana',
    name: 'Nano Banana',
    icon: 'nano-banana',
    order: 20,
    defaultModelId: 'nano-banana-2.1',
  },
] as const satisfies readonly ModelFamilyDefinition[];
