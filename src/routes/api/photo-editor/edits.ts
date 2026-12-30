import { createFileRoute } from '@tanstack/react-router';

import { AIMediaType } from '@/core/ai';
import { getAuth } from '@/core/auth';
import { envConfigs } from '@/config';
import { aiTask } from '@/config/db/schema';
import {
  AITaskStatus,
  createTask,
  findTask,
  getTasks,
  updateTask,
} from '@/modules/ai-tasks/service';
import { getAllConfigs } from '@/modules/config/service';
import {
  BACKGROUND_REMOVAL_CREDITS,
  DEFAULT_PHOTO_EDIT_QUALITY,
  getPhotoTool,
  isSupportedGazeRatio,
  MAX_PHOTO_INPUT_IMAGES,
  PHOTO_GENERATOR_DEFAULT_MODEL_ID,
  PHOTO_IMAGE_SIZES,
  photoEditCharge,
  PhotoEditQualityError,
  photoImageSize,
  PhotoImageSizeError,
  photoResolution,
  PhotoResolutionError,
  TEXT_EDIT_PROMPT_SUFFIX,
  TEXT_EDIT_USER_PROMPT_MAX,
  type PhotoImageSize,
  type PhotoResolution,
} from '@/modules/photo-editor/config';
import { preparePhotoGeneration } from '@/modules/photo-editor/generator-binding';
import {
  assertPromptAllowed,
  PromptSafetyError,
} from '@/modules/photo-editor/prompt-safety';
import {
  attachPhotoEditProviderTaskId,
  PhotoEditProviderIdError,
} from '@/modules/photo-editor/reconcile';
import {
  createPhotoProvider,
  getSelectedPhotoProvider,
  photoModelInput,
  photoTextToImageInput,
} from '@/modules/photo-editor/service';
import { taskModelName } from '@/modules/photo-editor/task-model';
import { verifyUploadToken } from '@/modules/photo-editor/upload-token';
import { photoEditWebhookCallbackUrl } from '@/modules/photo-editor/webhook-sign';
import { md5 } from '@/lib/hash';
import { enforceMinIntervalRateLimit } from '@/lib/rate-limit';
import { respData, respErr } from '@/lib/resp';

/**
 * Provider clearly refused the request (no billable job). Timeouts, 5xx, and
 * network blips are NOT definite — the supplier may still run and webhook.
 */
export function isDefiniteProviderReject(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  const statusMatch = /(?:status(?:\s*code)?\s*[:=]?\s*|HTTP\s+)(\d{3})/i.exec(
    message
  );
  if (statusMatch) {
    const code = Number(statusMatch[1]);
    return code >= 400 && code < 500 && code !== 408 && code !== 429;
  }
  return /not configured|unsupported image provider|api key is not configured|api token is not configured/i.test(
    message
  );
}

function clientStatus(status: string): string {
  if (status === AITaskStatus.SUCCESS) return 'success';
  if (status === AITaskStatus.FAILED || status === AITaskStatus.CANCELED) {
    return 'failed';
  }
  return 'pending';
}

async function sessionFor(request: Request) {
  return (await getAuth().api.getSession({ headers: request.headers }))?.user;
}

