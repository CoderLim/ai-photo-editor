import { FalProvider, ReplicateProvider, type AIProvider } from '@/core/ai';
import { getAllConfigs } from '@/modules/config/service';
import { getStorage } from '@/modules/storage/service';
import { isCloudflareWorker, isProduction } from '@/lib/env';

import {
  FAL_BACKGROUND_REMOVAL_MODEL,
  FAL_EDIT_MODEL,
  FAL_TEXT_TO_IMAGE_MODEL,
  REPLICATE_EDIT_MODEL,
  resolveFalImageSize,
  type FalImageSizeValue,
  type PhotoEditQuality,
  type PhotoImageSize,
  type PhotoResolution,
} from './config';

export type PhotoProviderTask = 'edit' | 'remove-background' | 'text-to-image';

export async function createPhotoProvider(
  provider: string,
  task: PhotoProviderTask = 'edit',
  boundFalEndpoint?: string
): Promise<{ instance: AIProvider; model: string }> {
  const configs = await getAllConfigs();
  if (provider === 'fal') {
    if (!configs.fal_api_key) throw new Error('fal API key is not configured');
    const model =
      boundFalEndpoint ??
      (task === 'remove-background'
        ? FAL_BACKGROUND_REMOVAL_MODEL
        : task === 'text-to-image'
          ? FAL_TEXT_TO_IMAGE_MODEL
          : FAL_EDIT_MODEL);
    return {
      instance: new FalProvider({ apiKey: configs.fal_api_key }),
      model,
    };
  }
  if (boundFalEndpoint) throw new Error('Unsupported image provider binding');
  if (task === 'remove-background')
    throw new Error('Background removal requires fal');
  if (task === 'text-to-image') throw new Error('Text-to-image requires fal');
  if (provider !== 'replicate') throw new Error('Unsupported image provider');
  if (!configs.replicate_api_token)
    throw new Error('Replicate API token is not configured');
  return {
    instance: new ReplicateProvider({ apiToken: configs.replicate_api_token }),
    model: REPLICATE_EDIT_MODEL,
  };
}

/** New photo edits always use fal (mask_url + token pricing). Replicate remains
 * for creating/reconciling historical tasks that already stored provider=replicate. */
export async function getSelectedPhotoProvider() {
  return 'fal' as const;
}

/**
 * Provider payload for GPT Image 2.6. Fal edit uses `image_urls`, `quality`,
 * and `image_size` (not Nano Banana's `resolution` / `aspect_ratio`).
 * Replicate's Flare model edits through `input_images` and the same `quality`
 * enum. `auto` keeps the source aspect ratio near a 1024px output.
 * Optional `maskUrl` maps to Fal `mask_url` (white = edit, black = keep).
 */
export function photoModelInput(
  provider: string,
  imageUrl: string | string[],
  quality: PhotoEditQuality,
  maskUrl?: string,
  imageSize: PhotoImageSize = 'auto',
  resolution: PhotoResolution = '1k',
  sourceRatio?: number
) {
  const imageUrls = (Array.isArray(imageUrl) ? imageUrl : [imageUrl]).filter(
    Boolean
  );
  if (!imageUrls.length) throw new Error('At least one image URL is required');
  const falSize: FalImageSizeValue = resolveFalImageSize(
    imageSize,
    resolution,
    sourceRatio
  );
  if (provider === 'fal') {
    return {
      image_urls: imageUrls,
      image_size: falSize,
      quality,
      num_images: 1,
      output_format: 'png',
      ...(maskUrl ? { mask_url: maskUrl } : {}),
    };
  }
  if (provider === 'replicate') {
    // Historical Replicate path only — new edits use fal. Keep auto sizing.
    return {
      input_images: imageUrls,
      aspect_ratio: 'auto',
      quality,
      number_of_images: 1,
      output_format: 'png',
    };
  }
  throw new Error('Unsupported image provider');
}

/** Fal GPT Image 2.6 Flare text-to-image — no source image. */
export function photoTextToImageInput(
  quality: PhotoEditQuality,
  imageSize: PhotoImageSize = 'auto',
  resolution: PhotoResolution = '1k'
) {
  return {
    image_size: resolveFalImageSize(imageSize, resolution),
    quality,
    num_images: 1,
    output_format: 'png' as const,
  };
}

export async function persistPhotoOutput(sourceUrl: string, taskId: string) {
  const storage = await getStorage();
  if (!storage) {
    // Local/dev only. Production and Cloudflare Workers must not mark success
    // with a temporary provider URL that can disappear. Workers builds usually
    // set NODE_ENV=production; also gate on the runtime detect as a backup.
    if (isProduction || isCloudflareWorker) {
      throw new Error('Photo storage is not configured');
    }
    return sourceUrl;
  }
  // Deterministic key so concurrent webhook/poll settlers overwrite one object
  // instead of leaving orphan uploads.
  const saved = await storage.downloadAndUpload({
    url: sourceUrl,
    key: 'photo-editor/' + taskId + '.png',
    contentType: 'image/png',
  });
  if (!saved.success || !saved.url)
    throw new Error('Failed to store edited photo');
  return saved.url;
}
