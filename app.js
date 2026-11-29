const state = {
  articles: [],
  rubric: 'all',
  source: 'all',
  query: '',
  activeArticleId: null
};

const mainEl = document.getElementById('main');
const articlePage = document.getElementById('articlePage');
const articlePageContent = document.getElementById('articlePageContent');
const relatedSection = document.getElementById('relatedSection');
const relatedGrid = document.getElementById('relatedGrid');

const featuredSection = document.getElementById('featuredSection');
const featuredArticle = document.getElementById('featuredArticle');
const featuredDate = document.getElementById('featuredDate');
const introIndex = document.getElementById('introIndex');

const articlesGrid = document.getElementById('articlesGrid');
const feedHeading = document.getElementById('feedHeading');
const resultCount = document.getElementById('resultCount');
const loadingState = document.getElementById('loadingState');
const emptyState = document.getElementById('emptyState');
const errorState = document.getElementById('errorState');

const searchToggle = document.getElementById('searchToggle');
const searchPanel = document.getElementById('searchPanel');
const searchInput = document.getElementById('searchInput');
const searchClose = document.getElementById('searchClose');
const menuToggle = document.getElementById('menuToggle');
const mobileNav = document.getElementById('mobileNav');
const sourceFilter = document.getElementById('sourceFilter');

const readingProgressBar = document.getElementById('readingProgressBar');
const backToFeedBtn = document.getElementById('backToFeed');
const shareArticleBtn = document.getElementById('shareArticleBtn');

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

function createSourceSvg(source) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'social-svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');

  if (source === 'Instagram') {
    const rect = document.createElementNS(svgNS, 'rect');
    rect.setAttribute('x', '3');
    rect.setAttribute('y', '3');
    rect.setAttribute('width', '18');
    rect.setAttribute('height', '18');
    rect.setAttribute('rx', '4');
    const c1 = document.createElementNS(svgNS, 'circle');
    c1.setAttribute('cx', '12');
    c1.setAttribute('cy', '12');
    c1.setAttribute('r', '4');
    const c2 = document.createElementNS(svgNS, 'circle');
    c2.setAttribute('cx', '17.5');
    c2.setAttribute('cy', '6.5');
    c2.setAttribute('r', '0.8');
    c2.setAttribute('fill', 'currentColor');
    c2.setAttribute('stroke', 'none');
    svg.append(rect, c1, c2);
  } else {
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', 'M21.5 3.5L2.5 10.8L9.6 13.6L18.2 6.8L11.7 15.1L17.9 19.8L21.5 3.5Z');
    svg.appendChild(path);
  }
  return svg;
}

function renderFeatured() {
  const hero = state.articles[0];
  const isUnfiltered = state.rubric === 'all' && state.source === 'all' && !state.query.trim();

  if (!hero || !isUnfiltered) {
    featuredSection.hidden = true;
    return;
  }

  featuredSection.hidden = false;
  featuredDate.textContent = hero.date || '';
  featuredArticle.textContent = '';

  const imgWrap = createEl('div', 'featured__image-wrap');
  const img = createEl('img', 'featured__image');
  img.src = hero.image || 'brand/Vintage_Victorian_ink_engraving_illustration_fine_dark_charc.jpg';
  img.alt = hero.title;
  imgWrap.appendChild(img);

  const copy = createEl('div', 'featured__copy');

  const meta = createEl('div', 'article-meta');
  meta.appendChild(createEl('span', '', hero.rubric || 'Литература'));
  meta.appendChild(createEl('span', 'meta-muted', '·'));
  meta.appendChild(createEl('span', 'meta-muted', hero.readTime || '5 мин'));

  const title = createEl('h2', 'featured__title', hero.title);
  const excerpt = createEl('p', 'featured__excerpt', hero.excerpt || '');

  const byline = createEl('div', 'byline');
  byline.appendChild(createEl('span', '', `${hero.author || 'Редакция Чердака'} · ${hero.date || ''}`));
  const readBtn = createEl('button', 'rect-btn', 'Читать материал ↗');
  readBtn.type = 'button';
  byline.appendChild(readBtn);

  copy.append(meta, title, excerpt, byline);
  featuredArticle.append(imgWrap, copy);

  featuredArticle.onclick = () => openArticle(hero.id);
}

