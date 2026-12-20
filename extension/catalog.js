import { games } from './games.js';

const origin = 'https://freeblockgames.com';
const url = origin + '/extensions/catalog-v1.json';
const catalogKey = 'fbg-catalog-v1';
const refreshKey = 'fbg-catalog-v1-day';
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const gamePathPattern = /^\/games\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const coverPattern = /^\/?media\/(?:[\w-]+\/)*[\w.-]+\.(?:webp|png|jpe?g)$/i;

export function parseCatalog(value) {
  if (value?.version !== 1 || !Array.isArray(value.games)) return null;

  const slugs = new Set();
  const catalog = [];
  for (const game of value.games) {
    if (
      typeof game?.slug !== 'string' || !slugPattern.test(game.slug) || slugs.has(game.slug)
      || typeof game.path !== 'string' || !gamePathPattern.test(game.path)
      || typeof game.title !== 'string' || !game.title.trim()
      || typeof game.category !== 'string' || !game.category.trim()
      || !Array.isArray(game.keywords) || game.keywords.some((item) => typeof item !== 'string')
    ) return null;

    slugs.add(game.slug);
    const normalizedCover = typeof game.cover === 'string' && coverPattern.test(game.cover)
      ? origin + '/' + game.cover.replace(/^\/+/, '')
      : '';
    catalog.push({
      slug: game.slug,
      path: game.path,
      title: game.title,
      category: game.category.toLowerCase(),
      keywords: game.keywords.join(' '),
      cover: normalizedCover,
    });
  }
  return catalog;
}

export function loadCatalog(storage) {
  try {
    return parseCatalog(JSON.parse(storage.getItem(catalogKey))) ?? games;
  } catch {
    return games;
  }
}

export async function refreshCatalog(storage, fetchCatalog = fetch, now = Date.now()) {
  const today = new Date(now).toISOString().slice(0, 10);
  try {
    if (storage.getItem(refreshKey) === today) return null;
    storage.setItem(refreshKey, today);
  } catch {
    // Keep the panel usable when storage is unavailable.
  }

  try {
    const response = await fetchCatalog(url, {
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const value = await response.json();
    const catalog = parseCatalog(value);
    if (!catalog) return null;
    const serialized = JSON.stringify(value);
    try {
      if (storage.getItem(catalogKey) === serialized) return null;
      storage.setItem(catalogKey, serialized);
    } catch {
      // The freshly loaded catalog is still usable in this popup.
    }
    return catalog;
  } catch {
    return null;
  }
}
