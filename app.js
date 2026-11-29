const LS_KEYS = {
  USER: 'cherdak_user',
  BOOKMARKS: 'cherdak_bookmarks',
  NOTES: 'cherdak_notes',
  ARTICLES_OVERRIDES: 'cherdak_articles_overrides',
  INTEGRATIONS: 'cherdak_integrations',
  SB_CUSTOM: 'cherdak_supabase_custom'
};

const DEFAULT_INTEGRATIONS = {
  telegram_channel: 'photopoisen',
  telegram_auto_sync: true,
  instagram_url: 'https://instagram.com',
  editorial_contact: 'https://t.me/mgotsk'
};

const state = {
  articles: [],
  rubric: 'all',
  source: 'all',
  tag: '',
  query: '',
  activeArticleId: null,
  user: null,
  authMode: 'signin', // 'signin' | 'signup'
  previewAsReader: false,
  bookmarks: new Set(),
  notes: {},
  highlights: [],
  pendingSelectionQuote: '',
  integrations: { ...DEFAULT_INTEGRATIONS },
  sb: null,
  usingSupabase: false
};

// DOM элементы
const mainEl = document.getElementById('main');
const articlePage = document.getElementById('articlePage');
const libraryView = document.getElementById('libraryView');
const adminView = document.getElementById('adminView');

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
const bookmarkArticleBtn = document.getElementById('bookmarkArticleBtn');

// Заметки на странице статьи
const noteGuestPrompt = document.getElementById('noteGuestPrompt');
const noteEditorWrap = document.getElementById('noteEditorWrap');
const articleNoteInput = document.getElementById('articleNoteInput');
const saveNoteBtn = document.getElementById('saveNoteBtn');
const noteSaveStatus = document.getElementById('noteSaveStatus');

// Хедер: авторизация, закладки, админка
const authOpenBtn = document.getElementById('authOpenBtn');
const authBtnLabel = document.getElementById('authBtnLabel');
const bookmarksOpenBtn = document.getElementById('bookmarksOpenBtn');
const bookmarksCount = document.getElementById('bookmarksCount');
const adminOpenBtn = document.getElementById('adminOpenBtn');
const exitReaderPreviewBtn = document.getElementById('exitReaderPreviewBtn');

// Модалка авторизации
const authModal = document.getElementById('authModal');
const authModalTitle = document.getElementById('authModalTitle');
const authForm = document.getElementById('authForm');
const authEmail = document.getElementById('authEmail');
const authPassword = document.getElementById('authPassword');
const authSubmitBtn = document.getElementById('authSubmitBtn');
const authToggleModeBtn = document.getElementById('authToggleModeBtn');
const authErrorMsg = document.getElementById('authErrorMsg');

// Кабинет закладок и заметок
const libraryList = document.getElementById('libraryList');
const libraryUserLabel = document.getElementById('libraryUserLabel');

// Админка
const adminDbBadge = document.getElementById('adminDbBadge');
const adminArticlesList = document.getElementById('adminArticlesList');
const integrationsForm = document.getElementById('integrationsForm');
const integrationsStatus = document.getElementById('integrationsStatus');
const supabaseConfigForm = document.getElementById('supabaseConfigForm');
const supabaseStatus = document.getElementById('supabaseStatus');

// Редактор статьи
const editorModal = document.getElementById('editorModal');
const editorModalTitle = document.getElementById('editorModalTitle');
const articleEditorForm = document.getElementById('articleEditorForm');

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

function getPublicArticles() {
  return state.articles.filter((a) => a.status !== 'hidden');
}

function initSupabaseClient() {
  let custom = {};
  try {
    custom = JSON.parse(localStorage.getItem(LS_KEYS.SB_CUSTOM) || '{}');
  } catch {
    custom = {};
  }
  const cfg = window.CHERDAK_CONFIG || {};
  const url = custom.url || cfg.SUPABASE_URL || '';
  const key = custom.key || cfg.SUPABASE_ANON_KEY || '';

  if (url && key && window.supabase && typeof window.supabase.createClient === 'function') {
    state.sb = window.supabase.createClient(url, key);
    state.usingSupabase = true;
    adminDbBadge.textContent = 'РЕЖИМ: SUPABASE (POSTGRESQL + AUTH)';
  } else {
    state.sb = null;
    state.usingSupabase = false;
    adminDbBadge.textContent = 'РЕЖИМ: ЛОКАЛЬНАЯ БД (LOCALSTORAGE)';
  }

  document.getElementById('cfgSupabaseUrl').value = url;
  document.getElementById('cfgSupabaseKey').value = key;
}

// --- АВТОРИЗАЦИЯ ---
async function restoreSession() {
  if (state.usingSupabase) {
    const { data } = await state.sb.auth.getSession();
    if (data && data.session && data.session.user) {
      const u = data.session.user;
      const { data: prof } = await state.sb
        .from('profiles')
        .select('role, display_name')
        .eq('id', u.id)
        .single();
      state.user = {
        id: u.id,
        email: u.email,
        role: (prof && prof.role) || 'reader'
      };
    } else {
      state.user = null;
    }
  } else {
    try {
      state.user = JSON.parse(localStorage.getItem(LS_KEYS.USER) || 'null');
    } catch {
      state.user = null;
    }
  }
  await loadUserLibrary();
  updateAuthUI();
}

function updateAuthUI() {
  if (state.user) {
    const isAdmin = state.user.role === 'admin';
    const isReaderPreview = isAdmin && state.previewAsReader;
    authBtnLabel.textContent = isAdmin && !isReaderPreview ? 'Выйти (Админ)' : 'Выйти';
    bookmarksOpenBtn.hidden = false;
    const totalSaved = new Set([
      ...state.bookmarks,
      ...Object.keys(state.notes),
      ...state.highlights.map((h) => h.article_id)
    ]).size;
    bookmarksCount.textContent = String(totalSaved);
    adminOpenBtn.hidden = !isAdmin || isReaderPreview;
    exitReaderPreviewBtn.hidden = !isReaderPreview;
  } else {
    state.previewAsReader = false;
    authBtnLabel.textContent = 'Войти';
    bookmarksOpenBtn.hidden = true;
    adminOpenBtn.hidden = true;
    exitReaderPreviewBtn.hidden = true;
  }

  if (state.activeArticleId) {
    updateArticleBookmarkAndNoteUI(state.activeArticleId);
  }
}

