import { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Download,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';

import { downloadPhotoResult } from '@/lib/download';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

import { CreditGateDialog } from './credit-gate-dialog';
import { GenerateError } from './generate-error';
import { ImageUploadField } from './image-upload-field';
import { usePhotoEditSession } from './use-photo-edit-session';

export const gazeExample = '/images/ai-photo-editor/eye-direction.webp';

const directions = [
  [
    'Look at Camera',
    Camera,
    'directly into the camera lens, making natural eye contact with the viewer',
  ],
  [
    'Left',
    ArrowLeft,
    'slightly toward the LEFT edge of the final image (viewer’s left)',
  ],
  [
    'Right',
    ArrowRight,
    'slightly toward the RIGHT edge of the final image (viewer’s right)',
  ],
  ['Up', ArrowUp, 'slightly upward toward the top of the picture'],
  ['Down', ArrowDown, 'slightly downward toward the bottom of the picture'],
] as const;

export function EyeDirectionWorkspace() {
  const [direction, setDirection] = useState(0);
  const [saving, setSaving] = useState(false);
  const edit = usePhotoEditSession({
    toolSlug: 'eye-direction-changer',
    fixedPrompt: `Redirect both eyes to look ${directions[direction][2]}. Move the irises and pupils together toward one distant point. Preserve iris color, pupil size, natural eyelid overlap and consistent catchlights. Only adjust the eye regions. Keep head angle, expression, identity, glasses, skin texture, lighting, framing, background and all other details unchanged. Do not mirror or crop the image.`,
    restoreDraftPrompt: false,
  });
  async function download() {
    if (!edit.result) return;
    setSaving(true);
    try {
      await downloadPhotoResult({
        resultUrl: edit.result,
        jobId: edit.jobId,
        filename: 'eye-direction.png',
      });
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : 'Download failed. Try again.'
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className="grid items-start gap-5 lg:grid-cols-[350px_minmax(0,1fr)]">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <fieldset
            disabled={edit.loading || !!edit.result}
            className="min-w-0 space-y-4"
          >
            <ImageUploadField
              images={edit.images}
              onAdd={(files) => {
                if (!edit.loading && !edit.result) edit.addFiles(files);
              }}
              onRemove={edit.removeImage}
              label="Upload a portrait"
            />
            <div
              role="group"
              aria-label="Gaze direction"
              className="grid grid-cols-4 gap-2"
            >
              {directions.map(([label, Icon], i) => (
                <button
                  type="button"
                  key={label}
                  aria-pressed={direction === i}
                  onClick={() => {
                    setDirection(i);
                    edit.invalidateRequest();
                  }}
                  className={cn(
                    'flex min-h-11 items-center justify-center gap-1 rounded-xl border py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500',
                    i === 0 ? 'col-span-4' : 'flex-col',
                    direction === i
                      ? 'border-blue-500 bg-blue-50 text-blue-700 ring-2 ring-blue-100'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-slate-50 hover:text-slate-800'
                  )}
                >
                  <Icon className="size-4" />
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="my-3 text-xs text-slate-600">
            Left and right follow the picture as you see it.
          </p>
          <GenerateError message={edit.error} />
          {edit.result ? (
            <Button
              className="h-11 w-full"
              variant="outline"
              onClick={edit.clearResult}
            >
              Try another direction on the original
            </Button>
          ) : (
            <Button
              className="h-11 w-full rounded-xl bg-blue-600 text-white hover:bg-blue-700"
              disabled={edit.loading}
              onClick={edit.submit}
            >
              <Sparkles />
              {edit.loading ? 'Adjusting gaze…' : 'Change Eye Direction'} ·{' '}
              {edit.selectedQuality.credits} credits
            </Button>
          )}
          <p className="mt-2 text-center text-xs text-slate-500">
            {edit.modelName} · {edit.selectedQuality.label}
          </p>
        </div>
        <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex min-h-12 items-center justify-between gap-2 px-4 text-sm font-semibold">
            <span>
              {edit.result
                ? 'Compare'
                : edit.preview
                  ? 'Your portrait'
                  : 'Example · Look at Camera'}
            </span>
            {edit.result && (
              <div className="flex gap-1">
                {['Original', 'Edited'].map((name, i) => (
                  <button
                    className="rounded-lg px-3 py-2 aria-pressed:bg-blue-50 aria-pressed:text-blue-700"
                    key={name}
                    aria-pressed={edit.showOriginal === (i === 0)}
                    onClick={() => edit.setShowOriginal(i === 0)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
          </div>
          {edit.preview ? (
            <img
              className="h-[min(52vh,460px)] w-full bg-slate-100 object-contain"
              src={
                edit.result && !edit.showOriginal ? edit.result : edit.preview
              }
              alt={
                edit.result && !edit.showOriginal
                  ? 'Adjusted gaze'
                  : 'Original portrait'
              }
            />
          ) : (
            <figure>
              <img
                className="aspect-[2/1] w-full"
                src={gazeExample}
                alt="Illustration of a sideways glance on the left and direct eye contact on the right"
              />
              <figcaption className="grid grid-cols-2 divide-x py-3 text-center text-sm">
                <span>Before · Side glance</span>
                <span>After · Eye contact</span>
              </figcaption>
            </figure>
          )}
          {edit.preview && (
            <div
              role="status"
              className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm text-slate-600"
            >
              {edit.loading
                ? 'Adjusting the eyes…'
                : edit.result
                  ? 'Check both eyes before saving.'
                  : 'Choose a direction to begin.'}
              {edit.result && (
                <Button disabled={saving} onClick={download}>
                  <Download />
                  Download edited photo
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
      <CreditGateDialog
        mode={edit.creditGate}
        onClose={() => edit.setCreditGate(null)}
      />
    </>
  );
}
