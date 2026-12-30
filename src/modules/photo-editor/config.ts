import {
  createRegistry,
  quoteCredits,
  type FieldValue,
  type ModelDefinition,
  type PricingRule,
  type WorkflowSpec,
} from '@/sdk/ai-generator/core';
import {
  imageModelFamilies,
  nanoBanana2,
  nanoBanana3,
  nanoBanana21,
  nanoBananaPro,
} from '@/sdk/ai-generator/models';
import {
  GPT_IMAGE_ASPECT_RATIOS,
  GPT_IMAGE_DEFAULT_ASPECT_RATIO,
  GPT_IMAGE_DEFAULT_QUALITY,
  GPT_IMAGE_DEFAULT_RESOLUTION,
  GPT_IMAGE_MAX_REFERENCES,
  GPT_IMAGE_QUALITIES,
  GPT_IMAGE_RESOLUTIONS,
  gptImage26,
} from '@/sdk/ai-generator/models/gpt-image';

/** Site profile: existing task persistence supports a single PNG only. */
function nanoPhotoProfile(
  model:
    | typeof nanoBanana2
    | typeof nanoBanana21
    | typeof nanoBanana3
    | typeof nanoBananaPro
): ModelDefinition {
  return {
    ...model,
    workflows: Object.fromEntries(
      Object.entries(model.workflows).map(
        ([name, spec]): [string, WorkflowSpec] => {
          const { outputCount, outputFormat, ...fields } = spec.fields;
          return [
            name,
            {
              ...spec,
              fields,
              slots:
                name === 'image-to-image'
                  ? {
                      referenceImages: {
                        ...model.workflows['image-to-image'].slots
                          .referenceImages,
                        max: GPT_IMAGE_MAX_REFERENCES,
                        maxBytes: 10 * 1024 * 1024,
                      },
                    }
                  : {},
            },
          ];
        }
      )
    ),
  };
}
/** Only models with a verified mapping and site tariff enter this allowlist. */
export const PHOTO_GENERATOR_REGISTRY = createRegistry(
  [
    gptImage26,
    ...[nanoBanana2, nanoBanana21, nanoBananaPro, nanoBanana3].map(
      nanoPhotoProfile
    ),
  ],
  imageModelFamilies
);
export const PHOTO_GENERATOR_DEFAULT_MODEL_ID = gptImage26.id;

/**
 * Credits for one GPT Image 2.6 edit.
 *
 * Fal (speed/default): `openai/gpt-image-2.6/flare/edit`.
 * Replicate equivalent: `openai/gpt-image-2.6-flare`.
 * Flare and Sunburst share token rates. The browser never supplies the price.
 *
 * The old standard edit was 10 credits for a 1K Nano Banana 2.1 edit (~$0.042
 * on fal for one 1K input, excluding thinking). These integers follow official
 * GPT Image 2.6 1024×1024 output-only estimates, with a little headroom for
 * the reference image at $8 / 1M input tokens:
 *   low    ~$0.02469 → 6
 *   medium ~$0.04347 → 10  (default; closest to the old 1K edit)
 *   high   ~$0.05268 → 13
 *   xhigh  ~$0.09366 → 22
 *   max    ~$0.21072 → 50
 *
 * Pricing packs stay 200 / 500 / 1200 credits. `image_size: auto` keeps the
 * source aspect ratio; the table assumes a ~1024px output.
 */
// Customer prices belong to this site, not to the SDK model catalog.
const QUALITY_CREDITS = {
  low: 6,
  medium: 10,
  high: 13,
  xhigh: 22,
  max: 50,
} as const;
export const PHOTO_EDIT_QUALITIES = GPT_IMAGE_QUALITIES.map((option) => ({
  ...option,
  credits: QUALITY_CREDITS[option.id],
}));

export type PhotoEditQuality = (typeof PHOTO_EDIT_QUALITIES)[number]['id'];

export const DEFAULT_PHOTO_EDIT_QUALITY: PhotoEditQuality =
  GPT_IMAGE_DEFAULT_QUALITY;

/**
 * Fal GPT Image 2.6 `image_size` presets (named enums only — no 3:2 / 2:3).
 * Homepage Photo Editor / Text to Image and Image to Image share these.
 * Default `auto` keeps the source aspect (edit) or lets the model pick (t2i).
 */
