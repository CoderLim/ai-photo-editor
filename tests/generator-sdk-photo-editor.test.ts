import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  PHOTO_EDIT_QUALITIES,
  PHOTO_GENERATOR_DEFAULT_MODEL_ID,
  PHOTO_GENERATOR_PRICING_VERSION,
  PHOTO_GENERATOR_REGISTRY,
  PHOTO_IMAGE_SIZES,
  PHOTO_RESOLUTIONS,
  photoEditCharge,
  quotePhotoGenerator,
  resolveFalImageSize,
} from '../src/modules/photo-editor/config';
import { createRegistry } from '../src/sdk/ai-generator/core';
import {
  gptImage26,
  nanoBanana2,
  nanoBanana3,
  nanoBanana21,
  nanoBananaPro,
} from '../src/sdk/ai-generator/models';

const gpt = createRegistry([gptImage26]).get(gptImage26.id);

test('site registry enables only supported single-output model profiles', () => {
  assert.deepEqual(
    PHOTO_GENERATOR_REGISTRY.list().map((model) => model.id),
    [
      gptImage26.id,
      nanoBanana2.id,
      nanoBanana21.id,
      nanoBananaPro.id,
      nanoBanana3.id,
    ]
  );
  const nano = PHOTO_GENERATOR_REGISTRY.get(nanoBanana2.id);
  const spec = nano.workflows['image-to-image'];
  assert.equal(spec.slots.referenceImages.max, 8);
  assert.equal(Object.hasOwn(spec.slots, 'mask'), false);
  assert.equal(Object.hasOwn(spec.fields, 'outputCount'), false);
  assert.equal(Object.hasOwn(spec.fields, 'outputFormat'), false);
});

test('legacy Photo Editor config and charges remain stable and follow the SDK capability profile', () => {
  assert.deepEqual(
    PHOTO_IMAGE_SIZES.map((option) => option.id),
    [
      'auto',
      'square',
      'landscape_4_3',
      'portrait_4_3',
      'landscape_16_9',
      'portrait_16_9',
    ]
  );
  const expected = [6, 10, 13, 22, 50];
  for (const [index, quality] of PHOTO_EDIT_QUALITIES.entries()) {
    for (const [tier, resolution] of PHOTO_RESOLUTIONS.entries()) {
      assert.equal(
        photoEditCharge(quality.id, resolution.id).credits,
        expected[index] * [1, 2, 4][tier]
      );
    }
  }
  assert.deepEqual(
    PHOTO_IMAGE_SIZES.map((option) => option.label),
    gpt.workflows['image-to-image'].fields.aspectRatio.options?.map(
      (option) => option.value
    )
  );
});

test('homepage and image-to-image settings preserve the existing control order', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { PhotoGeneratorSettings, PhotoGeneratorModelSelector } =
    await import('../src/components/photo-editor/photo-generator-settings');
  const noop = () => {};
  for (const workflow of ['image-to-image', 'text-to-image'] as const) {
    const markup = renderToStaticMarkup(
      createElement(
        ({ edit, workflow }: Parameters<typeof PhotoGeneratorSettings>[0]) =>
          createElement(
            'div',
            null,
            createElement(PhotoGeneratorModelSelector, { edit, workflow }),
            createElement('div', null, 'Image Upload'),
            createElement('div', null, 'Prompt'),
            createElement(PhotoGeneratorSettings, { edit, workflow })
          ),
        {
          workflow,
          edit: {
            quality: 'medium',
            resolution: '1k',
            imageSize: 'auto',
            loading: false,
            changeQuality: noop,
            changeResolution: noop,
            changeImageSize: noop,
            modelId: PHOTO_GENERATOR_DEFAULT_MODEL_ID,
            modelSelectionEnabled: true,
            generatorParams: {
              quality: 'medium',
              resolution: '1k',
              aspectRatio: 'auto',
            },
            changeModel: noop,
            changeGeneratorParam: noop,
          },
        }
      )
    );
    const resolution = markup.indexOf('Image Resolution');
    const aspect = markup.indexOf('Aspect Ratio');
    const quality = markup.indexOf('>Quality<');
    assert.ok(markup.indexOf('>Model<') < markup.indexOf('Image Upload'));
    assert.ok(markup.indexOf('Image Upload') < markup.indexOf('Prompt'));
    assert.ok(
      markup.indexOf('Prompt') < resolution &&
        aspect > resolution &&
        quality > aspect
    );
    assert.equal((markup.match(/>Model</g) || []).length, 1);
    assert.match(markup, /class="sr-only">Model<\/span>/);
    assert.match(markup, /aria-labelledby=/);
    assert.match(markup, /image-models\/openai\.svg/);
    assert.match(markup, /Everyday edits with a balanced cost/);
  }
});

