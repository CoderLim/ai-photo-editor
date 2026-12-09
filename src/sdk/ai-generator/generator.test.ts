import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  assertDraft,
  assertReady,
  availableValues,
  createRegistry,
  createState,
  getWorkflow,
  quoteCredits,
  updateState,
  validateMediaFile,
  type ModelDefinition,
} from './core';
import { gptImage26, nanoBanana2 } from './models';
import { GeneratorFields } from './react';

const registry = createRegistry([gptImage26, nanoBanana2]);
const gpt = registry.get(gptImage26.id);
const nano = registry.get(nanoBanana2.id);

test('catalog registration is explicit and separate from the site allowlist', () => {
  assert.equal(registry.list().length, 2);
  assert.throws(() => createRegistry([gpt, gpt]), /Duplicate model/);
  assert.throws(() => registry.get('constructor'), /Unknown model/);
});

test('switching models preserves compatible draft data and removes unsupported fields and masks', () => {
  const first = updateState(createState(gpt), gpt, {
    prompt: 'Change the background',
    inputs: { referenceImages: ['image-a', 'image-b'], mask: ['mask-a'] },
    params: { quality: 'high', resolution: '2k', aspectRatio: '4:3' },
  });
  assertReady(first, gpt);
  const next = updateState(first, nano);
  assertReady(next, nano);
  assert.equal(next.prompt, first.prompt);
  assert.deepEqual(next.inputs.referenceImages, first.inputs.referenceImages);
  assert.equal(Object.hasOwn(next.inputs, 'mask'), false);
  assert.equal(Object.hasOwn(next.params, 'quality'), false);
  assert.equal(next.params.resolution, '2k');
  assert.equal(next.params.aspectRatio, '4:3');
  assert.equal(next.params.outputCount, 1);
  const back = updateState(next, gpt);
  assert.equal(back.params.quality, 'medium');
  assert.equal(Object.hasOwn(back.params, 'outputCount'), false);
});

test('switching to text-to-image discards references and masks, preserves prompt and valid parameters', () => {
  const edit = updateState(createState(gpt), gpt, {
    prompt: 'A mountain',
    inputs: { referenceImages: ['img'], mask: ['mask'] },
    params: { quality: 'high' },
  });
  const text = updateState(edit, gpt, { workflow: 'text-to-image' });
  assert.deepEqual(text.inputs, {});
  assert.equal(text.params.quality, 'high');
  assertReady(text, gpt);
});

test('normalization truncates excess references when moving to a narrower profile', () => {
  const draft = updateState(createState(nano), nano, {
    prompt: 'Edit these',
    inputs: {
      referenceImages: Array.from({ length: 14 }, (_, i) => 'image-' + i),
    },
  });
  assert.equal(draft.inputs.referenceImages.length, 14);
  const next = updateState(draft, gpt);
  assert.equal(next.inputs.referenceImages.length, 8);
  assertReady(next, gpt);
});

test('strict validation rejects forged model, fields, masks, parameters and missing media', () => {
  const draft = createState(nano);
  assert.throws(() => assertReady(draft, nano), /Invalid prompt/);
  assert.throws(
    () => assertReady({ ...draft, prompt: 'Edit' }, nano),
    /Missing media slot/
  );
  const ready = updateState(draft, nano, {
    prompt: 'Edit',
    inputs: { referenceImages: ['image'] },
  });
  assertReady(ready, nano);
  assert.throws(
    () => assertDraft({ ...ready, modelId: gpt.id }, nano),
    /Model mismatch/
  );
  assert.throws(
    () =>
      assertDraft(
        { ...ready, params: { ...ready.params, quality: 'max' } },
        nano
      ),
    /Unsupported field/
  );
  assert.throws(
    () =>
      assertDraft(
        { ...ready, params: { ...ready.params, resolution: 'bad' } },
        nano
      ),
    /Invalid field/
  );
  assert.throws(
    () =>
      assertDraft(
        { ...ready, inputs: { ...ready.inputs, mask: ['mask'] } },
        nano
      ),
    /Unsupported media slot/
  );
  assert.throws(
    () => assertDraft({ ...ready, inputs: { referenceImages: [' '] } }, nano),
    /Invalid media slot/
  );
  assert.throws(
    () => assertReady({ ...ready, prompt: 'x'.repeat(2001) }, nano),
    /Invalid prompt/
  );
  assert.throws(() => createState(gpt, '__proto__'), /Unsupported workflow/);
});