// Compatibility mapping: the current API and saved tasks use Fal preset names.
// SDK model definitions use canonical aspect ratios shared across providers.
const LEGACY_ASPECTS = {
  auto: { id: 'auto', icon: 'landscape' },
  '1:1': { id: 'square', icon: 'square' },
  '4:3': { id: 'landscape_4_3', icon: 'landscape_4_3' },
  '3:4': { id: 'portrait_4_3', icon: 'portrait_4_3' },
  '16:9': { id: 'landscape_16_9', icon: 'landscape_16_9' },
  '9:16': { id: 'portrait_16_9', icon: 'portrait_16_9' },
} as const satisfies Record<
  (typeof GPT_IMAGE_ASPECT_RATIOS)[number],
  { id: string; icon: string }
>;
export const PHOTO_IMAGE_SIZES = GPT_IMAGE_ASPECT_RATIOS.map((label) => ({
  ...LEGACY_ASPECTS[label],
  label,
}));

export type PhotoImageSize = (typeof PHOTO_IMAGE_SIZES)[number]['id'];

export const DEFAULT_PHOTO_IMAGE_SIZE: PhotoImageSize =
  LEGACY_ASPECTS[GPT_IMAGE_DEFAULT_ASPECT_RATIO].id;

export function isPhotoImageSize(value: unknown): value is PhotoImageSize {
  return (
    typeof value === 'string' &&
    PHOTO_IMAGE_SIZES.some((item) => item.id === value)
  );
}

export class PhotoImageSizeError extends Error {
  constructor() {
    super('Choose a valid aspect ratio: auto, 1:1, 4:3, 3:4, 16:9, or 9:16');
    this.name = 'PhotoImageSizeError';
  }
}

/** Validate a client image_size for text-to-image. Defaults to `auto`. */
export function photoImageSize(value: unknown): PhotoImageSize {
  if (value === undefined || value === null || value === '') {
    return DEFAULT_PHOTO_IMAGE_SIZE;
  }
  if (!isPhotoImageSize(value)) throw new PhotoImageSizeError();
  return value;
}

/**
 * Output resolution tier. Fal has no `1k|2k|4k` enum — we map aspect + tier to
 * `image_size` (named preset at 1K, or `{width,height}` at 2K/4K).
 *
 * Credit multipliers follow Fal token cost (~2× at 2K, ~3.3× at 4K square) with
 * headroom for reference-image input on edits: 1 / 2 / 4.
 */
const RESOLUTION_MULTIPLIERS = { '1k': 1, '2k': 2, '4k': 4 } as const;
export const PHOTO_RESOLUTIONS = GPT_IMAGE_RESOLUTIONS.map((option) => ({
  ...option,
  creditMultiplier: RESOLUTION_MULTIPLIERS[option.id],
}));
const PHOTO_PRICING: PricingRule = {
  kind: 'matrix',
  fields: ['quality', 'resolution'],
  rows: PHOTO_EDIT_QUALITIES.flatMap((quality) =>
    PHOTO_RESOLUTIONS.map((resolution) => ({
      values: [quality.id, resolution.id],
      credits: quality.credits * resolution.creditMultiplier,
    }))
  ),
};

export type PhotoResolution = (typeof PHOTO_RESOLUTIONS)[number]['id'];

export const DEFAULT_PHOTO_RESOLUTION: PhotoResolution =
  GPT_IMAGE_DEFAULT_RESOLUTION;

/** Concrete pixels for 2K/4K. 1K keeps Fal named presets / `auto`. */
const RESOLUTION_PIXELS: Record<
  PhotoImageSize,
  Record<'2k' | '4k', readonly [number, number]>
> = {
  // auto at higher tiers: square fallback (source aspect only via `auto` at 1K)
  auto: { '2k': [2048, 2048], '4k': [2880, 2880] },
  square: { '2k': [2048, 2048], '4k': [2880, 2880] },
  landscape_4_3: { '2k': [2048, 1536], '4k': [3264, 2448] },
  portrait_4_3: { '2k': [1536, 2048], '4k': [2448, 3264] },
  landscape_16_9: { '2k': [2048, 1152], '4k': [3840, 2160] },
  portrait_16_9: { '2k': [1152, 2048], '4k': [2160, 3840] },
};

export type FalImageSizeValue =
  PhotoImageSize | { width: number; height: number };

export function isSupportedGazeRatio(value: unknown): value is number {
  return typeof value === 'number' && value >= 1 / 3 && value <= 3;
}

