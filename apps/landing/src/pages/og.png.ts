/**
 * The social card, a 1200 × 630 PNG drawn at build time with Satori and
 * resvg: the wordmark, the hero headline and the three things Nosebridge
 * does, in the style of the README banner. English only for now; give each
 * locale its own card when the site gets translations.
 */

import { root } from 'astro:config/server';
import { readFile } from 'node:fs/promises';
import { Resvg } from '@resvg/resvg-js';
import type { APIRoute } from 'astro';
import satori from 'satori';

import { getDictionary } from '@/i18n';
import { logo, logoViewBox } from '@/lib/logo';
import { segments } from '@/lib/marked';

const INK = '#303030';
const MUTED = '#737373';
const HIGHLIGHT = '#c6f24a'; // --highlight, the lime marker
const BORDER = '#e5e5e5';

type Node = { type: string; props: Record<string, unknown> };
const el = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({
  type,
  props: { style, children },
});

export const GET: APIRoute = async () => {
  const t = getDictionary('en');
  const font = (
    file: string, // Read from the project, not the bundle; the leading underscore keeps
  ) =>
    // Astro from routing _fonts/ or shipping it.
    readFile(new URL(`src/pages/_fonts/${file}`, root));
  const [regular, medium] = await Promise.all([
    font('Inter-Regular.ttf'),
    font('Inter-Medium.ttf'),
  ]);

  const wordmark: Node = {
    type: 'svg',
    props: {
      width: Math.round((40 * logo.width) / logo.height),
      height: 40,
      viewBox: logoViewBox,
      children: logo.paths.map(({ d, strokeWidth }) => ({
        type: 'path',
        props: strokeWidth ? { d, fill: INK, stroke: INK, strokeWidth } : { d, fill: INK },
      })),
    },
  };

  const points = [t.features.stream.title, t.features.display.title, t.features.simulated.title];

  const tree = el(
    'div',
    {
      width: 1200,
      height: 630,
      display: 'flex',
      flexDirection: 'column',
      background: '#fafafa',
      position: 'relative',
      padding: '72px 80px',
      fontFamily: 'Inter',
      color: INK,
    },
    [
      wordmark,
      el(
        'div',
        {
          display: 'flex',
          flexDirection: 'column',
          marginTop: 88,
          fontSize: 76,
          fontWeight: 500,
          letterSpacing: '-0.035em',
          lineHeight: 1.05,
        },
        [
          el('div', {}, t.hero.titleLine1),
          // The second line keeps its ==highlighted== words, on a lime marker.
          el(
            'div',
            { display: 'flex', whiteSpace: 'pre' },
            segments(t.hero.titleLine2).map((part) =>
              part.kind === 'mark'
                ? el(
                    'div',
                    { background: HIGHLIGHT, borderRadius: 10, padding: '0 10px', marginLeft: -2 },
                    part.text,
                  )
                : el('div', {}, part.text),
            ),
          ),
        ],
      ),
      el(
        'div',
        {
          display: 'flex',
          position: 'absolute',
          left: 80,
          width: 1040,
          top: 470,
          borderTop: `1.5px solid ${BORDER}`,
          paddingTop: 28,
          gap: 64,
        },
        points.map((p, i) =>
          el('div', { display: 'flex', flexDirection: 'column', gap: 8 }, [
            el('div', { fontSize: 18, color: MUTED }, String(i + 1).padStart(2, '0')),
            el('div', { fontSize: 26, fontWeight: 500 }, p),
          ]),
        ),
      ),
    ],
  );

  const svg = await satori(tree as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Inter', data: regular, weight: 400, style: 'normal' },
      { name: 'Inter', data: medium, weight: 500, style: 'normal' },
    ],
  });
  const png = new Resvg(svg).render().asPng();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