function buildArticleCard(item) {
  const card = createEl('article', 'article-card');
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', `Читать статью: ${item.title}`);

  const top = createEl('div');
  const imgWrap = createEl('div', 'article-card__image-wrap');
  const img = createEl('img', 'article-card__image');
  img.src = item.image || 'brand/Vintage_19th-century_book_engraving_illustration_fine_dark_c.jpg';
  img.alt = item.title;
  img.loading = 'lazy';
  imgWrap.appendChild(img);

  const copy = createEl('div', 'article-card__copy');
  const meta = createEl('div', 'article-card__meta');
  meta.appendChild(createEl('span', '', item.rubric || 'Литература'));
  meta.appendChild(createEl('span', '', item.readTime || '5 мин'));

  const title = createEl('h3', 'article-card__title', item.title);
  const excerpt = createEl('p', 'article-card__excerpt', item.excerpt || '');

  copy.append(meta, title, excerpt);
  top.append(imgWrap, copy);

  const footer = createEl('div', 'article-card__footer');
  footer.appendChild(createEl('span', '', item.author || 'Редакция Чердака'));
  footer.appendChild(createEl('span', '', item.date || ''));

  card.append(top, footer);

  card.addEventListener('click', () => openArticle(item.id));
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openArticle(item.id);
    }
  });

  return card;
}

function renderGrid() {
  const q = state.query.trim().toLowerCase();
  const isUnfiltered = state.rubric === 'all' && state.source === 'all' && !q;

  const baseList = isUnfiltered && state.articles.length > 1
    ? state.articles.slice(1)
    : state.articles;

  const filtered = baseList.filter((item) => {
    const matchRubric = state.rubric === 'all' || item.rubric === state.rubric;
    const matchSource = state.source === 'all' || item.source === state.source;
    const matchQuery =
      !q ||
      (item.title && item.title.toLowerCase().includes(q)) ||
      (item.excerpt && item.excerpt.toLowerCase().includes(q)) ||
      (item.author && item.author.toLowerCase().includes(q));
    return matchRubric && matchSource && matchQuery;
  });

  feedHeading.textContent = state.rubric === 'all' ? 'Материалы' : state.rubric;
  resultCount.textContent = `Показано: ${filtered.length}`;

  if (introIndex) {
    introIndex.textContent = '';
    const countText = `01 / ${String(state.articles.length || 1).padStart(2, '0')}`;
    introIndex.appendChild(document.createTextNode(countText));
    introIndex.appendChild(document.createElement('br'));
    introIndex.appendChild(document.createTextNode('ЧЕРДАК МЕДИА'));
  }

  articlesGrid.textContent = '';

  if (filtered.length === 0) {
    emptyState.hidden = false;
    return;
  }

  emptyState.hidden = true;
  filtered.forEach((item) => {
    articlesGrid.appendChild(buildArticleCard(item));
  });
}

