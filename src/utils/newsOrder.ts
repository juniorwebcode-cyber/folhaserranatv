import type { NewsArticle } from '../types/portal';

export function parseNewsDateMs(raw: unknown): number {
  if (!raw) return 0;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (typeof raw === 'string') {
    const ms = new Date(raw).getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof raw === 'object') {
    const maybeTs = raw as { seconds?: number; _seconds?: number; toDate?: () => Date };
    if (typeof maybeTs.toDate === 'function') {
      const ms = maybeTs.toDate().getTime();
      return Number.isFinite(ms) ? ms : 0;
    }
    const secs = typeof maybeTs.seconds === 'number' ? maybeTs.seconds : maybeTs._seconds;
    if (typeof secs === 'number' && Number.isFinite(secs)) {
      return secs * 1000;
    }
  }
  return 0;
}

/**
 * Returns the canonical publication/creation timestamp (ms) for sorting news newest-first.
 */
export function getNewsSortTimestamp(article: Partial<NewsArticle> | null | undefined): number {
  if (!article) return 0;
  return (
    parseNewsDateMs(article.publishedAt) ||
    parseNewsDateMs(article.createdAt) ||
    parseNewsDateMs(article.updatedAt)
  );
}

/**
 * Returns a new array of news articles strictly ordered from most recently published/created to oldest.
 */
export function sortNewsNewestFirst(articles: NewsArticle[]): NewsArticle[] {
  return [...articles].sort((a, b) => {
    const primaryDiff = getNewsSortTimestamp(b) - getNewsSortTimestamp(a);
    if (primaryDiff !== 0) return primaryDiff;

    const bCreated = parseNewsDateMs(b.createdAt);
    const aCreated = parseNewsDateMs(a.createdAt);
    if (bCreated !== aCreated) return bCreated - aCreated;

    const bUpdated = parseNewsDateMs(b.updatedAt);
    const aUpdated = parseNewsDateMs(a.updatedAt);
    return bUpdated - aUpdated;
  });
}