async function signOut() {
  if (state.usingSupabase) {
    await state.sb.auth.signOut();
  } else {
    localStorage.removeItem(LS_KEYS.USER);
  }
  state.user = null;
  state.bookmarks = new Set();
  state.notes = {};
  updateAuthUI();
  if (!adminView.hidden || !libraryView.hidden) {
    showHome(true);
  }
}

// --- ЗАКЛАДКИ И ЗАМЕТКИ ---
async function loadUserLibrary() {
  state.bookmarks = new Set();
  state.notes = {};
  state.highlights = [];
  if (!state.user) return;

  if (state.usingSupabase) {
    const { data: bm } = await state.sb
      .from('bookmarks')
      .select('article_id')
      .eq('user_id', state.user.id);
    if (bm) bm.forEach((row) => state.bookmarks.add(row.article_id));

    const { data: nt } = await state.sb
      .from('reading_notes')
      .select('article_id, note_text')
      .eq('user_id', state.user.id);
    if (nt) nt.forEach((row) => {
      state.notes[row.article_id] = row.note_text;
    });

    const { data: hl } = await state.sb
      .from('highlights')
      .select('id, article_id, quote_text, note_text, created_at')
      .eq('user_id', state.user.id)
      .order('created_at', { ascending: false });
    state.highlights = hl || [];
  } else {
    try {
      const bmMap = JSON.parse(localStorage.getItem(LS_KEYS.BOOKMARKS) || '{}');
      (bmMap[state.user.id] || []).forEach((id) => state.bookmarks.add(id));
      const ntMap = JSON.parse(localStorage.getItem(LS_KEYS.NOTES) || '{}');
      state.notes = ntMap[state.user.id] || {};
      const hlMap = JSON.parse(localStorage.getItem('cherdak_highlights') || '{}');
      state.highlights = hlMap[state.user.id] || [];
    } catch {
      state.bookmarks = new Set();
      state.notes = {};
      state.highlights = [];
    }
  }
}

async function saveHighlight(articleId, quoteText, noteText) {
  if (!state.user) {
    openAuthModal();
    return null;
  }
  const cleanQuote = quoteText.trim();
  const cleanNote = (noteText || '').trim();
  if (!cleanQuote) return null;

  let created = null;
  if (state.usingSupabase) {
    const { data, error } = await state.sb
      .from('highlights')
      .insert({
        user_id: state.user.id,
        article_id: articleId,
        quote_text: cleanQuote,
        note_text: cleanNote
      })
      .select('id, article_id, quote_text, note_text, created_at')
      .single();
    if (!error && data) created = data;
  } else {
    created = {
      id: Date.now(),
      article_id: articleId,
      quote_text: cleanQuote,
      note_text: cleanNote,
      created_at: new Date().toISOString()
    };
    const hlMap = JSON.parse(localStorage.getItem('cherdak_highlights') || '{}');
    const arr = hlMap[state.user.id] || [];
    arr.unshift(created);
    hlMap[state.user.id] = arr;
    localStorage.setItem('cherdak_highlights', JSON.stringify(hlMap));
  }

  if (created) {
    state.highlights.unshift(created);
    if (!state.bookmarks.has(articleId)) {
      await toggleBookmark(articleId);
    } else {
      updateAuthUI();
    }
    if (state.activeArticleId === articleId) {
      renderArticlePage(articleId);
    }
  }
  return created;
}

async function deleteHighlight(highlightId) {
  state.highlights = state.highlights.filter((h) => h.id !== highlightId);
  if (state.usingSupabase) {
    await state.sb.from('highlights').delete().eq('id', highlightId);
  } else if (state.user) {
    const hlMap = JSON.parse(localStorage.getItem('cherdak_highlights') || '{}');
    hlMap[state.user.id] = state.highlights;
    localStorage.setItem('cherdak_highlights', JSON.stringify(hlMap));
  }
  updateAuthUI();
}

async function toggleBookmark(articleId) {
  if (!state.user) {
    openAuthModal();
    return;
  }
  const has = state.bookmarks.has(articleId);
  if (has) {
    state.bookmarks.delete(articleId);
  } else {
    state.bookmarks.add(articleId);
  }

  if (state.usingSupabase) {
    if (has) {
      await state.sb
        .from('bookmarks')
        .delete()
        .eq('user_id', state.user.id)
        .eq('article_id', articleId);
    } else {
      await state.sb
        .from('bookmarks')
        .upsert({ user_id: state.user.id, article_id: articleId });
    }
  } else {
    const bmMap = JSON.parse(localStorage.getItem(LS_KEYS.BOOKMARKS) || '{}');
    bmMap[state.user.id] = Array.from(state.bookmarks);
    localStorage.setItem(LS_KEYS.BOOKMARKS, JSON.stringify(bmMap));
  }

  updateAuthUI();
}

async function saveArticleNote(articleId, text) {
  if (!state.user) {
    openAuthModal();
    return;
  }
  const trimmed = text.trim();
  if (trimmed) {
    state.notes[articleId] = trimmed;
  } else {
    delete state.notes[articleId];
  }

  if (state.usingSupabase) {
    if (trimmed) {
      await state.sb.from('reading_notes').upsert(
        { user_id: state.user.id, article_id: articleId, note_text: trimmed },
        { onConflict: 'user_id,article_id' }
      );
    } else {
      await state.sb
        .from('reading_notes')
        .delete()
        .eq('user_id', state.user.id)
        .eq('article_id', articleId);
    }
  } else {
    const ntMap = JSON.parse(localStorage.getItem(LS_KEYS.NOTES) || '{}');
    ntMap[state.user.id] = state.notes;
    localStorage.setItem(LS_KEYS.NOTES, JSON.stringify(ntMap));
  }

  noteSaveStatus.textContent = 'Сохранено ✓';
  updateAuthUI();
  setTimeout(() => {
    noteSaveStatus.textContent = '';
  }, 2000);
}

