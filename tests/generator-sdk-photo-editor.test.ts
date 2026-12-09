import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  PHOTO_EDIT_QUALITIES,
  PHOTO_GENERATOR_REGISTRY,
  PHOTO_IMAGE_SIZES,
  PHOTO_RESOLUTIONS,
  photoEditCharge,
} from '../src/modules/photo-editor/config';
import { createRegistry } from '../src/sdk/ai-generator/core';
import { gptImage26, nanoBanana2 } from '../src/sdk/ai-generator/models';

const gpt = createRegistry([gptImage26]).get(gptImage26.id);

test('site registry does not expose the unintegrated candidate model', () => {
  assert.deepEqual(
    PHOTO_GENERATOR_REGISTRY.list().map((model) => model.id),
    [gptImage26.id]
  );
  assert.throws(
    () => PHOTO_GENERATOR_REGISTRY.get(nanoBanana2.id),
    /Unknown model/
  );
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
  const { PhotoGeneratorSettings } =
    await import('../src/components/photo-editor/photo-generator-settings');
  const noop = () => {};
  for (const workflow of ['image-to-image', 'text-to-image'] as const) {
    const markup = renderToStaticMarkup(
      createElement(PhotoGeneratorSettings, {
        workflow,
        edit: {
          quality: 'medium',
          resolution: '1k',
          imageSize: 'auto',
          loading: false,
          changeQuality: noop,
          changeResolution: noop,
          changeImageSize: noop,
        },
      })
    );
    const resolution = markup.indexOf('Image Resolution');
    const aspect = markup.indexOf('Aspect Ratio');
    const quality = markup.indexOf('>Quality<');
    assert.ok(resolution >= 0 && aspect > resolution && quality > aspect);
    assert.match(markup, /Everyday edits with a balanced cost/);
  }
});