const video: ModelDefinition = {
  id: 'test-video',
  name: 'Video test fixture',
  family: 'test',
  mediaType: 'video',
  defaultWorkflow: 'first-frame',
  workflows: {
    'first-frame': {
      label: 'First Frame',
      prompt: { required: true, maxChars: 100 },
      slots: {
        startFrame: {
          label: 'First Frame',
          min: 1,
          max: 1,
          accept: ['image/png'],
          maxBytes: 1000,
        },
      },
      fields: {
        resolution: {
          label: 'Resolution',
          default: '720p',
          options: [
            { value: '720p', label: '720p' },
            { value: '1080p', label: '1080p' },
          ],
        },
        duration: {
          label: 'Duration',
          default: 10,
          options: [5, 10, 15].map((value) => ({
            value,
            label: String(value),
          })),
        },
        audio: { label: 'Audio', default: false },
      },
      constraints: [
        {
          when: { field: 'resolution', equals: '1080p' },
          field: 'duration',
          allowedValues: [5],
        },
      ],
    },
  },
};

test('video field constraints and media slots are configuration driven', () => {
  const model = createRegistry([video]).get(video.id);
  const draft = createState(model);
  const next = updateState(draft, model, {
    params: { resolution: '1080p' },
    prompt: 'Animate',
    inputs: { startFrame: ['frame'] },
  });
  assert.equal(next.params.duration, 5);
  assert.deepEqual(
    availableValues(getWorkflow(model, next.workflow), next.params, 'duration'),
    [5]
  );
  assertReady(next, model);
  assert.throws(
    () =>
      assertDraft({ ...next, params: { ...next.params, duration: 15 } }, model),
    /Unsupported combination/
  );
  const slot = getWorkflow(model, next.workflow).slots.startFrame;
  validateMediaFile({ type: 'image/png', size: 1000 }, slot);
  assert.throws(
    () => validateMediaFile({ type: 'image/png', size: 1001 }, slot),
    /Unsupported media/
  );
  assert.throws(
    () => validateMediaFile({ type: 'video/mp4', size: 100 }, slot),
    /Unsupported media/
  );
});

test('registry rejects invalid field definitions and constraint targets', () => {
  const spec = video.workflows['first-frame'];
  assert.throws(
    () => createRegistry([{ ...video, defaultWorkflow: 'missing' }]),
    /Unsupported workflow/
  );
  assert.throws(
    () =>
      createRegistry([
        {
          ...video,
          workflows: {
            'first-frame': {
              ...spec,
              fields: { broken: { label: 'Broken', default: 0, min: 1 } },
            },
          },
        },
      ]),
    /Invalid field configuration/
  );
  assert.throws(
    () =>
      createRegistry([
        {
          ...video,
          workflows: {
            'first-frame': {
              ...spec,
              constraints: [
                {
                  when: { field: 'audio', equals: true },
                  field: 'missing',
                  allowedValues: [1],
                },
              ],
            },
          },
        },
      ]),
    /Invalid field constraint/
  );
});

test('pricing uses host tariff only, rejects missing or ambiguous combinations and invalid amounts', () => {
  const rule = {
    kind: 'matrix' as const,
    fields: ['resolution'],
    rows: [{ values: ['1k'], credits: 10 }],
  };
  assert.equal(quoteCredits(rule, { resolution: '1k' }, 2), 20);
  assert.throws(
    () => quoteCredits(rule, { resolution: '4k' }),
    /Missing or ambiguous/
  );
  assert.throws(
    () =>
      quoteCredits(
        { ...rule, rows: [...rule.rows, ...rule.rows] },
        { resolution: '1k' }
      ),
    /Missing or ambiguous/
  );
  assert.throws(
    () => quoteCredits({ kind: 'fixed', credits: Infinity }, {}),
    /Invalid tariff/
  );
  assert.throws(
    () => quoteCredits({ kind: 'fixed', credits: 10 }, {}, 0),
    /Invalid output count/
  );
});

test('React parameter renderer changes with model, supports host renderer injection', () => {
  const render = (model: ModelDefinition) =>
    renderToStaticMarkup(
      createElement(GeneratorFields, {
        state: createState(model),
        model,
        onChange: () => {},
        renderers: {
          'aspect-ratio': () =>
            createElement('div', null, 'Custom aspect ratio'),
        },
      })
    );
  const first = render(gpt);
  const second = render(nano);
  assert.match(first, /Quality/);
  assert.doesNotMatch(second, /Quality/);
  assert.match(second, /Outputs/);
  assert.match(first, /Custom aspect ratio/);
  assert.match(second, /Custom aspect ratio/);
});