function updateArticleBookmarkAndNoteUI(articleId) {
  const isSaved = state.bookmarks.has(articleId);
  bookmarkArticleBtn.textContent = isSaved ? 'В закладках ★' : 'Сохранить в закладки';
  bookmarkArticleBtn.classList.toggle('is-bookmarked', isSaved);

  const openLibBtn = document.getElementById('openLibraryFromNoteBtn');
  const commentForm = document.getElementById('commentForm');

  if (state.user) {
    noteGuestPrompt.hidden = true;
    noteEditorWrap.hidden = false;
    openLibBtn.hidden = false;
    commentForm.hidden = false;
    articleNoteInput.value = state.notes[articleId] || '';
  } else {
    noteGuestPrompt.hidden = false;
    noteEditorWrap.hidden = true;
    openLibBtn.hidden = true;
    commentForm.hidden = true;
  }
}

// --- ПУБЛИЧНЫЕ КОММЕНТАРИИ ---
async function loadArticleComments(articleId) {
  const listEl = document.getElementById('commentsList');
  const countEl = document.getElementById('commentsCount');
  listEl.textContent = '';
  let comments = [];

  if (state.usingSupabase) {
    const { data } = await state.sb
      .from('comments')
      .select('id, user_id, author_name, comment_text, created_at')
      .eq('article_id', articleId)
      .order('created_at', { ascending: false });
    comments = data || [];
  } else {
    try {
      const map = JSON.parse(localStorage.getItem('cherdak_comments') || '{}');
      comments = map[articleId] || [];
    } catch {
      comments = [];
    }
  }

  countEl.textContent = String(comments.length);

  if (comments.length === 0) {
    listEl.appendChild(
      createEl('p', 'notes-box__guest', 'Пока нет комментариев. Будьте первым, кто поделится мыслью.')
    );
    return;
  }

  comments.forEach((c) => {
    const item = createEl('div', 'comment-item');
    const top = createEl('div', 'comment-item__top');
    top.appendChild(createEl('span', 'comment-item__author', c.author_name));
    top.appendChild(
      createEl('span', 'comment-item__date', (c.created_at || '').slice(0, 10))
    );
    item.appendChild(top);
    item.appendChild(createEl('p', 'comment-item__text', c.comment_text));

    const canDelete =
      state.user && (state.user.id === c.user_id || state.user.role === 'admin');
    if (canDelete) {
      const delBtn = createEl('button', 'comment-item__delete', 'Удалить');
      delBtn.type = 'button';
      delBtn.onclick = () => deleteComment(c.id, articleId);
      item.appendChild(delBtn);
    }

    listEl.appendChild(item);
  });
}

async function postComment(articleId, text) {
  if (!state.user) {
    openAuthModal();
    return;
  }
  const trimmed = text.trim();
  if (!trimmed) return;

  const authorName = (state.user.email || 'Читатель').split('@')[0];

  if (state.usingSupabase) {
    await state.sb.from('comments').insert({
      article_id: articleId,
      user_id: state.user.id,
      author_name: authorName,
      comment_text: trimmed
    });
  } else {
    const map = JSON.parse(localStorage.getItem('cherdak_comments') || '{}');
    const list = map[articleId] || [];
    list.unshift({
      id: Date.now(),
      user_id: state.user.id,
      author_name: authorName,
      comment_text: trimmed,
      created_at: new Date().toISOString()
    });
    map[articleId] = list;
    localStorage.setItem('cherdak_comments', JSON.stringify(map));
  }

  await loadArticleComments(articleId);
}

async function deleteComment(commentId, articleId) {
  if (state.usingSupabase) {
    await state.sb.from('comments').delete().eq('id', commentId);
  } else {
    const map = JSON.parse(localStorage.getItem('cherdak_comments') || '{}');
    map[articleId] = (map[articleId] || []).filter((c) => c.id !== commentId);
    localStorage.setItem('cherdak_comments', JSON.stringify(map));
  }
  await loadArticleComments(articleId);
}

// --- ИНТЕГРАЦИИ ---
async function loadIntegrations() {
  if (state.usingSupabase) {
    const { data } = await state.sb
      .from('integration_settings')
      .select('*')
      .eq('id', 1)
      .single();
    if (data) {
      state.integrations = {
        telegram_channel: data.telegram_channel,
        telegram_auto_sync: data.telegram_auto_sync,
        instagram_url: data.instagram_url,
        editorial_contact: data.editorial_contact
      };
    }
  } else {
    try {
      const saved = JSON.parse(localStorage.getItem(LS_KEYS.INTEGRATIONS) || 'null');
      if (saved) state.integrations = { ...DEFAULT_INTEGRATIONS, ...saved };
    } catch {
      state.integrations = { ...DEFAULT_INTEGRATIONS };
    }
  }
  applyIntegrationsToUI();
}

function applyIntegrationsToUI() {
  const tgUrl = `https://t.me/${state.integrations.telegram_channel.replace(/^@/, '')}`;
  const headerTg = document.getElementById('headerTgLink');
  const footerTg = document.getElementById('footerTgLink');
  const headerIg = document.getElementById('headerIgLink');
  const footerIg = document.getElementById('footerIgLink');
  const footerEd = document.getElementById('footerEditorialLink');
  const manifestoLink = document.querySelector('#manifesto a.text-link');

  if (headerTg) headerTg.href = tgUrl;
  if (footerTg) footerTg.href = tgUrl;
  if (headerIg) headerIg.href = state.integrations.instagram_url;
  if (footerIg) footerIg.href = state.integrations.instagram_url;
  if (footerEd) footerEd.href = state.integrations.editorial_contact;
  if (manifestoLink) manifestoLink.href = state.integrations.editorial_contact;

  document.getElementById('cfgTelegramChannel').value = state.integrations.telegram_channel;
  document.getElementById('cfgTelegramAutoSync').checked = Boolean(
    state.integrations.telegram_auto_sync
  );
  document.getElementById('cfgInstagramUrl').value = state.integrations.instagram_url;
  document.getElementById('cfgEditorialContact').value = state.integrations.editorial_contact;
}

