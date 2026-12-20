import { categoryMessageKey, filterGames, pickGame, siteLink } from './games.js';
import { loadCatalog, refreshCatalog } from './catalog.js';
import { initBlockDrop } from './blockdrop-ui.js';
import { formatMessage, loadMessages } from './i18n.js';

const storageKey = 'fbg-favorites';
const tabKey = 'fbg-active-tab';

const translatedElements = document.querySelectorAll('[data-message]');
let translations;
const message = (key, substitution) =>
  (typeof chrome !== 'undefined' && chrome.i18n?.getMessage?.(key, substitution))
  || formatMessage(translations?.[key], substitution)
  || '';

const brandLink = document.querySelector('#brand-link');
const playSiteLink = document.querySelector('#play-site-link');
const overlayMore = document.querySelector('#overlay-more');
const browseAllBtn = document.querySelector('#browse-all-btn');
const featuredGrid = document.querySelector('#featured-grid');
const tabPlay = document.querySelector('#tab-play');
const tabGames = document.querySelector('#tab-games');
const panelPlay = document.querySelector('#panel-play');
const panelGames = document.querySelector('#panel-games');

const search = document.querySelector('#search');
const category = document.querySelector('#category');
const favoritesButton = document.querySelector('#favorites');
const randomPickBtn = document.querySelector('#random-pick');
const spotlight = document.querySelector('#spotlight');
const spotlightCover = document.querySelector('#spotlight-cover');
const spotlightTitle = document.querySelector('#spotlight-title');
const spotlightPlay = document.querySelector('#spotlight-play');
const gameList = document.querySelector('#games');
const rowTemplate = document.querySelector('#game-row');
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');
const more = document.querySelector('#more');
const batchSize = 20;

brandLink.href = siteLink('', 'brand');
playSiteLink.href = siteLink('', 'play-footer');
overlayMore.href = siteLink('', 'overlay');

let activeTab = 'play';
try {
  if (localStorage.getItem(tabKey) === 'games') activeTab = 'games';
} catch { /* ignore */ }

let favorites = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (Array.isArray(saved)) favorites = new Set(saved.filter((slug) => typeof slug === 'string'));
} catch { /* ignore */ }

let showingFavorites = false;
let catalog = loadCatalog(localStorage);
let results = [];
let lastPickedSlug = '';

const marks = {
  'block-puzzle': '◆',
  'falling-sand': '▼',
  '2048-merge': '2',
  'brick-breaker': '■',
  'color-sliding': '◉',
  'voxel-craft': '▣',
};

const categoryName = (value) =>
  message(categoryMessageKey(value))
  || value.split('-').map((part) => part.replace(/^./u, (letter) => letter.toUpperCase())).join(' ');

function switchTab(nextTab) {
  activeTab = nextTab === 'games' ? 'games' : 'play';
  const isPlay = activeTab === 'play';
  tabPlay.setAttribute('aria-selected', String(isPlay));
  tabGames.setAttribute('aria-selected', String(!isPlay));
  panelPlay.hidden = !isPlay;
  panelGames.hidden = isPlay;
  try { localStorage.setItem(tabKey, activeTab); } catch { /* ignore */ }
}

tabPlay.addEventListener('click', () => switchTab('play'));
tabGames.addEventListener('click', () => switchTab('games'));
browseAllBtn.addEventListener('click', () => switchTab('games'));

const blockDrop = initBlockDrop({
  message,
  isPlayTabActive: () => activeTab === 'play',
});

function updateCategories() {
  const selected = category.value;
  category.length = 1;
  const values = [...new Set(catalog.map((game) => game.category))];
  values.sort((a, b) => categoryName(a).localeCompare(categoryName(b), document.documentElement.lang));
  for (const value of values) category.add(new Option(categoryName(value), value));
  if (values.includes(selected)) category.value = selected;
}

function renderFeatured() {
  featuredGrid.replaceChildren();
  for (const game of catalog.slice(0, 4)) {
    const card = document.createElement('a');
    card.className = 'featured-card';
    card.href = siteLink(game.slug, 'featured', game.path);
    card.target = '_blank';
    card.rel = 'noopener noreferrer';

    const img = new Image();
    img.className = 'featured-cover';
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.src = game.cover || `covers/${game.slug}.webp`;

    const info = document.createElement('span');
    info.className = 'featured-info';
    const name = document.createElement('strong');
    name.className = 'featured-name';
    name.textContent = game.title;
    const cat = document.createElement('span');
    cat.className = 'featured-cat';
    cat.textContent = categoryName(game.category);
    info.append(name, cat);

    card.append(img, info);
    featuredGrid.append(card);
  }
}

