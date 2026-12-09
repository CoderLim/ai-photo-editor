import { createFileRoute } from '@tanstack/react-router';

import { Link } from '@/core/i18n/navigation';
import { absoluteUrl, pageHead } from '@/lib/seo';
import { Footer } from '@/blocks/footer';
import { Header } from '@/blocks/header';
import { PhotoEditorWorkspace } from '@/components/photo-editor/workspace';

const PATH = '/model/nano-banana-3';
const TITLE = 'Nano Banana 3: AI Image Generator & Photo Editing Guide';
const DESCRIPTION =
  'Explore Nano Banana 3 for image generation and precise photo editing. Compare model features, 8K output, transparent layers, prompts, and online access.';

const MODEL_DOCS =
  'https://docs.cloud.google.com/gemini/platform/models/gemini/nano-banana-3';

const EXAMPLE_SOURCE =
  'https://cloud.google.com/blog/products/ai-machine-learning/ultimate-prompting-guide-for-nano-banana';

const GUIDE_DOCS =
  'https://docs.cloud.google.com/gemini/platform/models/guides/gemini-nano-banana-3';
const SHARE_IMAGE = '/images/nano-banana-3/og-share.png';

const SPECIFICATIONS = [
  ['Model ID', 'gemini-nano-banana-3'],
  ['Input', 'Text, reference images, video and PDFs'],
  ['Resolution', 'Native 1K and 2K; upscale to 4K or 8K'],
  ['Canvas', 'Preset aspect ratios and custom pixel dimensions via API'],
  [
    'Custom dimensions',
    'Approximately 512 to 2048 pixels per side; API/SDK only',
  ],
  ['Thinking levels', 'Minimal, medium (default), high'],
  ['Mask editing', 'Binary PNG masks with base images up to 2K'],
  [
    'Output formats',
    'Raster images, transparent PNG, raster layers and editable layered SVG',
  ],
  ['SVG layers', 'Embedded raster elements up to 2K'],
  ['Multi-turn editing', 'Stateful Interactions API'],
] as const;

const COMPARISON = [
  [
    'Primary use',
    'Detailed editing and layered design',
    'Cost-efficient image generation and editing',
    'High-volume generation and editing',
    'Studio-quality imagery and typography',
  ],
  ['Maximum documented output', '8K (upscaled)', '4K', '4K', '4K'],
  [
    'Thinking levels',
    'Minimal / Medium / High',
    'Minimal / Medium / High',
    'See model documentation',
    'High',
  ],
  [
    'Dedicated editing features',
    'Binary masks, RGBA layers and editable SVG',
    'Prompt-based image editing',
    'Prompt-based image editing',
    'Prompt-based image editing',
  ],
] as const;

const CAPABILITIES = [
  {
    title: 'Edit individual objects',
    image: 'precise-edit',
    width: 1600,
    height: 675,
    alt: 'Google Nano Banana 3 examples of prompt-based, sketch-guided and masked image editing',
    description:
      'Identify the object you want to change without rebuilding the entire picture. Google demonstrates targeted edits using written instructions, visual annotations and binary masks. Inspect the surrounding area afterward, especially where the edited object meets other surfaces.',
  },
  {
    title: 'Keep a subject consistent across revisions',
    image: 'multi-turn-consistency',
    width: 1200,
    height: 1371,
    alt: 'Google Nano Banana 3 multi-turn interior design example retaining the same room and camera angle',
    description:
      'Start from a reference and make incremental changes to the scene. In Google’s design example, the same interior gains furniture and lighting across successive revisions. Specify the features that should stay fixed, rather than assuming that every detail will remain identical.',
  },
  {
    title: 'Separate elements and create transparent assets',
    image: 'layer-decomposition',
    width: 1600,
    height: 1099,
    alt: 'Google Nano Banana 3 shoe advertisement split into separate background, headline and product layers',
    description:
      'Google documents native transparency and image layer separation. A flat composition can be divided into separately reusable elements, including reconstructed areas that were hidden behind foreground objects. Check the actual alpha channel and layer alignment before reusing exported assets.',
  },
  {
    title: 'Create graphics with editable lettering',
    image: 'editable-svg',
    width: 1600,
    height: 926,
    alt: 'Google Nano Banana 3 examples of layered SVG designs with editable text',
    description:
      'Google’s API documentation describes SVG output with editable text and separate image elements. This can make a design easier to revise or localize without recreating the entire visual. Check spelling, font availability, spacing and the actual exported structure before handing off the artwork.',
  },
] as const;

