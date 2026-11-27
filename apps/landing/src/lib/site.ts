/** Links shared by every page. */
export const site = {
  url: 'https://nosebridge.dev',
  docs: 'https://docs.nosebridge.dev',
  repo: 'Docutiv-Inc/nosebridge',
  github: 'https://github.com/Docutiv-Inc/nosebridge',
  npm: 'https://www.npmjs.com/org/nosebridge',
  metaTerms: 'https://wearables.developer.meta.com/terms',
  metaToolkit: 'https://wearables.developer.meta.com/docs/develop/',
} as const;

/** A page on the docs site, e.g. `docs('/get-started/quickstart/')`. */
export const docs = (path = '/') => `${site.docs}${path}`;

export const installCommand = 'npx expo install @nosebridge/core @nosebridge/camera';