export async function POST({ request }: { request: Request }) {
  const user = await sessionFor(request);
  if (!user) return respErr('AUTH_REQUIRED', { status: 401 });
  const limited = enforceMinIntervalRateLimit(request, {
    keyPrefix: 'photo-edit',
    extraKey: user.id,
    intervalMs: 2000,
  });
  if (limited) return limited;

  let body: any;
  try {
    body = await request.json();
  } catch {
    return respErr('Invalid JSON');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body))
    return respErr('Invalid request');
  const requestedPrompt =
    typeof body.prompt === 'string' ? body.prompt.trim() : '';
  const imageUrlsRaw = Array.isArray(body.imageUrls)
    ? body.imageUrls
    : typeof body.imageUrl === 'string' && body.imageUrl
      ? [body.imageUrl]
      : [];
  const imageUrls: string[] = imageUrlsRaw
    .filter((url: unknown): url is string => typeof url === 'string')
    .map((url: string) => url.trim())
    .filter(Boolean);
  const imageUrl = imageUrls[0] || '';
  const uploadTokensRaw = Array.isArray(body.uploadTokens)
    ? body.uploadTokens
    : typeof body.uploadToken === 'string'
      ? [body.uploadToken]
      : [];
  const uploadTokens = uploadTokensRaw.map((token: unknown) =>
    typeof token === 'string' ? token : ''
  );
  const maskUrl = typeof body.maskUrl === 'string' ? body.maskUrl.trim() : '';
  const requestId = typeof body.requestId === 'string' ? body.requestId : '';
  const tool = typeof body.tool === 'string' ? body.tool : 'general';
  const isBackgroundRemoval = tool === 'remove-background';
  const isTextEdit = tool === 'edit-text';
  // Background removal ignores client prompts. Text edits keep the user's short
  // instruction and append server-side lettering rules so they cannot be stripped.
  let prompt: string;
  if (isBackgroundRemoval) {
    prompt = 'Remove the background and preserve the original subject.';
  } else if (isTextEdit) {
    if (
      !requestedPrompt ||
      requestedPrompt.length > TEXT_EDIT_USER_PROMPT_MAX
    ) {
      return respErr(
        `Describe the text change in 1–${TEXT_EDIT_USER_PROMPT_MAX} characters`
      );
    }
    prompt = `${requestedPrompt}\n\n${TEXT_EDIT_PROMPT_SUFFIX}`;
  } else {
    prompt = requestedPrompt;
  }
  if (!prompt || prompt.length > 2000)
    return respErr('Prompt must be 1–2000 characters');
  // Homepage general with no image → text-to-image. Dedicated tools still require a photo.
  const isTextToImage = tool === 'general' && imageUrls.length === 0;
  if (isTextToImage) {
    if (maskUrl) {
      return respErr('Mask is not supported for text-to-image', {
        status: 400,
      });
    }
  } else if (imageUrls.length > MAX_PHOTO_INPUT_IMAGES) {
    return respErr(`At most ${MAX_PHOTO_INPUT_IMAGES} images per edit`);
  } else if (
    !imageUrls.length ||
    imageUrls.some(
      (url) =>
        url.length > 2048 ||
        (!/^https?:\/\//.test(url) && !url.startsWith('/uploads/'))
    )
  ) {
    return respErr('Invalid image URL');
  }
  if (isBackgroundRemoval && imageUrls.length > 1) {
    return respErr('Background removal accepts one image');
  }
  if (maskUrl) {
    if (isBackgroundRemoval) {
      return respErr('Mask is not supported for this tool', { status: 400 });
    }
    if (
      maskUrl.length > 2048 ||
      (!/^https?:\/\//.test(maskUrl) && !maskUrl.startsWith('/uploads/'))
    ) {
      return respErr('Invalid mask URL', { status: 400 });
    }
  }
  if (!/^[a-zA-Z0-9_-]{12,100}$/.test(requestId))
    return respErr('Invalid request ID');
  if (tool !== 'general' && !getPhotoTool(tool))
    return respErr('Unsupported tool');

  // Legacy clients remain compatible. The new structured request is an
  // allowlisted model ID and canonical params, never an arbitrary endpoint/price.
  let prepared: ReturnType<typeof preparePhotoGeneration> | undefined;
  let sourceRatio: number | undefined;
  let imageSize: PhotoImageSize | undefined;
  let resolution: PhotoResolution | undefined;
  let charge: {
    credits: number;
    quality?: ReturnType<typeof photoEditCharge>['quality'];
    resolution?: PhotoResolution;
  };
  if (body.generator !== undefined) {
    try {
      prepared = preparePhotoGeneration({
        generator: body.generator,
        tool,
        prompt,
        imageUrls,
        maskUrl,
      });
      charge = { credits: prepared.credits };
      if (prepared.modelId === PHOTO_GENERATOR_DEFAULT_MODEL_ID) {
        imageSize = PHOTO_IMAGE_SIZES.find(
          (option) => option.label === prepared!.params.aspectRatio
        )?.id;
        resolution = photoResolution(prepared.params.resolution);
      }
    } catch (error) {
      return respErr(
        error instanceof Error ? error.message : 'Invalid generator request',
        { status: 400 }
      );
    }
  } else {
    if (!isBackgroundRemoval) {
      try {
        imageSize = photoImageSize(body.imageSize);
        resolution = photoResolution(body.resolution);
        if (tool === 'eye-direction-changer' && resolution !== '1k') {
          if (imageSize !== 'auto' || !isSupportedGazeRatio(body.sourceRatio)) {
            return respErr('Invalid source aspect ratio', { status: 400 });
          }
          sourceRatio = body.sourceRatio;
        }
      } catch (error) {
        if (
          error instanceof PhotoImageSizeError ||
          error instanceof PhotoResolutionError
        ) {
          return respErr(error.message, { status: 400 });
        }
        throw error;
      }
    }

    try {
      charge = isBackgroundRemoval
        ? {
            quality: DEFAULT_PHOTO_EDIT_QUALITY,
            resolution: '1k',
            credits: BACKGROUND_REMOVAL_CREDITS,
          }
        : photoEditCharge(body.quality, resolution);
    } catch (error) {
      if (
        error instanceof PhotoEditQualityError ||
        error instanceof PhotoResolutionError
      ) {
        return respErr(error.message, { status: 400 });
      }
      throw error;
    }
  }

  if (!isTextToImage) {
    let sourceOutputUrls: string[] | null = null;
    if (typeof body.sourceJobId === 'string') {
      const source = await findTask(body.sourceJobId);
      if (
        source?.userId === user.id &&
        source.status === AITaskStatus.SUCCESS
      ) {
        try {
          const output = JSON.parse(source.taskResult || '{}');
          sourceOutputUrls = Array.isArray(output.images)
            ? output.images
                .map((item: any) =>
                  typeof item?.imageUrl === 'string' ? item.imageUrl : ''
                )
                .filter(Boolean)
            : [];
        } catch {
          /* Invalid source job */
        }
      }
    }
    for (let i = 0; i < imageUrls.length; i++) {
      const url = imageUrls[i];
      const token =
        uploadTokens[i] || (i === 0 ? String(body.uploadToken || '') : '');
      let imageAuthorized = await verifyUploadToken(user.id, url, token);
      if (!imageAuthorized && sourceOutputUrls?.includes(url)) {
        imageAuthorized = true;
      }
      if (!imageAuthorized)
        return respErr('Upload or select an image you own', { status: 403 });
    }
  }

  if (maskUrl) {
    const maskAuthorized = await verifyUploadToken(
      user.id,
      maskUrl,
      String(body.maskUploadToken || '')
    );
    if (!maskAuthorized)
      return respErr('Upload a mask you own', { status: 403 });
  }

  const stableId = prepared
    ? 'edit_' + md5(user.id + ':generator-v1:' + requestId)
    : 'edit_' +
      md5(
        user.id +
          ':' +
          requestId +
          ':' +
          charge.quality +
          (imageSize ? ':' + imageSize : '') +
          (resolution ? ':' + resolution : '')
      );
  const matchesGeneratorRequest = (options: string | null | undefined) => {
    if (!prepared) return true;
    try {
      return (
        JSON.parse(options || '{}').generatorSignature === prepared.signature
      );
    } catch {
      return false;
    }
  };
  const previous = await findTask(stableId);
  if (previous) {
    if (previous.userId !== user.id)
      return respErr('Forbidden', { status: 403 });
    if (!matchesGeneratorRequest(previous.options))
      return respErr('Request ID already used with different parameters', {
        status: 409,
      });
    return respData({
      jobId: previous.id,
      status: previous.status,
      credits: previous.costCredits,
    });
  }

  // The current provider adapters need a publicly fetchable HTTPS input
  // image; R2 with no public domain would bill users for an inaccessible file.
  const configs = await getAllConfigs();
  if (!configs.r2_domain?.startsWith('https://')) {
    return respErr(
      'Photo editing is unavailable until an HTTPS R2 image domain is configured',
      { status: 503 }
    );
  }
  const provider =
    prepared?.providerRequest.provider ??
    (isBackgroundRemoval || isTextToImage
      ? 'fal'
      : await getSelectedPhotoProvider());
  let instance: Awaited<ReturnType<typeof createPhotoProvider>>;
  try {
    instance = await createPhotoProvider(
      provider,
      isBackgroundRemoval
        ? 'remove-background'
        : isTextToImage
          ? 'text-to-image'
          : 'edit',
      prepared?.providerRequest.endpoint
    );
  } catch {
    return respErr('Image editing service is not configured', { status: 503 });
  }

  // Pre-generation Waffo prompt scan (skip fixed server prompt for bg removal).
  // Fail-open on outage; block/review_required refuse before credits are taken.
  if (!isBackgroundRemoval) {
    try {
      await assertPromptAllowed(prompt, configs);
    } catch (error) {
      if (error instanceof PromptSafetyError) {
        return respErr(error.code, {
          status: error.code === 'PROMPT_BLOCKED' ? 400 : 503,
        });
      }
      throw error;
    }
  }

  let task: any;
  try {
    task = await createTask({
      id: stableId,
      userId: user.id,
      mediaType: 'image',
      provider,
      model: instance.model,
      prompt,
      costCredits: charge.credits,
      options: {
        ...(isTextToImage
          ? {}
          : {
              imageUrl,
              ...(imageUrls.length > 1 ? { imageUrls } : {}),
            }),
        tool,
        ...(prepared
          ? {
              generatorModelId: prepared.modelId,
              generatorWorkflow: prepared.workflow,
              generatorParams: prepared.params,
              generatorSignature: prepared.signature,
              quality: prepared.params.quality,
              resolution: prepared.params.resolution,
            }
          : { quality: charge.quality }),
        ...(sourceRatio ? { sourceRatio } : {}),
        ...(imageSize ? { imageSize } : {}),
        ...(resolution ? { resolution } : {}),
        ...(isTextToImage ? { mode: 'text-to-image' } : {}),
        ...(maskUrl ? { maskUrl } : {}),
      },
    });
  } catch (err: any) {
    if (/insufficient credits/i.test(err?.message || '')) {
      return respErr(
        user.isAnonymous ? 'GUEST_CREDITS_EXHAUSTED' : 'CREDITS_INSUFFICIENT',
        {
          status: user.isAnonymous ? 403 : 402,
        }
      );
    }
    return respErr(err?.message || 'Unable to reserve credits', {
      status: 400,
    });
  }
  if (task.alreadyExisted) {
    if (!matchesGeneratorRequest(task.options))
      return respErr('Request ID already used with different parameters', {
        status: 409,
      });
    return respData({
      jobId: task.id,
      status: task.status,
      credits: task.costCredits,
    });
  }

  let remoteTaskId: string | undefined;
  try {
    const callbackUrl = await photoEditWebhookCallbackUrl(
      envConfigs.app_url,
      provider,
      task.id
    );
    const remote = await instance.instance.generate({
      params: {
        mediaType: AIMediaType.IMAGE,
        model: instance.model,
        prompt,
        options:
          prepared?.providerRequest.options ??
          (isBackgroundRemoval
            ? { image_url: imageUrl }
            : isTextToImage
              ? photoTextToImageInput(charge.quality!, imageSize!, resolution!)
              : photoModelInput(
                  provider,
                  imageUrls,
                  charge.quality!,
                  maskUrl || undefined,
                  imageSize,
                  resolution,
                  sourceRatio
                )),
        async: true,
        callbackUrl,
      },
    });
    remoteTaskId = remote.taskId;
  } catch (error: unknown) {
    if (isDefiniteProviderReject(error)) {
      const message = error instanceof Error ? error.message : String(error);
      const cleaned = message.replace(/\s*\(status:\s*\d+\)\s*$/i, '').trim();
      await updateTask({
        taskId: task.id,
        status: AITaskStatus.FAILED,
        ...(cleaned ? { error: cleaned } : {}),
      });
      // Prefer Fal's content-policy / validation text over a generic line so
      // the homepage toast matches what the Fal dashboard shows.
      const userMessage = /content checker|content.?policy|flagged by/i.test(
        cleaned
      )
        ? `${cleaned} Credits were restored.`
        : isTextToImage
          ? 'Could not submit the generation. Credits were restored.'
          : 'Could not submit the edit. Credits were restored.';
      return respErr(userMessage, {
        status: 502,
      });
    }
    // Outcome uncertain (timeout / 5xx / network): leave pending so a late
    // webhook can still claim and settle. Do not refund or reopen later.
    console.warn(
      'Photo edit submit unconfirmed:',
      error instanceof Error ? error.message : error
    );
    return respData({
      jobId: task.id,
      status: 'pending',
      credits: charge.credits,
    });
  }

  try {
    // Never force status back to pending — webhook may already have settled.
    const current = await attachPhotoEditProviderTaskId(task.id, remoteTaskId!);
    return respData({
      jobId: current.id,
      status: clientStatus(current.status),
      credits: current.costCredits,
    });
  } catch (error: unknown) {
    if (
      error instanceof PhotoEditProviderIdError &&
      error.code === 'mismatch'
    ) {
      console.warn(
        'Photo edit provider id conflict after submit:',
        error.message
      );
    } else {
      console.warn(
        'Photo edit attach after submit failed:',
        error instanceof Error ? error.message : error
      );
    }
    // Provider already accepted the job — keep pending for webhook/poll.
    const current = await findTask(task.id);
    return respData({
      jobId: task.id,
      status: clientStatus(current?.status || AITaskStatus.PENDING),
      credits: task.costCredits,
    });
  }
}

export async function GET({ request }: { request: Request }) {
  const user = await sessionFor(request);
  if (!user) return respErr('Unauthorized', { status: 401 });
  const {
    PHOTO_EDIT_LIST_PROVIDER_BUDGET,
    reconcilePhotoEditTask,
    shouldReconcileOnList,
  } = await import('@/modules/photo-editor/reconcile');
  const tasks = await getTasks({
    userId: user.id,
    mediaType: 'image',
    limit: 30,
  });
  const now = Date.now();
  let providerBudget = PHOTO_EDIT_LIST_PROVIDER_BUDGET;
  const items = [];
  for (const t of tasks as Array<typeof aiTask.$inferSelect>) {
    if (!t.id.startsWith('edit_')) continue;
    const decision = shouldReconcileOnList(t, now, providerBudget);
    let settled = t;
    if (decision.reconcile) {
      settled = await reconcilePhotoEditTask(t, { now });
      if (decision.consumesProviderBudget) providerBudget -= 1;
    }
    let result: any = {};
    let opts: any = {};
    try {
      result = JSON.parse(settled.taskResult || '{}');
    } catch {
      /* ignore */
    }
    try {
      opts = JSON.parse(settled.options || '{}');
    } catch {
      /* ignore */
    }
    items.push({
      id: settled.id,
      status: settled.status,
      createdAt: settled.createdAt,
      prompt: settled.prompt,
      originalUrl: opts.imageUrl,
      resultUrl: result.images?.[0]?.imageUrl,
      credits: settled.costCredits,
      modelName: taskModelName(settled.model),
    });
  }
  return respData({ items });
}

export const Route = createFileRoute('/api/photo-editor/edits')({
  server: { handlers: { POST, GET } },
});
