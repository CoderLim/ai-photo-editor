import { createFileRoute } from '@tanstack/react-router';

import { Link } from '@/core/i18n/navigation';
import { absoluteUrl, pageHead } from '@/lib/seo';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import {
  EyeDirectionWorkspace,
  gazeExample,
} from '@/components/photo-editor/eye-direction-workspace';

const path = '/eye-direction-changer';
const title = 'AI Eye Direction Changer – Make Eyes Look at the Camera';
const description =
  'Use the AI Eye Direction Changer to fix eye contact in a photo or look left, right, up or down. Upload a portrait and try it with free credits.';

const steps = [
  [
    'Choose a portrait',
    'Upload one JPG, PNG or WebP file up to 10 MB. Choose a frame where you can see the edges of both irises. If you have several nearly identical shots, pick the one with the expression you like most. A small glance away from the lens is easier to correct than a turned head.',
  ],
  [
    'Choose where to look',
    'Leave Look at Camera selected for direct eye contact. For a side glance, follow the arrows on the screen. Left means the left edge of the image in front of you. This also applies to mirrored selfies. Check the credit cost on the button, then select Change Eye Direction.',
  ],
  [
    'Compare the two versions',
    'Switch between Original and Edited. Check the direction of both pupils at full size, then step back and look at the expression as a whole. Download the edited photo if the gaze feels right. To try a different direction, return to the original so you avoid building a second edit on top of the first.',
  ],
];

const scenarios = [
  [
    'A selfie taken while watching the screen',
    'When you look at your own face on a phone screen, your eyes can appear to focus just below the lens. Use Look at Camera in the eye direction changer even if you think you were looking down. Choosing Up can send the gaze above the viewer. Check the result at the small size people will see in your profile.',
    '/images/ai-photo-editor/gaze-selfie.webp',
    'A woman looking into the camera for a seaside selfie',
  ],
  [
    'A headshot with a slight turn',
    'A headshot can work well with the shoulders angled and the face turned a little to one side. The eye direction changer asks the model to keep that angle while the eyes meet the viewer. Look at the eye farther from the camera. It should still appear slightly narrower if the original perspective made it so.',
    '/images/ai-photo-editor/gaze-headshot.webp',
    'A man making direct eye contact with his head slightly tilted',
  ],
  [
    'A thumbnail with a headline',
    'Imagine your portrait sits on the right and the title occupies the empty space on the left. Choose Left to guide attention toward the words. If you plan to flip the layout, flip the portrait first. The eye direction changer follows the frame you upload. Add your lettering after the edit to keep the type sharp.',
    '/images/ai-photo-editor/gaze-thumbnail.webp',
    'A creator looking left toward space for a thumbnail headline',
  ],
  [
    'A portrait with an object in frame',
    'For a photo of someone holding a bouquet, a downward glance can connect the person to the flowers. Check whether the object really sits below the eyes. The controls give a general direction, so if you need the person to look at one particular petal, the preset may fall short.',
    '/images/ai-photo-editor/gaze-bouquet.webp',
    'A woman looking down at a bouquet of roses and daisies',
  ],
];

const checks = [
  [
    'Both eyes should share a target',
    'Cover one eye in the preview, then the other. If one appears to meet your gaze while the other looks past you, check the original before saving. The amount of white on each side of the iris can differ naturally, especially in a three-quarter view.',
  ],
  [
    'The eyelids should follow the gaze',
    'Compare the upper lid against the top of each iris. A thin strip of white above both irises can make a relaxed face look startled. When using the eye direction changer on a close-up, also check the lower lashes and the tiny reflections of the light source.',
  ],
  [
    'The rest of the portrait should still feel familiar',
    'Toggle the preview while watching the eyebrows, smile, glasses and hairline. Generative editing can change details outside the eyes. If you see a different expression or a bent frame, keep the original and try a clearer source before spending credits on another version.',
  ],
];

const faq = [
  [
    'Can I try the eye direction changer for free?',
    'New visitors get 10 free credits without signing up. Check the cost shown before you generate. Comparing the two previews costs nothing. Generating a second version uses credits again, even when you only change the direction.',
  ],
  [
    'Can I change eye direction in a group photo?',
    'This eye direction changer works best with one person. There is no face picker on this page. If a group portrait matters, save a copy and use the main photo editor to mark the area around the intended eyes. Check every face in the result before sharing it.',
  ],
  [
    'Will the eye direction changer work with glasses?',
    'Clear lenses usually leave enough detail to tell where the person is looking. Heavy glare can hide a pupil or create a second bright spot. Choose a frame where reflections fall away from the center of the eyes. Dark sunglasses obscure the details needed for a convincing adjustment.',
  ],
  [
    'Can I fix closed eyes or a side profile?',
    'The eye direction changer is designed for visible, open eyes. A blink requires reconstructing details that the photo never captured. A full profile can hide an entire eye. If you have a burst of photos, choose a nearby frame where both eyes are visible.',
  ],
  [
    'Why does direct eye contact look strange in some photos?',
    'Think about what the person is doing. Someone looking down at a book with their chin tucked in may look surprised when their eyes suddenly meet yours. Keep the original gaze for a candid scene or try a frame with a more level head position.',
  ],
  [
    'Does the eye direction changer work on video?',
    'This page edits a still photo. You can upload a frame to make a thumbnail, but the downloaded picture will not change the gaze throughout your recording. For a talking-head clip, you would need an editor that keeps eye movement consistent across frames.',
  ],
];

