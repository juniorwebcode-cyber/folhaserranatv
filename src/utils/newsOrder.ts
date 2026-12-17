import type { NewsArticle } from '../types/portal';

/**
 * Returns the canonical publication/creation timestamp (ms) for sorting news newest-first.
 */
export function getNewsSortTimestamp(article: Partial<NewsArticle> | null | undefined): number {
  if (!article) return 0;
  const raw = article.publishedAt || article.createdAt || article.updatedAt;
  if (!raw) return 0;
  const ms = new Date(raw).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Returns a new array of news articles strictly ordered from most recently published/created to oldest.
 */
export function sortNewsNewestFirst(articles: NewsArticle[]): NewsArticle[] {
  return [...articles].sort((a, b) => {
    const primaryDiff = getNewsSortTimestamp(b) - getNewsSortTimestamp(a);
    if (primaryDiff !== 0) return primaryDiff;

    const bCreated = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    const aCreated = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    if (bCreated !== aCreated) return bCreated - aCreated;

    const bUpdated = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
    const aUpdated = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
    return bUpdated - aUpdated;
  });
}
