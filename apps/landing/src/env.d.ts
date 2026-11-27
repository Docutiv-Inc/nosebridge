interface Window {
  /** Re-reads the saved theme and applies it (set by the inline script in Layout.astro). */
  __applyTheme?: () => void;
}

interface ImportMetaEnv {
  readonly GITHUB_TOKEN?: string;
}