function renderArticlePage(articleId) {
  const idx = state.articles.findIndex((a) => a.id === articleId);
  if (idx === -1) {
    showHome(false);
    return;
  }

  const article = state.articles[idx];
  state.activeArticleId = article.id;

  document.body.classList.add('is-reading');
  mainEl.hidden = true;
  articlePage.hidden = false;
  document.title = `${article.title} — Чердак Медиа`;

  articlePageContent.textContent = '';

  // Hero статьи
  const hero = createEl('header', 'article-hero');
  const meta = createEl('div', 'article-meta');
  meta.style.justifyContent = 'center';
  meta.appendChild(createEl('span', '', article.rubric || 'Литература'));
  meta.appendChild(createEl('span', 'meta-muted', '·'));
  meta.appendChild(createEl('span', 'meta-muted', article.date || ''));
  meta.appendChild(createEl('span', 'meta-muted', '·'));
  meta.appendChild(createEl('span', 'meta-muted', `${article.readTime || '5 мин'} чтения`));

  const h1 = createEl('h1', '', article.title);
  hero.append(meta, h1);

  if (article.lead) {
    hero.appendChild(createEl('p', 'article-hero__lead', article.lead));
  }

  hero.appendChild(
    createEl('div', 'article-authorline', `${article.author || 'Редакция Чердака'}`)
  );

  if (article.image) {
    const img = createEl('img', 'article-hero__image');
    img.src = article.image;
    img.alt = article.title;
    hero.appendChild(img);
  }

  // Текстовая колонка
  const reading = createEl('div', 'article-reading');
  let dropCapApplied = false;

  (article.body || [])
    .map((p) => p.replace(/[\u200b-\u200d\ufeff]/g, '').trim())
    .filter((p) => p && !/^[-_=*—–·•\s]+$/.test(p))
    .forEach((pText) => {
      const p = createEl('p', '', pText);
      if (!dropCapApplied && /^\p{L}/u.test(pText) && pText.length >= 40) {
        dropCapApplied = true;
        p.className = 'drop-cap';
      }
      reading.appendChild(p);
    });

  if (article.quote) {
    reading.appendChild(createEl('blockquote', '', article.quote));
  }

  // Источник публикации
  const sourceBox = createEl('div', 'article-source');
  const sourceLink = createEl('a');
  sourceLink.href = article.sourceUrl || 'https://t.me/photopoisen';
  sourceLink.target = '_blank';
  sourceLink.rel = 'noopener noreferrer';
  sourceLink.appendChild(createSourceSvg(article.source));
  sourceLink.appendChild(
    createEl(
      'span',
      '',
      article.source === 'Instagram'
        ? 'Оригинал публикации в Instagram'
        : 'Оригинал публикации в Telegram'
    )
  );
  sourceBox.appendChild(sourceLink);
  sourceBox.appendChild(createEl('span', '', 'Сохранено в архиве Чердак Медиа'));
  reading.appendChild(sourceBox);

  // Предыдущий / Следующий материал
  if (state.articles.length > 1) {
    const navWrap = createEl('div', 'article-nav-links');
    const prevItem = state.articles[(idx - 1 + state.articles.length) % state.articles.length];
    const nextItem = state.articles[(idx + 1) % state.articles.length];

    const prevBtn = createEl('button', 'article-nav-btn');
    prevBtn.type = 'button';
    prevBtn.appendChild(createEl('span', '', '← Предыдущий материал'));
    prevBtn.appendChild(createEl('strong', '', prevItem.title));
    prevBtn.onclick = () => openArticle(prevItem.id);

    const nextBtn = createEl('button', 'article-nav-btn article-nav-btn--next');
    nextBtn.type = 'button';
    nextBtn.appendChild(createEl('span', '', 'Следующий материал →'));
    nextBtn.appendChild(createEl('strong', '', nextItem.title));
    nextBtn.onclick = () => openArticle(nextItem.id);

    navWrap.append(prevBtn, nextBtn);
    reading.appendChild(navWrap);
  }

  articlePageContent.append(hero, reading);

  // Читать далее
  const related = state.articles.filter((a) => a.id !== article.id).slice(0, 3);
  relatedGrid.textContent = '';
  if (related.length > 0) {
    relatedSection.hidden = false;
    related.forEach((rel) => relatedGrid.appendChild(buildArticleCard(rel)));
  } else {
    relatedSection.hidden = true;
  }

  window.scrollTo({ top: 0, behavior: 'instant' });
  updateReadingProgress();
}

function openArticle(articleId, push = true) {
  if (push) {
    const url = new URL(window.location.href);
    url.searchParams.set('article', articleId);
    url.hash = '';
    window.history.pushState({ articleId }, '', url.toString());
  }
  renderArticlePage(articleId);
}

