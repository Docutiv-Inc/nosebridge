/**
 * English, the source dictionary. Other locales copy its shape: their type is
 * `Dictionary`, so a missing or extra key fails `pnpm typecheck`.
 * `==words==` get the highlighter and `backticks` become inline code
 * (src/lib/marked.ts). Code samples are not translated; they live in
 * src/lib/snippets.ts.
 */
const en = {
  meta: {
    title: 'Nosebridge: Meta AI glasses for Expo and React Native',
    description:
      'The Expo and React Native bridge for the Meta Wearables Device Access Toolkit. Stream the camera, draw on the display in JSX and build without hardware, with one TypeScript API on iOS and Android.',
    ogAlt: "Nosebridge: Meta's AI glasses in your Expo app",
  },
  a11y: {
    skipToContent: 'Skip to content',
    home: 'Nosebridge home',
    openMenu: 'Open menu',
    mainNav: 'Main',
  },
  disclaimer: {
    tag: 'Community project',
    text: 'Nosebridge is not affiliated with or endorsed by Meta.',
    link: 'Meta Wearables Developer Terms',
  },
  nav: {
    features: 'Features',
    quickstart: 'Quick start',
    packages: 'Packages',
    faq: 'FAQ',
    docs: 'Docs',
    getStarted: 'Get started',
    github: 'GitHub',
  },
  theme: {
    toggle: 'Toggle theme',
    light: 'Light',
    dark: 'Dark',
    system: 'System',
  },
  language: {
    label: 'Language',
  },
  copy: {
    copy: 'Copy',
    copied: 'Copied',
  },
  hero: {
    badge: 'Built on the Meta Wearables Device Access Toolkit',
    titleLine1: "Meta's AI glasses.",
    titleLine2: 'Your ==Expo app.==',
    status: ['powered on', 'unfolded and worn', 'battery 82%', 'registered'],
    notes: {
      bridge: 'the nosebridge',
      tapIt: 'it works, tap it!',
    },
    subtitle:
      'The Expo and React Native bridge for Meta’s Wearables Device Access Toolkit. Stream the camera, draw UI on the display in JSX, and build without hardware. One TypeScript API on iOS and Android.',
    primaryCta: 'Get started',
    secondaryCta: 'Star on GitHub',
    installLabel: 'Install',
    showcase: {
      display: 'Display',
      camera: 'Camera',
      simulated: 'Simulated',
      onGlasses: 'On the glasses',
      taps: 'taps',
      tap: 'Tap',
      tryIt: 'Try it: the button works.',
      live: 'Live',
      streaming: 'medium · 24 fps',
      simulatedDevice: 'Meta Ray-Ban Display',
      simulatedTag: 'Simulated',
    },
  },
  ticker: [
    'Ray-Ban Meta',
    'Oakley Meta HSTN',
    'Oakley Meta Vanguard',
    'Meta Ray-Ban Display',
    'iOS 17.2+',
    'Android 10+',
    'Expo SDK 58',
    'TypeScript',
    'Open source',
  ],
  features: {
    eyebrow: 'Features',
    title: 'The whole toolkit, as ==hooks== and components',
    subtitle:
      'Registration, permissions, sessions, the camera, the display and simulated glasses, with an API that feels like the rest of your React Native app.',
    stream: {
      title: 'Stream and capture',
      body: 'Stream the camera into a native view, take photos, record video and run frame processors. Frames stay in native code.',
    },
    display: {
      title: 'Display UI in JSX',
      body: 'Describe screens for Meta Ray-Ban Display glasses with components. State lives in your phone component; taps call your handlers.',
      step: 'Step 2 of 5',
      instruction: 'Whisk the eggs',
      timer: '1:30 left',
      next: 'Next',
    },
    simulated: {
      title: 'Simulated glasses',
      body: 'Develop and test without hardware. Pair mock glasses, feed the camera a video and preview the display inside your app.',
    },
    oneApi: {
      same: 'same code',
      title: 'One API, two platforms',
      body: 'The same calls, states and error codes on iOS and Android, so your app has one code path.',
    },
    plugin: {
      done: 'done',
      title: 'Expo config plugin',
      body: 'Info.plist, entitlements, manifest and build settings are written for you. `npx expo prebuild` is the whole native setup.',
    },
    experimental: {
      stamp: 'Dev & beta only',
      title: 'Experimental, opt-in',
      body: 'Touchpad, buttons, Neural Band gestures, motion and speech live in separate packages, so a public app never ships them by accident.',
    },
  },
  stats: [
    { value: 7, label: 'packages, one per toolkit module' },
    { value: 2, label: 'platforms, iOS and Android' },
    { value: 1, label: 'TypeScript API for both' },
    { value: 0, label: 'glasses needed to start' },
  ],
  quickstart: {
    eyebrow: 'Quick start',
    title: 'From install to ==live video== in three steps',
    subtitle: 'A development build, two packages and one hook.',
    note: "that's it!",
    steps: [
      {
        title: 'Install the packages',
        body: 'Core handles registration, permissions and sessions. Add the capabilities you need next to it.',
      },
      {
        title: 'Add the config plugin',
        body: 'It writes the native setup for both platforms when you run `npx expo prebuild`.',
      },
      {
        title: 'Stream the camera',
        body: 'Hooks own the native objects for the lifetime of your component.',
      },
    ],
    requirements: {
      title: 'Requirements',
      items: [
        { label: 'Expo', value: 'SDK 58, New Architecture' },
        { label: 'Build', value: 'Development build (not Expo Go)' },
        { label: 'iOS', value: '17.2+, Xcode 26.4+' },
        { label: 'Android', value: '10+ (API 29)' },
        { label: 'Glasses', value: 'Meta AI app in Developer Mode, or simulated glasses' },
      ],
      cta: 'Read the installation guide',
    },
  },
  packages: {
    eyebrow: 'Packages',
    title: 'One package per ==toolkit module==',
    file: 'packages',
    subtitle:
      'Nosebridge mirrors the names and lifecycle of Meta’s toolkit, so Meta’s documentation applies and new releases map cleanly. Install only what you use.',
    stable: 'Stable',
    experimental: 'Experimental',
    experimentalNote:
      'Experimental packages wrap features Meta marks “dev and beta only”: they work in development and beta builds, not in apps released to the public.',
    items: {
      core: 'Setup, registration with Meta AI, permissions, devices, sessions and the config plugin',
      camera: 'Camera streaming, native preview, photos, recording and frame processors',
      display: 'Layouts, images, video and taps on Meta Ray-Ban Display glasses, written in JSX',
      mockDevice: 'Simulated glasses, with an in-app display preview, for development and tests',
      inputs: 'Touchpad swipes, the capture and action buttons, and Neural Band gestures',
      motion: 'Accelerometer, gyroscope, magnetometer and head orientation',
      speech: 'Speech recognition on the glasses',
    },
  },
  principles: {
    eyebrow: 'How it’s built',
    title: 'Designed to ==stay out of your way==',
    items: [
      {
        title: 'It mirrors Meta’s toolkit',
        body: 'Same modules, same names, same lifecycle. What you read in Meta’s docs applies here.',
      },
      {
        title: 'Frames stay native',
        body: 'Video is rendered, recorded and processed natively. JavaScript only gets what you ask for, through frame processors.',
      },
      {
        title: 'Meta’s binaries stay Meta’s',
        body: 'Nosebridge never bundles the toolkit. Your app downloads it from Swift Package Manager and Maven Central at build time.',
      },
      {
        title: 'React first',
        body: 'Hooks manage native objects for a component’s lifetime. The glasses display is JSX with state in your components.',
      },
    ],
  },
  faq: {
    eyebrow: 'FAQ',
    title: 'Questions, ==answered==',
    note: 'still stuck? ask on GitHub',
    items: [
      {
        q: 'Is Nosebridge made by Meta?',
        a: 'No. Nosebridge is an open-source community project and is not affiliated with or endorsed by Meta. Using the toolkit means agreeing to the Meta Wearables Developer Terms.',
      },
      {
        q: 'Which glasses does it support?',
        a: 'The glasses Meta’s toolkit supports, including Ray-Ban Meta, Oakley Meta and Meta Ray-Ban Display. Drawing on the display needs Meta Ray-Ban Display glasses.',
      },
      {
        q: 'Does it work in Expo Go?',
        a: 'No. Nosebridge contains native code, so it needs a development build. The config plugin does the native setup when you run npx expo prebuild.',
      },
      {
        q: 'Do I need glasses to start?',
        a: 'No. @nosebridge/mock-device simulates glasses on phones, the iOS Simulator and Android emulators, including the camera and an in-app preview of the display.',
      },
      {
        q: 'Can I ship the experimental features?',
        a: 'Not yet. Meta marks inputs, motion, speech and voice invocations “dev and beta only”, so they work in development and beta builds but not in public releases. They stay at 0.x until Meta publishes them.',
      },
      {
        q: 'Does Nosebridge include Meta’s SDK?',
        a: 'No. Your app downloads the toolkit from Meta, through Swift Package Manager and Maven Central, when it builds, under Meta’s terms.',
      },
      {
        q: 'How is it licensed?',
        a: 'Nosebridge’s own code is MIT-licensed. The Meta Wearables Device Access Toolkit is subject to Meta’s terms.',
      },
    ],
  },
  cta: {
    title: 'Build for the glasses with the stack you ==already know==',
    subtitle: 'Expo, React and TypeScript, on iOS and Android. Open source and MIT-licensed.',
    primary: 'Read the docs',
    secondary: 'View on GitHub',
  },
  footer: {
    tagline: 'Meta’s AI glasses in your Expo app.',
    product: 'Product',
    resources: 'Resources',
    legal: 'Legal',
    links: {
      docs: 'Documentation',
      quickstart: 'Quick start',
      exampleApp: 'Example app',
      whyNosebridge: 'Why Nosebridge',
      github: 'GitHub',
      issues: 'Issues',
      npm: 'npm',
      license: 'MIT License',
      metaTerms: 'Meta Wearables Developer Terms',
    },
    copyright: 'Nosebridge contributors.',
    notAffiliated:
      'Meta, Ray-Ban, Oakley and related marks belong to their owners. Nosebridge is not affiliated with or endorsed by Meta.',
  },
  notFound: {
    title: 'Page not found',
    body: 'This page doesn’t exist. It may have moved to the docs.',
    home: 'Back home',
    docs: 'Open the docs',
  },
};

export default en;
