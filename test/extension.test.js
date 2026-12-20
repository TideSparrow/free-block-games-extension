import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import {
  COLS,
  ROWS,
  createGameState,
  deserializeState,
  getGhostY,
  hardDrop,
  lockAndAdvance,
  serializeState,
  tryMove,
  tryRotate,
} from '../extension/blockdrop.js';
import { loadCatalog, parseCatalog, refreshCatalog } from '../extension/catalog.js';
import { categories, categoryMessageKey, filterGames, games, pickGame, siteLink } from '../extension/games.js';
import { formatMessage } from '../extension/i18n.js';

test('block drop movement, rotation, hard drop, line clear, and save/restore work', () => {
  const state = createGameState(50, () => 0.25);
  const startX = state.active.x;
  assert.equal(tryMove(state, -1, 0), true);
  assert.equal(state.active.x, startX - 1);

  const ghostY = getGhostY(state.board, state.active);
  assert.ok(ghostY > state.active.y);

  // Fill bottom row except column 0, then lock a single cell in col 0 to verify line clear
  for (let c = 1; c < COLS; c++) state.board[ROWS - 1][c] = 'I';
  state.active = { id: 'I', cells: [[0, 0]], x: 0, y: ROWS - 1 };
  const res = lockAndAdvance(state, () => 0.5);
  assert.equal(res.cleared, 1);
  assert.equal(state.lines, 1);
  assert.equal(state.score, 100);
  assert.equal(state.best, 100);
  assert.ok(state.board[ROWS - 1].every((c) => c === null));

  // Rotation and hard drop
  state.active = { id: 'T', cells: [[1, 0], [0, 1], [1, 1], [2, 1]], x: 3, y: 1 };
  assert.equal(tryRotate(state), true);
  const dropRes = hardDrop(state, () => 0.5);
  assert.ok(dropRes.dropped > 0);
  assert.ok(state.score > 100);

  // State serialization & restore
  const restored = deserializeState(serializeState(state));
  assert.ok(restored);
  assert.equal(restored.score, state.score);
  assert.equal(restored.best, state.best);
  assert.equal(restored.lines, state.lines);
  assert.equal(deserializeState('bad-json'), null);
});

test('catalog slugs are unique and belong to known categories', () => {
  assert.equal(new Set(games.map(({ slug }) => slug)).size, games.length);
  for (const game of games) {
    assert.match(game.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(categories.includes(game.category));
  }
});

test('search, category, and favorites compose', () => {
  assert.deepEqual(
    filterGames(' sand ', 'falling-sand', new Set(['sand-blocks'])).map((g) => g.slug),
    ['sand-blocks'],
  );
  assert.equal(filterGames('方块解谜', 'block-puzzle', null, () => '方块解谜').length, 3);
  assert.deepEqual(filterGames('sand', 'brick-breaker'), []);
});

const catalogFixture = {
  version: 1,
  games: [{
    slug: 'sand-blocks',
    path: '/games/sand-blocks',
    title: 'Sand Blocks',
    category: 'falling-sand',
    keywords: ['流沙方块', 'sand'],
    cover: '/media/covers/sand-blocks-sq.webp',
  }],
};

test('downloaded titles, aliases, categories, and favorites work together', () => {
  const catalog = parseCatalog(catalogFixture);
  assert.deepEqual(
    filterGames('流沙方块 ＳＡＮＤ', 'falling-sand', new Set(['sand-blocks']), undefined, catalog),
    catalog,
  );
  assert.deepEqual(filterGames('流沙方块', 'brick-breaker', null, undefined, catalog), []);
  assert.equal(catalog[0].cover, 'https://freeblockgames.com/media/covers/sand-blocks-sq.webp');
});

test('catalog accepts empty results and rejects malformed records and external game links', () => {
  const [game] = catalogFixture.games;
  assert.deepEqual(parseCatalog({ version: 1, games: [] }), []);
  assert.equal(parseCatalog({ version: 1, games: [game, game] }), null);
  assert.equal(parseCatalog({ version: 1, games: [{ ...game, path: '//example.org/games/sand-blocks' }] }), null);
  assert.equal(parseCatalog({ version: 1, games: [{ ...game, keywords: [null] }] }), null);
  assert.equal(parseCatalog({ version: 1, games: [{ ...game, cover: 'https://example.org/image.webp' }] })[0].cover, '');
});

test('refresh runs at most once per day and failures preserve the last good catalog', async () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  let requests = 0;
  const fetchCatalog = async (url, options) => {
    requests++;
    assert.equal(url, 'https://freeblockgames.com/extensions/catalog-v1.json');
    assert.equal(options.credentials, 'omit');
    if (requests === 1) return Response.json(catalogFixture);
    return new Response(null, { status: 503 });
  };

  const day1Morning = Date.UTC(2026, 11, 20, 9, 0, 0);
  const day1Evening = Date.UTC(2026, 11, 20, 21, 0, 0);
  const day2Morning = Date.UTC(2026, 11, 21, 8, 0, 0);

  assert.equal(loadCatalog(storage), games);
  assert.deepEqual(await refreshCatalog(storage, fetchCatalog, day1Morning), parseCatalog(catalogFixture));
  assert.equal(await refreshCatalog(storage, fetchCatalog, day1Evening), null);
  assert.equal(requests, 1);
  assert.equal(await refreshCatalog(storage, fetchCatalog, day2Morning), null);
  assert.equal(requests, 2);
  assert.deepEqual(loadCatalog(storage), parseCatalog(catalogFixture));
});

test('the random pick uses only the visible games and avoids immediate repeats', () => {
  assert.equal(pickGame([], 'missing'), undefined);
  assert.equal(pickGame([games[0]], games[0].slug), games[0]);
  assert.equal(pickGame([games[0], games[1]], games[0].slug, () => 0), games[1]);
});

test('outbound links stay on the official site and carry placement attribution', () => {
  const url = new URL(siteLink('sand-blocks', 'random'));
  assert.equal(url.origin, 'https://freeblockgames.com');
  assert.equal(url.pathname, '/games/sand-blocks');
  assert.equal(url.searchParams.get('utm_source'), 'chrome-extension');
  assert.equal(url.searchParams.get('utm_campaign'), 'free-block-games-extension-random');
  assert.equal(new URL(siteLink('', 'brand')).pathname, '/');
});

test('manifest uses minimal sidePanel permission and English catalog is valid', async () => {
  async function load(file) {
    return JSON.parse(await readFile(new URL(`../extension/${file}`, import.meta.url), 'utf8'));
  }
  const manifest = await load('manifest.json');
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ['sidePanel']);
  assert.equal(manifest.side_panel?.default_path, 'sidepanel.html');
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);

  const catalogs = await readdir(new URL('../extension/_locales/', import.meta.url));
  assert.equal(manifest.default_locale, 'en');
  assert.deepEqual(catalogs, ['en']);

  const english = await load('_locales/en/messages.json');
  assert.equal(english.documentLanguage.message, 'en');
  assert.ok(english.appDescription.message.length <= 132);
  for (const cat of categories) {
    assert.ok(english[categoryMessageKey(cat)]?.message, `missing category key for ${cat}`);
  }
  for (const [key, entry] of Object.entries(english)) {
    assert.ok(entry.message.trim(), `en.${key}`);
    if (entry.placeholders) {
      const substitution = 'Example $1';
      const formatted = formatMessage(entry, substitution);
      assert.ok(formatted.includes(substitution), `en.${key}`);
      assert.doesNotMatch(formatted, /\$[A-Z_]+\$/i, `en.${key}`);
    }
  }
});