// --- РЕНДЕР ГЛАВНОЙ И СТАТЕЙ ---
function hideAllViews() {
  mainEl.hidden = true;
  articlePage.hidden = true;
  libraryView.hidden = true;
  adminView.hidden = true;
  document.body.classList.remove('is-reading');
  readingProgressBar.style.width = '0%';
}

function parseTagsInput(raw) {
  const seen = new Set();
  return String(raw || '')
    .split(/[,\s]+/)
    .map((t) => t.replace(/^#+/, '').trim().toLowerCase())
    .filter((t) => {
      if (!t || seen.has(t)) return false;
      seen.add(t);
      return true;
    });
}

function selectTagFilter(tag) {
  state.tag = state.tag === tag ? '' : tag;
  if (!articlePage.hidden || !libraryView.hidden || !adminView.hidden) {
    showHome(true);
  }
  renderFeatured();
  renderGrid();
  document.getElementById('archiveSection')?.scrollIntoView({ behavior: 'smooth' });
}

function buildTagList(tags, { center = false, limit = 10 } = {}) {
  const list = Array.isArray(tags) ? tags.slice(0, limit) : [];
  if (list.length === 0) return null;
  const wrap = createEl('div', `tag-list${center ? ' tag-list--center' : ''}`);
  list.forEach((tag) => {
    const clean = String(tag).replace(/^#+/, '');
    const chip = createEl(
      'button',
      `tag-chip${state.tag === clean ? ' tag-chip--active' : ''}`,
      `#${clean}`
    );
    chip.type = 'button';
    chip.addEventListener('click', (e) => {
      e.stopPropagation();
      selectTagFilter(clean);
    });
    wrap.appendChild(chip);
  });
  return wrap;
}

function renderFeatured() {
  const pub = getPublicArticles();
  const hero = pub[0];
  const isUnfiltered =
    state.rubric === 'all' && state.source === 'all' && !state.tag && !state.query.trim();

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

  copy.append(meta, title, excerpt);
  const heroTags = buildTagList(hero.tags, { limit: 4 });
  if (heroTags) copy.appendChild(heroTags);
  copy.appendChild(byline);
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
  const cardTags = buildTagList(item.tags, { limit: 3 });
  if (cardTags) copy.appendChild(cardTags);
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
  const pub = getPublicArticles();
  const q = state.query.trim().toLowerCase();
  const isUnfiltered =
    state.rubric === 'all' && state.source === 'all' && !state.tag && !q;

  const baseList = isUnfiltered && pub.length > 1 ? pub.slice(1) : pub;

  const filtered = baseList.filter((item) => {
    const matchRubric = state.rubric === 'all' || item.rubric === state.rubric;
    const matchSource = state.source === 'all' || item.source === state.source;
    const matchTag =
      !state.tag ||
      (Array.isArray(item.tags) &&
        item.tags.some((t) => String(t).replace(/^#+/, '').toLowerCase() === state.tag));
    const matchQuery =
      !q ||
      (item.title && item.title.toLowerCase().includes(q)) ||
      (item.excerpt && item.excerpt.toLowerCase().includes(q)) ||
      (item.author && item.author.toLowerCase().includes(q)) ||
      (Array.isArray(item.tags) && item.tags.some((t) => String(t).toLowerCase().includes(q)));
    return matchRubric && matchSource && matchTag && matchQuery;
  });

  const activeTagBtn = document.getElementById('activeTagClearBtn');
  if (activeTagBtn) {
    if (state.tag) {
      activeTagBtn.hidden = false;
      activeTagBtn.textContent = `#${state.tag} ×`;
    } else {
      activeTagBtn.hidden = true;
    }
  }

  feedHeading.textContent = state.rubric === 'all' ? 'Материалы' : state.rubric;
  resultCount.textContent = `Показано: ${filtered.length}`;

  if (introIndex) {
    introIndex.textContent = '';
    const countText = `01 / ${String(pub.length || 1).padStart(2, '0')}`;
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
  filtered.forEach((item) => articlesGrid.appendChild(buildArticleCard(item)));
}

function renderArticlePage(articleId) {
  const pub = getPublicArticles();
  const idx = pub.findIndex((a) => a.id === articleId);
  if (idx === -1) {
    showHome(false);
    return;
  }

  const article = pub[idx];
  state.activeArticleId = article.id;

  hideAllViews();
  document.body.classList.add('is-reading');
  articlePage.hidden = false;
  document.title = `${article.title} — ЧЕРДАК медиа`;

  articlePageContent.textContent = '';

  const hero = createEl('header', 'article-hero');
  const meta = createEl('div', 'article-meta');
  meta.style.justifyContent = 'center';
  meta.appendChild(createEl('span', '', article.rubric || 'Литература'));
  meta.appendChild(createEl('span', 'meta-muted', '·'));
  meta.appendChild(createEl('span', 'meta-muted', article.date || ''));
  meta.appendChild(createEl('span', 'meta-muted', '·'));
  meta.appendChild(createEl('span', 'meta-muted', `${article.readTime || '5 мин'} чтения`));

  hero.append(meta, createEl('h1', '', article.title));
  if (article.lead) hero.appendChild(createEl('p', 'article-hero__lead', article.lead));
  hero.appendChild(createEl('div', 'article-authorline', article.author || 'Редакция Чердака'));
  const pageTags = buildTagList(article.tags, { center: true });
  if (pageTags) hero.appendChild(pageTags);

  if (article.image) {
    const img = createEl('img', 'article-hero__image');
    img.src = article.image;
    img.alt = article.title;
    hero.appendChild(img);
  }

  const reading = createEl('div', 'article-reading');
  const articleHighlights = state.highlights.filter((h) => h.article_id === article.id);
  let dropCapApplied = false;

  (article.body || [])
    .map((p) => p.replace(/[\u200b-\u200d\ufeff]/g, '').trim())
    .filter((p) => p && !/^[-_=*—–·•\s]+$/.test(p))
    .forEach((pText) => {
      const p = createEl('p');
      if (!dropCapApplied && /^\p{L}/u.test(pText) && pText.length >= 40) {
        dropCapApplied = true;
        p.className = 'drop-cap';
      }

      const matched = articleHighlights.find((h) => h.quote_text && pText.includes(h.quote_text));
      if (matched) {
        const pos = pText.indexOf(matched.quote_text);
        const before = pText.slice(0, pos);
        const after = pText.slice(pos + matched.quote_text.length);
        if (before) p.appendChild(document.createTextNode(before));
        const mark = createEl('mark', 'saved-highlight', matched.quote_text);
        if (matched.note_text) mark.title = `Примечание: ${matched.note_text}`;
        p.appendChild(mark);
        if (after) p.appendChild(document.createTextNode(after));
      } else {
        p.textContent = pText;
      }
      reading.appendChild(p);
    });

  if (article.quote) {
    reading.appendChild(createEl('blockquote', '', article.quote));
  }

  const sourceBox = createEl('div', 'article-source');
  const sourceLink = createEl('a');
  sourceLink.href =
    article.sourceUrl || `https://t.me/${state.integrations.telegram_channel}`;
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
  sourceBox.appendChild(createEl('span', '', 'Сохранено в архиве ЧЕРДАК медиа'));
  reading.appendChild(sourceBox);

  if (pub.length > 1) {
    const navWrap = createEl('div', 'article-nav-links');
    const prevItem = pub[(idx - 1 + pub.length) % pub.length];
    const nextItem = pub[(idx + 1) % pub.length];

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
  updateArticleBookmarkAndNoteUI(article.id);
  loadArticleComments(article.id);

  const related = pub.filter((a) => a.id !== article.id).slice(0, 3);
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
  hideAllViews();
  mainEl.hidden = false;
  document.title = 'ЧЕРДАК медиа — авторский культурный журнал';

  if (push) {
    const url = new URL(window.location.href);
    url.searchParams.delete('article');
    url.hash = '';
    window.history.pushState({}, '', url.toString());
  }
}

// --- КАБИНЕТ ЗАКЛАДОК ---
function openLibraryView() {
  if (!state.user) {
    openAuthModal();
    return;
  }
  hideAllViews();
  libraryView.hidden = false;
  window.scrollTo({ top: 0, behavior: 'instant' });
  libraryUserLabel.textContent = state.user.email || 'ЧИТАТЕЛЬ';
  libraryList.textContent = '';

  const savedIds = new Set([
    ...state.bookmarks,
    ...Object.keys(state.notes),
    ...state.highlights.map((h) => h.article_id)
  ]);
  const items = state.articles.filter((a) => savedIds.has(a.id));

  if (items.length === 0) {
    libraryList.appendChild(
      createEl(
        'div',
        'state-message',
        'У вас пока нет сохранённых закладок и заметок. Выделите любой фрагмент текста в статье или добавьте статью в закладки.'
      )
    );
    return;
  }

  items.forEach((item) => {
    const row = createEl('div', 'cabinet-item');
    const info = createEl('div');
    info.appendChild(createEl('span', 'eyebrow', `${item.rubric} · ${item.date}`));
    const title = createEl('h3', 'cabinet-item__title', item.title);
    title.onclick = () => openArticle(item.id);
    info.appendChild(title);

    if (state.notes[item.id]) {
      info.appendChild(createEl('p', 'cabinet-item__note', `Заметка: ${state.notes[item.id]}`));
    }

    const itemHighlights = state.highlights.filter((h) => h.article_id === item.id);
    itemHighlights.forEach((hl) => {
      const qBox = createEl('div', 'cabinet-item__quote', `«${hl.quote_text}»`);
      info.appendChild(qBox);
      if (hl.note_text) {
        info.appendChild(createEl('p', 'cabinet-item__note', `Примечание: ${hl.note_text}`));
      }
      const delHl = createEl('button', 'comment-item__delete', 'Удалить цитату');
      delHl.type = 'button';
      delHl.onclick = async () => {
        await deleteHighlight(hl.id);
        openLibraryView();
      };
      info.appendChild(delHl);
    });

    const actions = createEl('div', 'admin-row__actions');
    const readBtn = createEl('button', 'social-btn', 'Открыть');
    readBtn.type = 'button';
    readBtn.onclick = () => openArticle(item.id);
    actions.appendChild(readBtn);

    if (state.bookmarks.has(item.id)) {
      const rmBtn = createEl('button', 'social-btn', 'Удалить закладку');
      rmBtn.type = 'button';
      rmBtn.onclick = async () => {
        await toggleBookmark(item.id);
        openLibraryView();
      };
      actions.appendChild(rmBtn);
    }

    row.append(info, actions);
    libraryList.appendChild(row);
  });
}

// --- АДМИНСКАЯ ПАНЕЛЬ ---
function openAdminView() {
  if (!state.user || state.user.role !== 'admin') {
    openAuthModal();
    return;
  }
  hideAllViews();
  adminView.hidden = false;
  window.scrollTo({ top: 0, behavior: 'instant' });
  renderAdminArticles();
}

function renderAdminArticles() {
  adminArticlesList.textContent = '';
  state.articles.forEach((item) => {
    const isHidden = item.status === 'hidden';
    const row = createEl('div', `admin-row ${isHidden ? 'admin-row--hidden' : ''}`);

    const info = createEl('div', 'admin-row__info');
    const pill = createEl(
      'span',
      `status-pill-tag ${isHidden ? 'status-pill-tag--hidden' : ''}`,
      isHidden ? 'Скрыта' : 'Опубликована'
    );
    info.appendChild(pill);
    info.appendChild(createEl('h3', 'admin-row__title', item.title));
    info.appendChild(
      createEl('div', 'admin-row__meta', `${item.rubric} · ${item.author} · ${item.date}`)
    );

    const actions = createEl('div', 'admin-row__actions');
    const toggleBtn = createEl(
      'button',
      'social-btn',
      isHidden ? 'Опубликовать' : 'Скрыть'
    );
    toggleBtn.type = 'button';
    toggleBtn.onclick = () => toggleArticleVisibility(item.id);

    const editBtn = createEl('button', 'social-btn', 'Редактировать');
    editBtn.type = 'button';
    editBtn.onclick = () => openArticleEditor(item);

    actions.append(toggleBtn, editBtn);
    row.append(info, actions);
    adminArticlesList.appendChild(row);
  });
}

async function persistArticleChange(article) {
  if (state.usingSupabase) {
    await state.sb.from('articles').upsert({
      id: article.id,
      external_id: article.externalId || article.id,
      status: article.status || 'published',
      source: article.source || 'Telegram',
      source_url: article.sourceUrl || null,
      rubric: article.rubric,
      title: article.title,
      excerpt: article.excerpt,
      body: article.body,
      quote: article.quote || null,
      author: article.author,
      image: article.image,
      tags: Array.isArray(article.tags) ? article.tags : [],
      read_time: article.readTime || '5 мин',
      date: article.date
    });
  } else {
    localStorage.setItem(LS_KEYS.ARTICLES_OVERRIDES, JSON.stringify(state.articles));
  }
}

async function toggleArticleVisibility(articleId) {
  const article = state.articles.find((a) => a.id === articleId);
  if (!article) return;
  article.status = article.status === 'hidden' ? 'published' : 'hidden';
  await persistArticleChange(article);
  renderAdminArticles();
  renderFeatured();
  renderGrid();
}

function openArticleEditor(article = null) {
  editorModal.hidden = false;
  if (article) {
    editorModalTitle.textContent = 'Редактировать материал';
    document.getElementById('editArticleId').value = article.id;
    document.getElementById('editTitle').value = article.title;
    document.getElementById('editRubric').value = article.rubric;
    document.getElementById('editAuthor').value = article.author;
    document.getElementById('editImage').value = article.image || '';
    document.getElementById('editExcerpt').value = article.excerpt || '';
    document.getElementById('editBody').value = (article.body || []).join('\n\n');
    document.getElementById('editQuote').value = article.quote || '';
    document.getElementById('editTags').value = (article.tags || []).join(', ');
  } else {
    editorModalTitle.textContent = 'Новая статья';
    articleEditorForm.reset();
    document.getElementById('editArticleId').value = '';
    document.getElementById('editAuthor').value = '@mgotsk';
    document.getElementById('editTags').value = '';
    document.getElementById('editImage').value =
      'brand/Vintage_Victorian_ink_engraving_illustration_fine_dark_charc.jpg';
  }
}

// --- ЗАГРУЗКА СТАТЕЙ ---
async function loadArticles() {
  loadingState.hidden = false;
  errorState.hidden = true;
  emptyState.hidden = true;

  try {
    if (state.usingSupabase) {
      const { data, error } = await state.sb
        .from('articles')
        .select('*')
        .order('date', { ascending: false });
      if (error) throw error;
      if (data && data.length > 0) {
        state.articles = data.map((row) => ({
          ...row,
          readTime: row.read_time || row.readTime || '5 мин',
          sourceUrl: row.source_url || row.sourceUrl,
          externalId: row.external_id || row.externalId
        }));
      } else {
        const resp = await fetch('data/articles.json', { cache: 'no-store' });
        state.articles = await resp.json();
      }
    } else {
      const overrides = JSON.parse(localStorage.getItem(LS_KEYS.ARTICLES_OVERRIDES) || 'null');
      if (Array.isArray(overrides) && overrides.length > 0) {
        state.articles = overrides;
      } else {
        const resp = await fetch('data/articles.json', { cache: 'no-store' });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data = await resp.json();
        if (!Array.isArray(data)) throw new Error('Invalid JSON');
        state.articles = data.map((a) => ({ ...a, status: a.status || 'published' }));
      }
    }

    loadingState.hidden = true;
    renderFeatured();
    renderGrid();
    handleRouteFromUrl();
  } catch {
    loadingState.hidden = true;
    errorState.hidden = false;
  }
}

// --- РОУТИНГ И ПРОГРЕСС ---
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

  if (targetId && getPublicArticles().some((a) => a.id === targetId)) {
    renderArticlePage(targetId);
  } else {
    showHome(false);
  }
}

// --- МОДАЛКИ И СЛУШАТЕЛИ ---
function openAuthModal() {
  authErrorMsg.textContent = '';
  authModal.hidden = false;
}

authOpenBtn.addEventListener('click', () => {
  if (state.user) {
    signOut();
  } else {
    openAuthModal();
  }
});

document.getElementById('noteLoginBtn').addEventListener('click', openAuthModal);
document.getElementById('authCloseBtn').addEventListener('click', () => {
  authModal.hidden = true;
});

authToggleModeBtn.addEventListener('click', () => {
  state.authMode = state.authMode === 'signin' ? 'signup' : 'signin';
  const isSignup = state.authMode === 'signup';
  authModalTitle.textContent = isSignup ? 'Регистрация' : 'Вход в Чердак медиа';
  authSubmitBtn.textContent = isSignup ? 'Создать аккаунт' : 'Войти';
  authToggleModeBtn.textContent = isSignup ? 'Уже есть аккаунт' : 'Регистрация';
  authErrorMsg.textContent = '';
});

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authErrorMsg.textContent = '';
  const email = authEmail.value.trim();
  const password = authPassword.value;

  if (state.usingSupabase) {
    const fn =
      state.authMode === 'signup'
        ? state.sb.auth.signUp({ email, password })
        : state.sb.auth.signInWithPassword({ email, password });
    const { error } = await fn;
    if (error) {
      authErrorMsg.textContent = error.message;
      return;
    }
    await restoreSession();
    authModal.hidden = true;
  } else {
    const demoUser = {
      id: `local-${email}`,
      email,
      role: email.includes('admin') ? 'admin' : 'reader'
    };
    localStorage.setItem(LS_KEYS.USER, JSON.stringify(demoUser));
    await restoreSession();
    authModal.hidden = true;
  }
});

bookmarksOpenBtn.addEventListener('click', openLibraryView);
adminOpenBtn.addEventListener('click', openAdminView);
document.getElementById('adminPreviewReaderBtn').addEventListener('click', () => {
  state.previewAsReader = true;
  updateAuthUI();
  showHome(true);
});
exitReaderPreviewBtn.addEventListener('click', () => {
  state.previewAsReader = false;
  updateAuthUI();
  openAdminView();
});
document.getElementById('libraryBackBtn').addEventListener('click', () => showHome(true));
document.getElementById('adminBackBtn').addEventListener('click', () => showHome(true));

bookmarkArticleBtn.addEventListener('click', () => {
  if (state.activeArticleId) toggleBookmark(state.activeArticleId);
});

saveNoteBtn.addEventListener('click', () => {
  if (state.activeArticleId) {
    saveArticleNote(state.activeArticleId, articleNoteInput.value);
  }
});

document.getElementById('openLibraryFromNoteBtn').addEventListener('click', openLibraryView);

document.getElementById('publishNoteAsCommentBtn').addEventListener('click', async () => {
  if (!state.activeArticleId) return;
  const text = articleNoteInput.value.trim();
  if (!text) return;
  await saveArticleNote(state.activeArticleId, text);
  await postComment(state.activeArticleId, text);
  noteSaveStatus.textContent = 'Опубликовано в комментариях ✓';
});

document.getElementById('commentForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.activeArticleId) return;
  const input = document.getElementById('commentInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  await postComment(state.activeArticleId, text);
});

// Табы админки
async function renderAdminUsers() {
  const listEl = document.getElementById('adminUsersList');
  listEl.textContent = '';

  if (!state.usingSupabase) {
    listEl.appendChild(
      createEl(
        'div',
        'state-message',
        'Управление ролями пользователей работает после подключения Supabase.'
      )
    );
    return;
  }

  const { data, error } = await state.sb
    .from('profiles')
    .select('id, email, display_name, role, created_at')
    .order('created_at', { ascending: true });

  if (error) {
    listEl.appendChild(createEl('div', 'state-message', `Ошибка загрузки: ${error.message}`));
    return;
  }

  (data || []).forEach((prof) => {
    const isAdmin = prof.role === 'admin';
    const row = createEl('div', 'admin-row');
    const info = createEl('div', 'admin-row__info');
    info.appendChild(
      createEl(
        'span',
        `status-pill-tag ${isAdmin ? '' : 'status-pill-tag--hidden'}`,
        isAdmin ? 'Администратор' : 'Читатель'
      )
    );
    info.appendChild(createEl('h3', 'admin-row__title', prof.email || prof.display_name || prof.id));

    const actions = createEl('div', 'admin-row__actions');
    if (!state.user || prof.id !== state.user.id) {
      const btn = createEl(
        'button',
        'social-btn',
        isAdmin ? 'Снять права админа' : 'Сделать админом'
      );
      btn.type = 'button';
      btn.onclick = async () => {
        await state.sb.rpc('set_user_role_by_email', {
          target_email: prof.email,
          new_role: isAdmin ? 'reader' : 'admin'
        });
        renderAdminUsers();
      };
      actions.appendChild(btn);
    }

    row.append(info, actions);
    listEl.appendChild(row);
  });
}

document.getElementById('addAdminForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const statusEl = document.getElementById('addAdminStatus');
  const email = document.getElementById('newAdminEmail').value.trim();
  statusEl.textContent = '';

  if (!state.usingSupabase) {
    statusEl.textContent = 'Доступно только в режиме Supabase.';
    return;
  }

  const { error } = await state.sb.rpc('set_user_role_by_email', {
    target_email: email,
    new_role: 'admin'
  });

  if (error) {
    statusEl.textContent = error.message;
    return;
  }

  document.getElementById('newAdminEmail').value = '';
  statusEl.textContent = 'Права администратора выданы ✓';
  renderAdminUsers();
});

document.querySelectorAll('.admin-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.adminTab;
    document.querySelectorAll('.admin-tab').forEach((t) => {
      t.classList.toggle('is-active', t.dataset.adminTab === target);
    });
    document.getElementById('adminTabArticles').hidden = target !== 'articles';
    document.getElementById('adminTabIntegrations').hidden = target !== 'integrations';
    document.getElementById('adminTabAdmins').hidden = target !== 'admins';
    document.getElementById('adminTabDatabase').hidden = target !== 'database';
    if (target === 'admins') renderAdminUsers();
  });
});

document.getElementById('newArticleBtn').addEventListener('click', () => openArticleEditor(null));
document.getElementById('editorCloseBtn').addEventListener('click', () => {
  editorModal.hidden = true;
});

articleEditorForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('editArticleId').value;
  const title = document.getElementById('editTitle').value.trim();
  const rubric = document.getElementById('editRubric').value;
  const author = document.getElementById('editAuthor').value.trim();
  const image = document.getElementById('editImage').value.trim();
  const excerpt = document.getElementById('editExcerpt').value.trim();
  const bodyRaw = document.getElementById('editBody').value;
  const quote = document.getElementById('editQuote').value.trim();
  const tags = parseTagsInput(document.getElementById('editTags').value);
  const body = bodyRaw
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  let target;
  if (id) {
    target = state.articles.find((a) => a.id === id);
    if (target) {
      Object.assign(target, { title, rubric, author, image, excerpt, body, quote: quote || null, tags });
    }
  } else {
    target = {
      id: `custom-${Date.now()}`,
      externalId: `custom/${Date.now()}`,
      status: 'published',
      source: 'Telegram',
      sourceUrl: `https://t.me/${state.integrations.telegram_channel}`,
      rubric,
      title,
      excerpt,
      body,
      quote: quote || null,
      tags,
      author,
      image,
      readTime: `${Math.max(1, Math.ceil(bodyRaw.split(/\s+/).length / 180))} мин`,
      date: new Date().toISOString().slice(0, 10)
    };
    state.articles.unshift(target);
  }

  if (target) await persistArticleChange(target);
  editorModal.hidden = true;
  renderAdminArticles();
  renderFeatured();
  renderGrid();
});

integrationsForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  state.integrations = {
    telegram_channel: document.getElementById('cfgTelegramChannel').value.trim().replace(/^@/, ''),
    telegram_auto_sync: document.getElementById('cfgTelegramAutoSync').checked,
    instagram_url: document.getElementById('cfgInstagramUrl').value.trim(),
    editorial_contact: document.getElementById('cfgEditorialContact').value.trim()
  };

  if (state.usingSupabase) {
    await state.sb
      .from('integration_settings')
      .upsert({ id: 1, ...state.integrations });
  } else {
    localStorage.setItem(LS_KEYS.INTEGRATIONS, JSON.stringify(state.integrations));
  }
  applyIntegrationsToUI();
  integrationsStatus.textContent = 'Настройки сохранены ✓';
  setTimeout(() => {
    integrationsStatus.textContent = '';
  }, 2500);
});

supabaseConfigForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = document.getElementById('cfgSupabaseUrl').value.trim();
  const key = document.getElementById('cfgSupabaseKey').value.trim();
  localStorage.setItem(LS_KEYS.SB_CUSTOM, JSON.stringify({ url, key }));
  initSupabaseClient();
  await restoreSession();
  await loadIntegrations();
  await loadArticles();
  supabaseStatus.textContent = state.usingSupabase
    ? 'Подключено к Supabase ✓'
    : 'Ключи очищены, активен локальный режим';
});