const STEPS = [
  {
    title: 'Choose a generation or editing task',
    description:
      'Use Text to Image in the preview workspace above when you have an idea but no source picture. For an existing photo, use the photo editing mode and upload the image. The preview uses the current GetAIPhotoEditor model, not Nano Banana 3.',
  },
  {
    title: 'Write a specific visual instruction',
    description:
      'Describe the subject, desired composition and lighting when creating an image. When editing, identify the target and state what should remain unchanged. The result of a focused instruction is easier to evaluate than a request that combines unrelated transformations.',
  },
  {
    title: 'Generate, compare and refine',
    description:
      'Review the settings and displayed credit cost before submitting. Inspect the resulting picture against your instruction, then download it or refine your prompt. If you are evaluating Nano Banana 3 specifically, run the same instruction in an official environment that actually supports that model.',
  },
] as const;

const PROMPTS = [
  {
    title: 'Interior design with reference images',
    image: 'room-staging',
    width: 1600,
    height: 1067,
    alt: 'Google Nano Banana 3 room staging with multiple furniture references',
    prompt:
      'Furnish the empty room using the supplied furniture and decor references. Keep the architecture, window positions and original camera perspective fixed. Match the lighting and scale of each object to the room.',
    tip: 'Identify which reference supplies each piece of furniture. Compare the final geometry and object placement with the source.',
  },
  {
    title: 'Product cutouts for e-commerce',
    image: 'product-cutout',
    width: 1600,
    height: 779,
    alt: 'Google Nano Banana 3 separates clothing items from a street-style photograph',
    prompt:
      'Isolate each garment in the reference photo on a transparent background. Reconstruct the obscured fabric naturally, preserve its color and material, and remove unwanted surrounding objects.',
    tip: 'Inspect edges and missing fabric, then verify that the downloaded file contains real transparency.',
  },
  {
    title: 'Brand packaging and color variations',
    image: 'brand-colors',
    width: 1600,
    height: 782,
    alt: 'Google Nano Banana 3 examples of beverage packaging with different brand colors',
    prompt:
      'Apply the reference label to the beverage can, then create packaging color variations using the supplied HEX palette. Preserve the original can shape, lettering placement and realistic highlights.',
    tip: 'Give each variant an exact color value, and check that lettering follows the surface naturally.',
  },
] as const;

const FAQS = [
  [
    'Is Nano Banana 3 available on GetAIPhotoEditor?',
    'Not yet. This page is a model guide with a preview of our existing GPT Image 2.6 workspace. Generating an image here does not call Nano Banana 3.',
  ],
  [
    'Where can I use Nano Banana 3 online?',
    'Google announced Nano Banana 3 access through Gemini and other supported products on December 8, 2026. Availability and usage limits vary by service and account. Check Google’s current access details before starting.',
  ],
  [
    'Is Nano Banana 3 free?',
    'Access depends on the service and its usage limits. Our existing editor’s credit balance and prices are separate from Google’s model pricing. We have not announced Nano Banana 3 pricing on this website.',
  ],
  [
    'Can I use Nano Banana 3 prompts with other image models?',
    'Yes, as starting instructions. The subject, composition and preservation requirements are useful across models, but the same prompt may produce different results. A prompt does not select the underlying model.',
  ],
  [
    'How good is Nano Banana 3 compared with earlier models?',
    'Google highlights finer control over local edits, consistency during revisions and reusable layers. These features are useful for product imagery and design work. Results still depend on the source image and prompt; the comparison above is based on documentation, not an independent benchmark.',
  ],
  [
    'Do Nano Banana 3 images contain AI provenance information?',
    'Google states that images generated or edited with this model carry SynthID and C2PA credentials. Do not assume that all services preserve identical file metadata after export or subsequent editing.',
  ],
] as const;