test('Nano Banana settings use its own fields and price without GPT quality controls', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { PhotoGeneratorSettings, PhotoGeneratorModelSelector } =
    await import('../src/components/photo-editor/photo-generator-settings');
  const noop = () => {};
  const markup = renderToStaticMarkup(
    createElement(
      ({ edit, workflow }: Parameters<typeof PhotoGeneratorSettings>[0]) =>
        createElement(
          'div',
          null,
          createElement(PhotoGeneratorModelSelector, { edit, workflow }),
          createElement('div', null, 'Image Upload'),
          createElement('div', null, 'Prompt'),
          createElement(PhotoGeneratorSettings, { edit, workflow })
        ),
      {
        edit: {
          quality: 'medium',
          resolution: '2k',
          imageSize: 'auto',
          loading: false,
          changeQuality: noop,
          changeResolution: noop,
          changeImageSize: noop,
          modelId: nanoBanana2.id,
          modelSelectionEnabled: true,
          generatorParams: { resolution: '2k', aspectRatio: '3:2' },
          changeModel: noop,
          changeGeneratorParam: noop,
        },
      }
    )
  );
  assert.match(markup, /Nano Banana 2/);
  assert.match(markup, /image-models\/google\.svg/);
  assert.match(markup, /3:2/);
  assert.doesNotMatch(markup, />Quality</);
  assert.equal(quotePhotoGenerator(nanoBanana2.id, { resolution: '1k' }), 20);
  assert.equal(quotePhotoGenerator(nanoBanana2.id, { resolution: '2k' }), 30);
  assert.equal(quotePhotoGenerator(nanoBanana2.id, { resolution: '4k' }), 40);
});

test('server binding validates workflow, model, pricing, parameters and input slots', async () => {
  const { preparePhotoGeneration } =
    await import('../src/modules/photo-editor/generator-binding');
  const input = {
    generator: {
      modelId: nanoBanana2.id,
      params: { aspectRatio: '3:2', resolution: '2k' },
      pricingVersion: PHOTO_GENERATOR_PRICING_VERSION,
    },
    tool: 'general',
    prompt: 'Change the background',
    imageUrls: ['https://example.test/image.png'],
    maskUrl: '',
  };
  const edit = preparePhotoGeneration(input);
  assert.equal(edit.providerRequest.endpoint, 'fal-ai/nano-banana-2/edit');
  assert.deepEqual(edit.providerRequest.options, {
    aspect_ratio: '3:2',
    resolution: '2K',
    num_images: 1,
    output_format: 'png',
    limit_generations: true,
    image_urls: input.imageUrls,
  });
  assert.equal(edit.credits, 30);
  assert.equal(
    preparePhotoGeneration({ ...input, imageUrls: [] }).providerRequest
      .endpoint,
    'fal-ai/nano-banana-2'
  );
  assert.throws(
    () => preparePhotoGeneration({ ...input, maskUrl: 'mask' }),
    /Unsupported media slot/
  );
  assert.throws(
    () => preparePhotoGeneration({ ...input, tool: 'remove-background' }),
    /Unsupported generator request/
  );
  assert.throws(
    () =>
      preparePhotoGeneration({
        ...input,
        generator: { ...input.generator, pricingVersion: 'old' },
      }),
    /Pricing changed/
  );
  assert.throws(
    () =>
      preparePhotoGeneration({
        ...input,
        generator: { ...input.generator, modelId: 'untrusted/model' },
      }),
    /Unknown model/
  );
  assert.throws(
    () =>
      preparePhotoGeneration({
        ...input,
        generator: {
          ...input.generator,
          params: { ...input.generator.params, outputCount: 4 },
        },
      }),
    /Unsupported field/
  );
});