/** Map UI aspect + resolution to Fal `image_size`. */
export function resolveFalImageSize(
  aspect: PhotoImageSize,
  resolution: PhotoResolution,
  sourceRatio?: number
): FalImageSizeValue {
  if (resolution === '1k') return aspect;
  if (aspect === 'auto' && sourceRatio !== undefined) {
    if (!isSupportedGazeRatio(sourceRatio))
      throw new Error('Invalid source aspect ratio');
    // Keep the existing tier's pixel budget and align dimensions to 16px.
    const ratio = Math.max(sourceRatio, 1 / sourceRatio);
    const maxSide = RESOLUTION_PIXELS.landscape_16_9[resolution][0];
    const budget = RESOLUTION_PIXELS.square[resolution][0] ** 2;
    const longSide = Math.min(
      maxSide,
      16 * Math.floor(Math.sqrt(budget * ratio) / 16)
    );
    const shortSide =
      16 *
      Math.min(
        Math.round(longSide / ratio / 16),
        Math.floor(budget / longSide / 16)
      );
    return sourceRatio >= 1
      ? { width: longSide, height: shortSide }
      : { width: shortSide, height: longSide };
  }
  const [width, height] = RESOLUTION_PIXELS[aspect][resolution];
  return { width, height };
}

export function isPhotoResolution(value: unknown): value is PhotoResolution {
  return (
    typeof value === 'string' &&
    PHOTO_RESOLUTIONS.some((item) => item.id === value)
  );
}

export class PhotoResolutionError extends Error {
  constructor() {
    super('Choose a valid resolution: 1K, 2K, or 4K');
    this.name = 'PhotoResolutionError';
  }
}

export function photoResolution(value: unknown): PhotoResolution {
  if (value === undefined || value === null || value === '') {
    return DEFAULT_PHOTO_RESOLUTION;
  }
  if (!isPhotoResolution(value)) throw new PhotoResolutionError();
  return value;
}

/** Medium / standard edit at 1K. Other qualities use `photoEditCharge`. */
export const EDIT_CREDITS = PHOTO_EDIT_QUALITIES.find(
  (item) => item.id === DEFAULT_PHOTO_EDIT_QUALITY
)!.credits;

export const REPLICATE_EDIT_MODEL = 'openai/gpt-image-2.6-flare';
export const FAL_EDIT_MODEL = 'openai/gpt-image-2.6/flare/edit';
/** Max source photos per edit (GPT Image accepts up to 16; keep UI modest). */
export const MAX_PHOTO_INPUT_IMAGES = GPT_IMAGE_MAX_REFERENCES;
/** Homepage text-to-image (no source photo). Same Flare family / quality table as edit. */
export const FAL_TEXT_TO_IMAGE_MODEL =
  'openai/gpt-image-2.6/flare/text-to-image';
/** Dedicated segmentation model: real alpha-channel PNG rather than a generated backdrop. */
export const FAL_BACKGROUND_REMOVAL_MODEL = 'fal-ai/bria/background/remove';
/** Fixed server-side cost (model charges about $0.018 per unprompted image). */
export const BACKGROUND_REMOVAL_CREDITS = 4;
/** Public display name for the underlying image model (compliance / UI). */
export const PHOTO_EDIT_MODEL_LABEL = gptImage26.name;

/**
 * After this age, pending/processing photo edits are forced to failed (credits
 * refunded) even if the browser stopped polling. GPT Image jobs usually finish
 * in well under a minute; 15 minutes covers provider queues and late webhooks
 * when submit never stored a provider task id (timeout / lost response),
 * without holding credits forever.
 */
export const PHOTO_EDIT_STALE_MS = 15 * 60_000;
/**
 * Same window as stale settle. Unconfirmed submits leave `task_id` null and
 * wait for a webhook; failing them at 3 minutes would race a late success
 * callback. Cron / list reconcile use this too.
 */
export const PHOTO_EDIT_MISSING_PROVIDER_ID_MS = PHOTO_EDIT_STALE_MS;

/** Reject oversized provider webhook bodies (public endpoint). */
export const PHOTO_EDIT_WEBHOOK_MAX_BODY_BYTES = 1024 * 1024;

export function isPhotoEditQuality(value: unknown): value is PhotoEditQuality {
  return (
    typeof value === 'string' &&
    PHOTO_EDIT_QUALITIES.some((item) => item.id === value)
  );
}

export class PhotoEditQualityError extends Error {
  constructor() {
    super('Choose a valid quality: low, medium, high, xhigh, or max');
    this.name = 'PhotoEditQualityError';
  }
}

/**
 * Credits for a validated quality × resolution. Client credit amounts are
 * ignored — only these server tables decide the charge.
 */
