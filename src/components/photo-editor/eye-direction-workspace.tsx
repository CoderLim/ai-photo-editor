import { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Download,
  Maximize2,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';

import { downloadPhotoResult } from '@/lib/download';
import { cn } from '@/lib/utils';
import { ImageLightbox } from '@/components/image-lightbox';
import { Button } from '@/components/ui/button';

import { CreditGateDialog } from './credit-gate-dialog';
import { GenerateError } from './generate-error';
import { ImageUploadField } from './image-upload-field';
import { ResolutionSelector } from './resolution-selector';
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
  const [fullscreen, setFullscreen] = useState<{
    src: string;
    alt: string;
  } | null>(null);
  const showingEdit = edit.result && !edit.showOriginal;
  const previewSrc = showingEdit ? edit.result : edit.preview || gazeExample;
  const previewAlt = showingEdit
    ? 'Adjusted gaze'
    : edit.preview
      ? 'Original portrait'
      : 'Illustration of a sideways glance on the left and direct eye contact on the right';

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
      <div className="grid gap-5 lg:grid-cols-[350px_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <fieldset disabled={edit.loading} className="min-w-0">
            <ImageUploadField
              images={edit.images}
              onAdd={(files) => {
                if (!edit.loading && !edit.result) edit.addFiles(files);
              }}
              onRemove={edit.removeImage}
              label="Upload a portrait"
            />
          </fieldset>
          <fieldset
            disabled={edit.loading || !!edit.result}
            className="mt-4 min-w-0"
          >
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
          <ResolutionSelector
            className="my-4 lg:mb-auto lg:pb-4"
            value={edit.resolution}
            onChange={edit.changeResolution}
            disabled={edit.loading || !!edit.result}
          />
          <GenerateError message={edit.error} />
          {edit.result ? (
            <Button
              className="h-11 w-full rounded-xl bg-blue-600 text-white hover:bg-blue-700"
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
        </div>
        <div className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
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
          <button
            type="button"
            aria-label={`View ${previewAlt} fullscreen`}
            aria-haspopup="dialog"
            onClick={() => setFullscreen({ src: previewSrc, alt: previewAlt })}
            className={cn(
              'relative w-full cursor-zoom-in bg-slate-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500 lg:h-auto lg:min-h-[clamp(360px,calc(100dvh-368px),560px)] lg:flex-1',
              edit.preview
                ? 'h-[min(52vh,460px)]'
                : 'aspect-[2/1] lg:aspect-auto'
            )}
          >
            <img
              className="absolute inset-0 size-full object-contain"
              src={previewSrc}
              alt={previewAlt}
            />
            <span className="absolute right-3 bottom-3 rounded-lg bg-white/90 p-2 text-slate-700 shadow-sm">
              <Maximize2 className="size-4" aria-hidden="true" />
            </span>
          </button>
          {!edit.preview && (
            <div className="grid grid-cols-2 divide-x py-3 text-center text-sm">
              <span>Before · Side glance</span>
              <span>After · Eye contact</span>
            </div>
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
      {fullscreen && (
        <ImageLightbox {...fullscreen} onClose={() => setFullscreen(null)} />
      )}
      <CreditGateDialog
        mode={edit.creditGate}
        onClose={() => edit.setCreditGate(null)}
      />
    </>
  );
}