function EyeDirectionPage() {
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: 'AI Eye Direction Changer',
        url: absoluteUrl(path),
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Web',
        description,
      },
      {
        '@type': 'FAQPage',
        mainEntity: faq.map(([name, text]) => ({
          '@type': 'Question',
          name,
          acceptedAnswer: { '@type': 'Answer', text },
        })),
      },
    ],
  };
  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <Header />
      <main>
        <section
          id="editor"
          className="mx-auto max-w-6xl scroll-mt-16 px-4 py-7 sm:px-6 sm:py-10"
        >
          <h1 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">
            AI Eye Direction Changer
          </h1>
          <p className="mx-auto mt-3 mb-6 max-w-2xl text-center text-slate-600">
            Make eyes look at the camera or choose a new gaze direction. Upload
            one portrait with both eyes visible. No prompt needed.
          </p>
          <EyeDirectionWorkspace />
        </section>
        <section className="border-y border-slate-200 bg-white px-4 py-12">
          <div className="mx-auto max-w-6xl sm:px-2">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              How to use the eye direction changer
            </h2>
            <ol className="mt-7 grid gap-7 md:grid-cols-3">
              {steps.map(([heading, body], i) => (
                <li key={heading}>
                  <span className="font-mono text-sm font-bold text-blue-600">
                    0{i + 1}
                  </span>
                  <h3 className="my-2 text-lg font-semibold">{heading}</h3>
                  <p className="leading-7 text-slate-600">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Which way should the eyes look?
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {scenarios.map(([heading, body, src, alt]) => (
              <article
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                key={heading}
              >
                <img
                  src={src}
                  alt={alt}
                  width={762}
                  height={508}
                  loading="lazy"
                  decoding="async"
                  className="h-auto w-full"
                />
                <div className="p-5 sm:p-6">
                  <h3 className="mb-2 text-lg font-semibold">{heading}</h3>
                  <p className="leading-7 text-slate-600">{body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
        <div className="bg-white">
          <section className="mx-auto max-w-3xl px-4 py-12">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              How to spot a natural gaze correction
            </h2>
            <img
              src="/images/ai-photo-editor/gaze-detail.webp"
              alt="Close-up of both eyes showing the upper lids and matching reflections in the irises"
              width={1320}
              height={440}
              loading="lazy"
              decoding="async"
              className="mt-6 h-auto w-full rounded-2xl"
            />
            {checks.map(([heading, body]) => (
              <div key={heading} className="mt-6">
                <h3 className="mb-1 text-lg font-semibold">{heading}</h3>
                <p className="leading-7 text-slate-600">{body}</p>
              </div>
            ))}
            <p className="mt-5 leading-7 text-slate-600">
              For a softer photo, try the{' '}
              <Link
                href="/ai-photo-enhancer"
                className="text-blue-700 underline"
              >
                AI Photo Enhancer
              </Link>
              . For a custom edit or a specific area, open the{' '}
              <Link href="/" className="text-blue-700 underline">
                AI Photo Editor
              </Link>
              .
            </p>
          </section>
        </div>
        <section className="mx-auto max-w-3xl px-4 py-12">
          <h2 className="mb-5 text-2xl font-bold tracking-tight sm:text-3xl">
            Eye Direction Changer FAQ
          </h2>
          {faq.map(([question, answer]) => (
            <details key={question} className="border-b border-slate-200 py-4">
              <summary className="cursor-pointer font-semibold">
                {question}
              </summary>
              <p className="pt-3 leading-7 text-slate-600">{answer}</p>
            </details>
          ))}
          <a
            className="mt-8 inline-block rounded-xl bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700"
            href="#editor"
          >
            Try the eye direction changer
          </a>
        </section>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schema).replace(/</g, '\\u003c'),
          }}
        />
      </main>
      <Footer />
    </div>
  );
}
export const Route = createFileRoute('/eye-direction-changer')({
  head: () => pageHead({ title, description, path, image: gazeExample }),
  component: EyeDirectionPage,
});