export function photoEditCharge(
  quality: unknown,
  resolution: unknown = DEFAULT_PHOTO_RESOLUTION
): {
  quality: PhotoEditQuality;
  resolution: PhotoResolution;
  credits: number;
} {
  if (!isPhotoEditQuality(quality)) throw new PhotoEditQualityError();
  const resolvedResolution = photoResolution(resolution);
  return {
    quality,
    resolution: resolvedResolution,
    credits: quoteCredits(PHOTO_PRICING, {
      quality,
      resolution: resolvedResolution,
    }),
  };
}

export const PHOTO_GENERATOR_PRICING_VERSION = 'photo-generator-v1';
export const NANO_BANANA_MODEL_ID = nanoBanana2.id;
export const NANO_BANANA_21_MODEL_ID = nanoBanana21.id;
export const NANO_BANANA_3_MODEL_ID = nanoBanana3.id;
export const NANO_BANANA_PRO_MODEL_ID = nanoBananaPro.id;
export function supportsPhotoModelSelection(tool: string): boolean {
  return tool === 'general' || tool === 'image-to-image';
}

/** Site tariff: one PNG; no web search or additional generation rounds. */
function resolutionTariff(
  credits: readonly [number, number, number]
): PricingRule {
  return {
    kind: 'matrix',
    fields: ['resolution'],
    rows: ['1k', '2k', '4k'].map((resolution, index) => ({
      values: [resolution],
      credits: credits[index],
    })),
  };
}
// 2.1 uses token billing with minimal thinking; these are site prices, not guaranteed provider costs.
// Pro is $0.15 for 1K/2K, $0.30 for 4K per Fal's published tariff.
const NANO_TARIFFS = new Map<string, PricingRule>([
  [NANO_BANANA_MODEL_ID, resolutionTariff([20, 30, 40])],
  [NANO_BANANA_21_MODEL_ID, resolutionTariff([10, 15, 35])],
  // Same Fal token rates as 2.1; provisional until real usage is measured.
  [NANO_BANANA_3_MODEL_ID, resolutionTariff([10, 15, 35])],
  [NANO_BANANA_PRO_MODEL_ID, resolutionTariff([40, 40, 80])],
]);

export function quotePhotoGenerator(
  modelId: string,
  params: Readonly<Record<string, FieldValue>>
): number {
  PHOTO_GENERATOR_REGISTRY.get(modelId);
  const tariff = NANO_TARIFFS.get(modelId);
  if (tariff) return quoteCredits(tariff, params);
  if (modelId === PHOTO_GENERATOR_DEFAULT_MODEL_ID)
    return photoEditCharge(params.quality, params.resolution).credits;
  throw new Error('Missing model tariff');
}

export type ToolConfig = {
  slug: string;
  title: string;
  heading: string;
  description: string;
  category: string;
  examplePrompt: string;
  limitations: string;
  steps: string[];
};