const jsonLd = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      name: TITLE,
      description: DESCRIPTION,
      url: absoluteUrl(PATH),
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: absoluteUrl('/'),
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Nano Banana 3',
          item: absoluteUrl(PATH),
        },
      ],
    },
    {
      '@type': 'FAQPage',
      mainEntity: FAQS.map(([question, answer]) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    },
  ],
});

const linkClass = 'font-semibold text-blue-600 hover:underline';
const headingClass =
  'text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl';
const paragraphClass = 'mt-4 leading-7 text-slate-600';

type ExampleImageData = {
  image: string;
  width: number;
  height: number;
  alt: string;
};

function OfficialExampleImage({ image, width, height, alt }: ExampleImageData) {
  return (
    <figure className="mb-4">
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-slate-50">
        <img
          src={`/images/nano-banana-3/${image}.webp`}
          alt={alt}
          width={width}
          height={height}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain"
        />
      </div>
      <figcaption className="mt-2 text-xs leading-5 text-slate-500">
        Example by{' '}
        <a
          href={EXAMPLE_SOURCE}
          className={linkClass}
          target="_blank"
          rel="noopener noreferrer"
        >
          Google Cloud
        </a>
        . Not generated with this site.
      </figcaption>
    </figure>
  );
}

function NanoBanana3Page() {
  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <Header />
      <main>
        <section className="border-b border-slate-100 bg-gradient-to-b from-[#f1f6ff] via-[#f9fbff] to-[#f7f9fc] px-4 pt-6 pb-10 sm:px-6 sm:pt-8">
          <div className="mx-auto max-w-[1320px]">
            <nav
              aria-label="Breadcrumb"
              className="mb-5 text-sm text-slate-500"
            >
              <Link href="/" className={linkClass}>
                Home
              </Link>
              <span aria-hidden="true"> / </span>
              <span aria-current="page">Nano Banana 3</span>
            </nav>
            <div className="mx-auto mb-5 max-w-3xl text-center">
              <h1 className="text-[1.65rem] font-bold tracking-tight text-slate-950 sm:text-[2rem]">
                Nano Banana 3 AI Image Generator & Photo Editing Guide
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">
                Explore Google’s image model, compare its capabilities, and try
                our existing online image editor.
              </p>
            </div>

            <div id="editor" className="scroll-mt-24">
              <PhotoEditorWorkspace />
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl space-y-14 px-4 py-14 sm:px-6 sm:py-20">
          <section>
            <h2 className={headingClass}>What Is Nano Banana 3?</h2>
            <p className={paragraphClass}>
              Nano Banana 3 is Google’s image generation and editing model,
              introduced on December 8, 2026. Its emphasis is on controlling
              individual elements in an image and making revisions to an
              existing composition. That is useful when the first version
              already has the right subject and layout, but a color, prop or
              piece of text needs to change.
            </p>
            <p className={paragraphClass}>
              A model and an editor are not the same thing. The model processes
              the input and produces the result; the editor determines which
              controls, settings and export options you can actually use. For an
              overview of Google’s implementation, read the{' '}
              <a href={MODEL_DOCS} className={linkClass}>
                official model documentation
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className={headingClass}>Nano Banana 3 Features</h2>
            <p className={paragraphClass}>
              These are documented model capabilities, not features currently
              available in the preview workspace on this page.
            </p>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {CAPABILITIES.map(({ title, description, ...example }) => (
                <article
                  key={title}
                  className="rounded-2xl border border-slate-200 bg-white p-6"
                >
                  <OfficialExampleImage {...example} />
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-600">
                    {description}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section>
            <h2 className={headingClass}>Nano Banana 3 Specifications</h2>
            <p className={paragraphClass}>
              These are Google Cloud model specifications, checked December 9,
              2026. They describe the model API, not the settings currently
              available in the preview editor above.
            </p>
            <dl className="mt-6 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {SPECIFICATIONS.map(([label, value]) => (
                <div
                  key={label}
                  className="grid gap-1 px-5 py-4 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-4"
                >
                  <dt className="font-semibold text-slate-900">{label}</dt>
                  <dd className="leading-6 text-slate-600">{value}</dd>
                </div>
              ))}
            </dl>
            <p className={paragraphClass}>
              For selective edits, provide the original image and a matching
              binary mask identifying the target region. For large output,
              distinguish native generation from upscaling: the latter raises
              resolution while aiming to preserve the composition. SVG exports
              have separate raster-layer limits. See the{' '}
              <a href={GUIDE_DOCS} className={linkClass}>
                official developer guide
              </a>{' '}
              for format restrictions and API details.
            </p>
          </section>

          <section>
            <h2 className={headingClass}>
              How to Try Image Generation and Editing
            </h2>
            <ol className="mt-6 grid list-none gap-4 md:grid-cols-3">
              {STEPS.map(({ title, description }, index) => (
                <li
                  key={title}
                  className="rounded-2xl border border-slate-200 bg-white p-6"
                >
                  <span className="text-sm font-bold text-blue-600">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3 className="mt-3 text-lg font-semibold">{title}</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-600">
                    {description}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h2 className={headingClass}>Nano Banana 3 Prompt Examples</h2>
            <p className={paragraphClass}>
              Explore original prompt suggestions inspired by Google Cloud’s
              published examples. The illustrations are official demonstrations,
              not outputs verified against the rewritten prompts below. Browse
              our{' '}
              <Link href="/ai-photo-prompts" className={linkClass}>
                AI Photo Prompts
              </Link>{' '}
              for more inspiration.
            </p>
            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {PROMPTS.map(({ title, prompt, tip, ...example }) => (
                <article
                  key={title}
                  className="rounded-2xl border border-slate-200 bg-white p-6"
                >
                  <OfficialExampleImage {...example} />
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm leading-7 text-slate-800">
                    {prompt}
                  </p>
                  <p className="mt-3 text-sm leading-7 text-slate-600">{tip}</p>
                </article>
              ))}
            </div>
          </section>

          <section>
            <h2 className={headingClass}>
              Choosing Input Images and Reviewing Outputs
            </h2>
            <p className={paragraphClass}>
              For image editing, choose a clear source where the target is
              visible. Use references that show the desired identity, design or
              material rather than unrelated examples. Avoid uploading private
              or confidential material unless you understand the processing and
              storage terms of the service. For the preview editor, follow the
              upload and output settings shown in the workspace.
            </p>
            <p className={paragraphClass}>
              Choose an output based on the destination: a portrait composition
              for a story, a wide image for a banner, or a square crop for a
              product thumbnail. Inspect faces, hands, small text, product
              labels and boundaries at their intended display size. Keep the
              original file so that you can return to it if a later revision
              changes something important.
            </p>
            <figure className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
              <img
                src="/images/nano-banana-3/8k-upscale.webp"
                alt="Google Nano Banana 3 upscaling demonstration showing fine macro photography details"
                width={1600}
                height={523}
                loading="lazy"
                decoding="async"
                className="h-auto w-full rounded-xl"
              />
              <figcaption className="mt-3 text-xs leading-5 text-slate-500">
                Google’s published example of upscaling up to 8K. The image
                shown here is resized for the web. Source:{' '}
                <a
                  href={EXAMPLE_SOURCE}
                  className={linkClass}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Google Cloud
                </a>
                .
              </figcaption>
            </figure>
            <p className={paragraphClass}>
              If a job requires exact placement, licensed typefaces or specific
              editable layers, use the source design file and a conventional
              editor where appropriate. For a focused task on our website, try
              the{' '}
              <Link href="/photo-text-editor" className={linkClass}>
                Photo Text Editor
              </Link>{' '}
              or the{' '}
              <Link href="/photo-background-changer" className={linkClass}>
                Photo Background Changer
              </Link>
              . Neither link implies that those tools use Google’s model.
            </p>
          </section>

          <section>
            <h2 className={headingClass}>
              Nano Banana 3 vs Nano Banana 2, 2.1 and Pro
            </h2>
            <p className={paragraphClass}>
              Google positions Nano Banana 3 around detailed revisions and
              reusable design assets. Nano Banana 2.1 emphasizes efficient image
              generation and editing, while Nano Banana Pro emphasizes demanding
              visual and typography tasks. The following comparison uses
              documented model capabilities, not independent speed or quality
              benchmarks.
            </p>
            <div
              className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white"
              tabIndex={0}
              role="region"
              aria-label="Nano Banana model comparison"
            >
              <table className="w-full min-w-[760px] text-left text-sm leading-6">
                <thead className="bg-slate-50">
                  <tr>
                    {[
                      'Capability',
                      'Nano Banana 3',
                      'Nano Banana 2.1',
                      'Nano Banana 2',
                      'Nano Banana Pro',
                    ].map((label) => (
                      <th scope="col" key={label} className="p-4 font-semibold">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {COMPARISON.map(([label, ...values]) => (
                    <tr key={label}>
                      <th scope="row" className="p-4 font-medium">
                        {label}
                      </th>
                      {values.map((value, index) => (
                        <td key={index} className="p-4 text-slate-600">
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={paragraphClass}>
              Sources:{' '}
              <a href={GUIDE_DOCS} className={linkClass}>
                Google Cloud comparison guide
              </a>
              ,{' '}
              <a
                href="https://docs.cloud.google.com/gemini/platform/models/gemini/3-1-flash-image"
                className={linkClass}
              >
                Nano Banana 2 documentation
              </a>
              . Choose Nano Banana 3 when editable assets or local revisions
              matter. For routine generation, compare cost and output quality
              with the same reference and instruction. No speed advantage is
              assumed without a controlled test.
            </p>
          </section>

          <section>
            <h2 className={headingClass}>Frequently Asked Questions</h2>
            <div className="mt-4 divide-y divide-slate-200">
              {FAQS.map(([question, answer]) => (
                <article key={question} className="py-5">
                  <h3 className="text-lg font-semibold">{question}</h3>
                  <p className="mt-2 text-sm leading-7 text-slate-600">
                    {answer}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <h2 className={headingClass}>Responsible Image Editing</h2>
            <p className={paragraphClass}>
              Only edit images you own or have permission to use. Respect
              personal likenesses, copyrights and trademarks, and avoid creating
              misleading depictions of real people or events. Review our{' '}
              <Link href="/privacy-policy" className={linkClass}>
                Privacy Policy
              </Link>{' '}
              before uploading personal photos. GetAIPhotoEditor is independent
              and is not affiliated with or endorsed by Google. Nano Banana 3 is
              a Google model; our preview remains a separate image editing
              service.
            </p>
            <a
              href="#editor"
              className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Try the current editor
            </a>
          </section>
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      </main>
      <Footer />
    </div>
  );
}

export const Route = createFileRoute('/model/nano-banana-3')({
  head: () => {
    const head = pageHead({
      title: TITLE,
      description: DESCRIPTION,
      path: PATH,
      image: SHARE_IMAGE,
    });
    // Preview only. Do not index as a model-specific tool until the model is wired and tested.
    return {
      ...head,
      meta: [
        ...head.meta,
        { name: 'robots', content: 'noindex, follow' },
        { property: 'og:image:type', content: 'image/png' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        {
          property: 'og:image:alt',
          content:
            'Nano Banana 3 image generation and editing guide by Get AI Photo Editor',
        },
        {
          name: 'twitter:image:alt',
          content:
            'Nano Banana 3 image generation and editing guide by Get AI Photo Editor',
        },
      ],
    };
  },
  component: NanoBanana3Page,
});