function updateLanguage() {
  document.documentElement.lang = message('documentLanguage') || 'en';
  document.title = message('appName') || 'Free Block Games';
  for (const element of translatedElements) {
    element.textContent = message(element.dataset.message);
  }
  search.placeholder = message('searchHint');
  blockDrop.refreshLabels();
  updateCategories();
  renderFeatured();
  render(Math.max(batchSize, gameList.children.length), gameList.scrollTop);
}

function setFavoriteState(button, game) {
  button.setAttribute('aria-pressed', String(favorites.has(game.slug)));
}

function makeRow(game) {
  const row = rowTemplate.content.firstElementChild.cloneNode(true);
  const link = row.querySelector('.game-link');
  const mark = row.querySelector('.category-mark');
  const star = row.querySelector('.star');

  row.dataset.slug = game.slug;
  link.href = siteLink(game.slug, 'catalog', game.path);
  mark.textContent = Object.hasOwn(marks, game.category) ? marks[game.category] : '◆';
  mark.dataset.category = game.category;
  const coverSrc = game.cover || (!game.path ? `covers/${game.slug}.webp` : '');
  if (coverSrc) {
    const image = new Image();
    image.alt = '';
    image.loading = 'lazy';
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = coverSrc;
    mark.append(image);
  }
  row.querySelector('.game-title').textContent = game.title;
  row.querySelector('.game-category').textContent = categoryName(game.category);
  star.setAttribute('aria-label', message('favoriteGame', game.title));
  setFavoriteState(star, game);

  star.addEventListener('click', () => {
    if (favorites.has(game.slug)) favorites.delete(game.slug);
    else favorites.add(game.slug);
    localStorage.setItem(storageKey, JSON.stringify([...favorites]));

    if (showingFavorites) {
      const index = Array.from(gameList.children).indexOf(row);
      render(gameList.children.length, gameList.scrollTop);
      const next = gameList.children[Math.min(index, gameList.children.length - 1)];
      (next?.querySelector('.star') ?? favoritesButton).focus();
    } else {
      setFavoriteState(star, game);
    }
  });
  return row;
}

function appendResults(size = batchSize) {
  const start = gameList.children.length;
  gameList.append(...results.slice(start, start + size).map(makeRow));
  more.hidden = gameList.children.length >= results.length;
  return gameList.children[start];
}

function render(size = batchSize, scrollTop = 0) {
  results = filterGames(search.value, category.value, showingFavorites ? favorites : null, categoryName, catalog);
  gameList.replaceChildren();
  appendResults(size);
  gameList.scrollTop = scrollTop;
  count.textContent = results.length === 1 ? message('oneGame') : message('gameCount', String(results.length));
  empty.hidden = results.length > 0;
  empty.textContent = message(showingFavorites && favorites.size === 0 ? 'emptyFavorites' : 'emptySearch');
  randomPickBtn.disabled = results.length === 0;
}

search.addEventListener('input', () => render());
category.addEventListener('change', () => render());
gameList.addEventListener('scroll', () => {
  if (!more.hidden && gameList.scrollHeight - gameList.scrollTop - gameList.clientHeight < 80) {
    appendResults();
  }
}, { passive: true });
more.addEventListener('click', () => appendResults()?.querySelector('a').focus());
favoritesButton.addEventListener('click', () => {
  showingFavorites = !showingFavorites;
  favoritesButton.setAttribute('aria-pressed', String(showingFavorites));
  render();
});

randomPickBtn.addEventListener('click', () => {
  const picked = pickGame(results, lastPickedSlug);
  if (!picked) return;
  lastPickedSlug = picked.slug;
  spotlightTitle.textContent = picked.title;
  spotlightPlay.href = siteLink(picked.slug, 'random', picked.path);
  spotlightCover.src = picked.cover || `covers/${picked.slug}.webp`;
  spotlight.hidden = false;
});

switchTab(activeTab);

if (typeof chrome === 'undefined' || !chrome.i18n?.getMessage?.('appName')) {
  try {
    translations = await loadMessages('en');
  } catch { /* ignore */ }
}
updateLanguage();

refreshCatalog(localStorage).then((updated) => {
  if (!updated) return;
  catalog = updated;
  updateCategories();
  renderFeatured();
  render(Math.max(batchSize, gameList.children.length), gameList.scrollTop);
});