export const PHOTO_TOOLS: ToolConfig[] = [
  {
    slug: 'remove-background',
    title: 'AI Background Remover',
    heading: 'Remove Image Backgrounds Online',
    description:
      'Remove the background from a portrait or product photo and download a transparent PNG cutout. No manual masking needed.',
    category: 'Remove & Clean Up',
    examplePrompt: 'Remove the background and preserve the original subject.',
    limitations:
      'Fine hair, sheer materials, reflective edges and crowded scenes can need a second pass or manual cleanup.',
    steps: [
      'Upload a JPG, PNG or WebP photo.',
      'Click Remove Background to isolate the main subject.',
      'Inspect the transparent cutout and download it as PNG.',
    ],
  },
  {
    slug: 'remove-object',
    title: 'AI Object Remover',
    heading: 'Remove Objects from Photos with AI',
    description:
      'Remove unwanted objects from photos with a plain-language prompt. Reconstruct backgrounds naturally, then review edges and shadows before you download.',
    category: 'Remove & Clean Up',
    examplePrompt:
      'Remove the unwanted object in the background. Reconstruct the background naturally and keep everything else unchanged.',
    limitations:
      'Crowded backgrounds, shadows, and objects overlapping a subject may require more than one attempt.',
    steps: [
      'Upload a photo with the unwanted object.',
      'Describe which object to remove.',
      'Review the result and download or edit again.',
    ],
  },
  {
    slug: 'change-background',
    title: 'Photo Background Changer',
    heading: 'Change Your Photo Background with AI',
    description:
      'Cut out the original subject with AI, then place it over a solid color, preset scene or your own background photo.',
    category: 'Replace & Transform',
    examplePrompt:
      'Remove the original background and preserve the person or product as a transparent cutout.',
    limitations:
      'Fine hair and transparent edges may need review; compositing does not automatically relight the subject.',
    steps: [
      'Upload the image.',
      'Prepare the cutout, then select a color, preset or your own background photo.',
      'Inspect the result and download a PNG.',
    ],
  },
  {
    slug: 'enhance-photo',
    title: 'AI Photo Enhancer',
    heading: 'Enhance Photos with a Simple AI Prompt',
    description:
      'Enhance lighting, clarity, and colors with a simple AI prompt. Aim for natural-looking results and always compare details before downloading.',
    category: 'Enhance & Retouch',
    examplePrompt:
      'Improve the image lighting, sharpness and colors while keeping the photo natural and preserving all facial and product details.',
    limitations:
      'Generative enhancement can change small details. It is not lossless reconstruction.',
    steps: [
      'Upload your photo.',
      'Choose a quality level and generate the enhancement.',
      'Compare the output carefully before downloading.',
    ],
  },
  {
    slug: 'edit-text',
    title: 'Photo Text Editor',
    heading: 'Edit Text in Image Online',
    description:
      'Change words already baked into a photo by describing the new lettering. AI redraws the text while keeping the rest of the image.',
    category: 'Edit & Retouch',
    examplePrompt: 'Replace "Blueberry Muffin" with "Cinnamon Roll".',
    limitations:
      'Very small type, long paragraphs and dense scripts may need a closer crop or a second pass. Font match is close, not identical.',
    steps: [
      'Upload a photo that already contains text.',
      'Quote the new words and say what must stay unchanged.',
      'Generate, zoom in on the lettering, then download or refine.',
    ],
  },
  {
    slug: 'eye-direction-changer',
    title: 'Eye Direction Changer',
    heading: 'AI Eye Direction Changer',
    description:
      'Make a portrait look at the camera or guide the gaze toward a detail in your picture.',
    category: 'Edit & Retouch',
    examplePrompt: 'Adjust both eyes to look directly into the camera lens.',
    limitations: 'Works best with a single clear face and both eyes open.',
    steps: [
      'Upload a portrait.',
      'Choose a gaze direction.',
      'Compare the eyes and download the result.',
    ],
  },
  {
    slug: 'image-to-image',
    title: 'AI Image to Image Editor',
    heading: 'Image to Image Online',
    description:
      'Upload a photo, describe the new look, and AI redraws style, light or setting while the composition stays put.',
    category: 'Replace & Transform',
    examplePrompt:
      'Turn this into a soft watercolour illustration — keep the pose and the framing.',
    limitations:
      'Heavy restyles can drift on faces, hands and small accessories. Style is described in words; there is no style-reference upload yet.',
    steps: [
      'Upload a JPG, PNG or WebP photo.',
      'Describe the new look and what must stay unchanged.',
      'Generate, compare before and after, then refine or download.',
    ],
  },
];

/**
 * Appended server-side for `edit-text` jobs. The client only collects the
 * short user instruction (change X to Y); these rules keep lettering edits
 * local and style-matched. Keep under ~700 chars so user text + suffix ≤ 2000.
 */
export const TEXT_EDIT_PROMPT_SUFFIX = `Edit only the text specified in the user's instruction.

- Render the replacement text exactly as provided, with correct spelling, capitalization, punctuation, and spacing.
- Match the original lettering's font or handwriting style, size, weight, color, spacing, and alignment as closely as possible.
- Preserve the original perspective, curvature, texture, lighting, and shadows so the new text blends naturally into the image.
- Keep all other text, objects, logos, colors, composition, and background unchanged.
- Do not add, remove, or rewrite anything beyond the requested text.
- If the new text has a different length, adjust only the replacement text to fit naturally within the original area.`;

/** Max length for the user-facing edit-text instruction before the suffix. */
export const TEXT_EDIT_USER_PROMPT_MAX = 1200;

const toolLinks: Record<string, string> = {
  'remove-background': '/ai-background-remover',
  'remove-object': '/ai-object-remover',
  'enhance-photo': '/ai-photo-enhancer',
  'change-background': '/photo-background-changer',
  'edit-text': '/photo-text-editor',
  'image-to-image': '/image-to-image/',
  'eye-direction-changer': '/eye-direction-changer',
};

export function photoToolHref(slug: string, fallback: string) {
  return toolLinks[slug] ?? fallback;
}

export function getPhotoTool(slug: string) {
  return PHOTO_TOOLS.find((t) => t.slug === slug);
}
