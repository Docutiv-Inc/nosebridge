import { site } from './site';

/**
 * The repository's star count, read once at build time. Returns null when
 * GitHub can't be reached or the repository isn't public yet, and the page
 * then shows the GitHub button without a count. Set GITHUB_TOKEN in CI to
 * avoid the unauthenticated rate limit.
 */
let cached: Promise<number | null> | undefined;

export function getStarCount(): Promise<number | null> {
  cached ??= fetchStars();
  return cached;
}

async function fetchStars(): Promise<number | null> {
  try {
    const token = import.meta.env.GITHUB_TOKEN ?? process.env.GITHUB_TOKEN;
    const res = await fetch(`https://api.github.com/repos/${site.repo}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { stargazers_count?: number };
    return typeof data.stargazers_count === 'number' ? data.stargazers_count : null;
  } catch {
    return null;
  }
}

export function formatStars(count: number, locale: string): string {
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(
    count,
  );
}