// Навигация и поиск
document.querySelectorAll('.nav-link').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.rubric = btn.dataset.rubric || 'all';
    syncNavButtons();
    showHome(true);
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
  showHome(true);
  renderFeatured();
  renderGrid();
});

menuToggle.addEventListener('click', () => {
  const opening = mobileNav.hidden;
  mobileNav.hidden = !opening;
  menuToggle.setAttribute('aria-expanded', String(opening));
});

document.getElementById('activeTagClearBtn').addEventListener('click', () => {
  state.tag = '';
  renderFeatured();
  renderGrid();
});

document.getElementById('resetFilters').addEventListener('click', () => {
  state.rubric = 'all';
  state.source = 'all';
  state.tag = '';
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
  state.tag = '';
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

async function bootstrap() {
  initSupabaseClient();
  await restoreSession();
  await loadIntegrations();
  await loadArticles();
}

bootstrap();

// --- ВЫДЕЛЕНИЕ ТЕКСТА (DESKTOP + IPAD + MOBILE) ---
const selectionToolbar = document.getElementById('selectionToolbar');
const selBookmarkBtn = document.getElementById('selBookmarkBtn');
const selNoteBtn = document.getElementById('selNoteBtn');
const highlightModal = document.getElementById('highlightModal');
const highlightQuotePreview = document.getElementById('highlightQuotePreview');
const highlightNoteInput = document.getElementById('highlightNoteInput');
const highlightForm = document.getElementById('highlightForm');
const highlightStatus = document.getElementById('highlightStatus');

let selectionTimer = null;

function hideSelectionToolbar() {
  selectionToolbar.hidden = true;
}

function updateSelectionToolbar() {
  if (articlePage.hidden || !state.activeArticleId) {
    hideSelectionToolbar();
    return;
  }

  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
    hideSelectionToolbar();
    return;
  }

  const text = sel.toString().replace(/\s+/g, ' ').trim();
  if (text.length < 4) {
    hideSelectionToolbar();
    return;
  }

  const range = sel.getRangeAt(0);
  const readingEl = articlePageContent.querySelector('.article-reading');
  const node =
    range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
      ? range.commonAncestorContainer
      : range.commonAncestorContainer.parentElement;

  const inArticleBody =
    readingEl &&
    node &&
    readingEl.contains(node) &&
    Boolean(node.closest('.article-reading > p, .article-reading > blockquote')) &&
    !node.closest('.article-source, .article-nav-links');

  if (!inArticleBody) {
    hideSelectionToolbar();
    return;
  }

  const rect = range.getBoundingClientRect();
  if (!rect || (rect.width === 0 && rect.height === 0)) {
    hideSelectionToolbar();
    return;
  }

  state.pendingSelectionQuote = text;
  selectionToolbar.hidden = false;

  const tbWidth = selectionToolbar.offsetWidth || 240;
  const centerX = rect.left + rect.width / 2;
  const minX = tbWidth / 2 + 12;
  const maxX = window.innerWidth - tbWidth / 2 - 12;
  const clampedX = Math.max(minX, Math.min(maxX, centerX));

  const topY = rect.top > 74 ? rect.top - 48 : rect.bottom + 12;

  selectionToolbar.style.left = `${clampedX}px`;
  selectionToolbar.style.top = `${Math.max(12, topY)}px`;
}

function scheduleSelectionCheck() {
  clearTimeout(selectionTimer);
  selectionTimer = setTimeout(updateSelectionToolbar, 140);
}

document.addEventListener('mouseup', scheduleSelectionCheck);
document.addEventListener('touchend', scheduleSelectionCheck, { passive: true });
document.addEventListener('selectionchange', scheduleSelectionCheck);
window.addEventListener('scroll', hideSelectionToolbar, { passive: true });

selBookmarkBtn.addEventListener('mousedown', (e) => e.preventDefault());
selNoteBtn.addEventListener('mousedown', (e) => e.preventDefault());

selBookmarkBtn.addEventListener('click', async () => {
  const quote = state.pendingSelectionQuote;
  if (!quote || !state.activeArticleId) return;
  if (!state.user) {
    hideSelectionToolbar();
    openAuthModal();
    return;
  }
  await saveHighlight(state.activeArticleId, quote, '');
  window.getSelection()?.removeAllRanges();
  hideSelectionToolbar();
});

selNoteBtn.addEventListener('click', () => {
  const quote = state.pendingSelectionQuote;
  if (!quote || !state.activeArticleId) return;
  if (!state.user) {
    hideSelectionToolbar();
    openAuthModal();
    return;
  }
  highlightQuotePreview.textContent = `«${quote}»`;
  highlightNoteInput.value = '';
  highlightStatus.textContent = '';
  hideSelectionToolbar();
  highlightModal.hidden = false;
  highlightNoteInput.focus();
});

document.getElementById('highlightCloseBtn').addEventListener('click', () => {
  highlightModal.hidden = true;
});

highlightForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.activeArticleId || !state.pendingSelectionQuote) return;
  await saveHighlight(
    state.activeArticleId,
    state.pendingSelectionQuote,
    highlightNoteInput.value
  );
  window.getSelection()?.removeAllRanges();
  highlightModal.hidden = true;
});
