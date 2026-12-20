export const categories = [
  'block-puzzle',
  'falling-sand',
  '2048-merge',
  'brick-breaker',
  'color-sliding',
  'voxel-craft',
];

export const games = [
  { slug: 'sand-blocks', title: 'Sand Blocks', category: 'falling-sand', tags: 'sand tetris falling color blocks' },
  { slug: 'sand-drop-color-block', title: 'Sand Drop: Color Block', category: 'falling-sand', tags: 'sand puzzle color fill blocks' },
  { slug: 'hexa-blast-block-puzzle', title: 'Hexa Blast: Block Puzzle', category: 'block-puzzle', tags: 'hexagon honeycomb puzzle blocks' },
  { slug: 'brick-breaker-gala', title: 'Brick Breaker Gala', category: 'brick-breaker', tags: 'balls bricks arcade powerups' },
  { slug: 'warehouse-tetris-3d', title: 'Warehouse Tetris 3D', category: 'falling-sand', tags: 'tetris 3d crates stacking blocks' },
  { slug: 'block-world-craft-mods', title: 'Block World: Craft & Mods', category: 'voxel-craft', tags: 'sandbox voxel survival building 3d' },
  { slug: 'cube-merge-game-3d', title: 'Cube Merge Game 3D', category: '2048-merge', tags: '2048 cubes numbers 3d merge' },
  { slug: 'blockquest-mystery-islands', title: 'BlockQuest: Mystery Islands', category: 'voxel-craft', tags: 'islands voxel adventure crafting' },
  { slug: 'number-merge-game', title: 'Number Merge Game', category: '2048-merge', tags: '2048 numbers tiles grid merge' },
  { slug: 'block-strategy-puzzles', title: 'Block Strategy Puzzles', category: 'block-puzzle', tags: 'polyomino grid strategy blocks' },
  { slug: 'pet-block-blast', title: 'Pet Block Blast', category: 'block-puzzle', tags: 'match blast forest cute blocks' },
  { slug: 'hexa-journey', title: 'Hexa Journey', category: 'color-sliding', tags: 'hexagon sort stack color 3d' },
  { slug: 'novabrick-rush', title: 'NovaBrick Rush', category: 'brick-breaker', tags: 'neon space paddle bricks arcade' },
  { slug: 'hole-eater-blockcraft-city', title: 'Hole Eater Blockcraft City', category: 'voxel-craft', tags: 'hole io city voxel 3d' },
];

export function categoryMessageKey(category) {
  return `cat_${category.replaceAll('-', '_')}`;
}

export function filterGames(query, category, favorites, categoryLabel = (value) => value, catalog = games) {
  const words = query.normalize('NFKC').trim().toLowerCase().split(/\s+/u).filter(Boolean);

  return catalog.filter((game) => {
    if (category && game.category !== category) return false;
    if (favorites && !favorites.has(game.slug)) return false;
    if (!words.length) return true;
    const searchable = [
      game.title,
      game.slug.replaceAll('-', ' '),
      game.category.replaceAll('-', ' '),
      categoryLabel(game.category),
      game.keywords ?? game.tags ?? '',
    ].join(' ').normalize('NFKC').toLowerCase();
    return words.every((word) => searchable.includes(word));
  });
}

export function pickGame(choices, previousSlug, random = Math.random) {
  if (choices.length < 2) return choices[0];
  const pool = choices.filter(({ slug }) => slug !== previousSlug);
  return pool[Math.floor(random() * pool.length)];
}

export function siteLink(slug, placement, path = slug ? `/games/${encodeURIComponent(slug)}` : '/') {
  const url = new URL(path, 'https://freeblockgames.com');
  url.searchParams.set('utm_source', 'chrome-extension');
  url.searchParams.set('utm_medium', 'referral');
  url.searchParams.set('utm_campaign', `free-block-games-extension-${placement}`);
  return url.href;
}