test('every enabled model variant maps both workflows to an explicit Fal endpoint and tariff', async () => {
  const { preparePhotoGeneration } =
    await import('../src/modules/photo-editor/generator-binding');
  const variants = [
    {
      id: nanoBanana3.id,
      endpoint: 'google/nano-banana-3',
      prices: [10, 15, 35],
    },
    {
      id: nanoBanana21.id,
      endpoint: 'google/nano-banana-2.1',
      prices: [10, 15, 35],
    },
    {
      id: nanoBananaPro.id,
      endpoint: 'fal-ai/nano-banana-pro',
      prices: [40, 40, 80],
    },
    {
      id: nanoBanana2.id,
      endpoint: 'fal-ai/nano-banana-2',
      prices: [20, 30, 40],
    },
  ];
  for (const variant of variants) {
    for (const [index, resolution] of ['1k', '2k', '4k'].entries()) {
      for (const imageUrls of [[], ['https://example.test/ref.png']]) {
        const prepared = preparePhotoGeneration({
          generator: {
            modelId: variant.id,
            params: { resolution, aspectRatio: '3:2' },
            pricingVersion: PHOTO_GENERATOR_PRICING_VERSION,
          },
          tool: 'general',
          prompt: 'A photo',
          imageUrls,
          maskUrl: '',
        });
        assert.equal(
          prepared.providerRequest.endpoint,
          variant.endpoint + (imageUrls.length ? '/edit' : '')
        );
        assert.equal(prepared.credits, variant.prices[index]);
        assert.equal(prepared.providerRequest.options.num_images, 1);
        assert.equal(prepared.providerRequest.options.output_format, 'png');
        assert.equal(prepared.providerRequest.options.limit_generations, true);
        if (variant.id === nanoBanana21.id || variant.id === nanoBanana3.id) {
          assert.equal(
            prepared.providerRequest.options.thinking_level,
            'minimal'
          );
          assert.equal(
            prepared.providerRequest.options.enable_web_search,
            false
          );
        }
      }
    }
  }
  assert.equal(
    PHOTO_GENERATOR_REGISTRY.listFamilies()[1].defaultModelId,
    nanoBanana3.id
  );
  assert.deepEqual(
    PHOTO_GENERATOR_REGISTRY.listFamilies()[1].models.map((model) => model.id),
    [nanoBanana3.id, nanoBanana21.id, nanoBanana2.id, nanoBananaPro.id]
  );
});

test('generation history labels persisted endpoints, including historical models and unknown models', async () => {
  const { taskModelName } =
    await import('../src/modules/photo-editor/task-model');
  for (const [endpoint, name] of [
    ['openai/gpt-image-2.6/flare/edit', 'GPT Image 2.6'],
    ['openai/gpt-image-2.6/flare/text-to-image', 'GPT Image 2.6'],
    ['openai/gpt-image-2.6-flare', 'GPT Image 2.6'],
    ['google/nano-banana-3', 'Nano Banana 3'],
    ['google/nano-banana-3/edit', 'Nano Banana 3'],
    ['google/nano-banana-2.1', 'Nano Banana 2.1'],
    ['google/nano-banana-2.1/edit', 'Nano Banana 2.1'],
    ['fal-ai/nano-banana-2/edit', 'Nano Banana 2'],
    ['fal-ai/nano-banana-pro/edit', 'Nano Banana Pro'],
    ['fal-ai/bria/background/remove', 'BRIA Background Removal'],
    ['unknown/provider-model', 'unknown/provider-model'],
    ['constructor', 'constructor'],
  ])
    assert.equal(taskModelName(endpoint), name);
  assert.equal(taskModelName(null), null);
});

test('gaze edits preserve source proportions within the selected pixel budget', () => {
  assert.equal(resolveFalImageSize('auto', '1k'), 'auto');
  assert.deepEqual(resolveFalImageSize('auto', '2k'), {
    width: 2048,
    height: 2048,
  });
  assert.deepEqual(resolveFalImageSize('auto', '4k', 9 / 16), {
    width: 2160,
    height: 3840,
  });
  for (const resolution of ['2k', '4k'] as const) {
    for (const ratio of [
      1 / 3,
      9 / 16,
      2 / 3,
      3 / 4,
      4 / 5,
      1,
      4 / 3,
      16 / 9,
      3,
    ]) {
      const size = resolveFalImageSize('auto', resolution, ratio);
      assert.ok(typeof size === 'object');
      assert.ok(Math.abs(size.width / size.height / ratio - 1) < 0.012);
      assert.equal((size.width | size.height) % 16, 0);
      assert.ok(
        size.width * size.height <= (resolution === '2k' ? 2048 : 2880) ** 2
      );
    }
    for (const bad of [NaN, Infinity, 0, -1, 4])
      assert.throws(() => resolveFalImageSize('auto', resolution, bad));
  }
  assert.deepEqual(
    PHOTO_RESOLUTIONS.map((r) => photoEditCharge('medium', r.id).credits),
    [10, 20, 40]
  );
});