function showHome(push = true) {
  state.activeArticleId = null;
  document.body.classList.remove('is-reading');
  articlePage.hidden = true;
  mainEl.hidden = false;
  readingProgressBar.style.width = '0%';
  document.title = 'Чердак Медиа — независимый культурный журнал';

  if (push) {
    const url = new URL(window.location.href);
    url.searchParams.delete('article');
    url.hash = '';
    window.history.pushState({}, '', url.toString());
  }
}

function updateReadingProgress() {
  if (articlePage.hidden) {
    readingProgressBar.style.width = '0%';
    return;
  }
  const scrollTop = window.scrollY;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
  readingProgressBar.style.width = `${pct}%`;
}

function syncNavButtons() {
  document.querySelectorAll('.nav-link').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.rubric === state.rubric);
  });
}

function handleRouteFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const qId = params.get('article');
  const hashId = window.location.hash.startsWith('#/post/')
    ? decodeURIComponent(window.location.hash.replace('#/post/', ''))
    : null;
  const targetId = qId || hashId;

  if (targetId && state.articles.some((a) => a.id === targetId)) {
    renderArticlePage(targetId);
  } else {
    showHome(false);
  }
}

async function loadArticles() {
  loadingState.hidden = false;
  errorState.hidden = true;
  emptyState.hidden = true;

  try {
    const resp = await fetch('data/articles.json', { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    if (!Array.isArray(data)) throw new Error('Invalid JSON');
    state.articles = data;
    loadingState.hidden = true;
    renderFeatured();
    renderGrid();
    handleRouteFromUrl();
  } catch {
    loadingState.hidden = true;
    errorState.hidden = false;
  }
}

// Слушатели событий
document.querySelectorAll('.nav-link').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.rubric = btn.dataset.rubric || 'all';
    syncNavButtons();
    if (!articlePage.hidden) showHome(true);
    renderFeatured();
    renderGrid();
    mobileNav.hidden = true;
    menuToggle.setAttribute('aria-expanded', 'false');
  });
});

sourceFilter.addEventListener('change', (e) => {
  state.source = e.target.value;
  renderFeatured();
  renderGrid();
});

searchToggle.addEventListener('click', () => {
  const opening = searchPanel.hidden;
  searchPanel.hidden = !opening;
  searchToggle.setAttribute('aria-expanded', String(opening));
  if (opening) searchInput.focus();
});

searchClose.addEventListener('click', () => {
  searchPanel.hidden = true;
  searchToggle.setAttribute('aria-expanded', 'false');
  if (state.query) {
    state.query = '';
    searchInput.value = '';
    renderFeatured();
    renderGrid();
  }
});

searchInput.addEventListener('input', (e) => {
  state.query = e.target.value;
  if (!articlePage.hidden) showHome(true);
  renderFeatured();
  renderGrid();
});

menuToggle.addEventListener('click', () => {
  const opening = mobileNav.hidden;
  mobileNav.hidden = !opening;
  menuToggle.setAttribute('aria-expanded', String(opening));
});

document.getElementById('resetFilters').addEventListener('click', () => {
  state.rubric = 'all';
  state.source = 'all';
  state.query = '';
  sourceFilter.value = 'all';
  searchInput.value = '';
  syncNavButtons();
  renderFeatured();
  renderGrid();
});

document.getElementById('retryLoad').addEventListener('click', loadArticles);

document.getElementById('homeLink').addEventListener('click', (e) => {
  e.preventDefault();
  state.rubric = 'all';
  state.source = 'all';
  state.query = '';
  sourceFilter.value = 'all';
  searchInput.value = '';
  syncNavButtons();
  showHome(true);
  renderFeatured();
  renderGrid();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

backToFeedBtn.addEventListener('click', () => showHome(true));

shareArticleBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    shareArticleBtn.textContent = 'Ссылка скопирована ✓';
  } catch {
    shareArticleBtn.textContent = 'Скопируйте из адресной строки';
  }
  setTimeout(() => {
    shareArticleBtn.textContent = 'Скопировать ссылку';
  }, 2000);
});

window.addEventListener('scroll', updateReadingProgress, { passive: true });
window.addEventListener('popstate', handleRouteFromUrl);

loadArticles();
