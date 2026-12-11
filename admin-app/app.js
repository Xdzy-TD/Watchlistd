/**
 * watchlistd Studio Admin — Standalone Back-Office Web Application
 * Connects to any watchlistd REST API server via Bearer token + CSRF headers.
 */

const STORAGE_KEYS = {
  apiBase: 'watchlistd_admin_api_base',
  token: 'watchlistd_admin_session_token',
  csrf: 'watchlistd_admin_csrf_token',
  theme: 'watchlistd_admin_theme',
};

const appState = {
  apiBase: normalizeBaseUrl(localStorage.getItem(STORAGE_KEYS.apiBase) || window.location.origin),
  sessionToken: sessionStorage.getItem(STORAGE_KEYS.token) || localStorage.getItem(STORAGE_KEYS.token) || '',
  csrfToken: sessionStorage.getItem(STORAGE_KEYS.csrf) || localStorage.getItem(STORAGE_KEYS.csrf) || '',
  theme: localStorage.getItem(STORAGE_KEYS.theme) || 'light',
  adminStatus: null,
  activeSection: 'overview',
  overview: null,
  movies: [],
  moviesTotal: 0,
  moviesPage: 1,
  moviesTotalPages: 1,
  movieSearch: '',
  editingMovie: null,
  reviews: [],
  reviewFilter: 'all',
  users: [],
  ratings: [],
};

function normalizeBaseUrl(raw) {
  const cleaned = String(raw || '').trim().replace(/\/+$/, '');
  return cleaned || window.location.origin;
}

function saveApiBase(url) {
  appState.apiBase = normalizeBaseUrl(url);
  localStorage.setItem(STORAGE_KEYS.apiBase, appState.apiBase);
}

function saveAdminSession(sessionToken, csrfToken) {
  appState.sessionToken = sessionToken || '';
  appState.csrfToken = csrfToken || '';
  if (appState.sessionToken) {
    sessionStorage.setItem(STORAGE_KEYS.token, appState.sessionToken);
    localStorage.setItem(STORAGE_KEYS.token, appState.sessionToken);
  } else {
    sessionStorage.removeItem(STORAGE_KEYS.token);
    localStorage.removeItem(STORAGE_KEYS.token);
  }
  if (appState.csrfToken) {
    sessionStorage.setItem(STORAGE_KEYS.csrf, appState.csrfToken);
    localStorage.setItem(STORAGE_KEYS.csrf, appState.csrfToken);
  } else {
    sessionStorage.removeItem(STORAGE_KEYS.csrf);
    localStorage.removeItem(STORAGE_KEYS.csrf);
  }
}

function applyTheme(theme) {
  appState.theme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', appState.theme);
  localStorage.setItem(STORAGE_KEYS.theme, appState.theme);
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'className') node.className = String(v);
    else if (k === 'text') node.textContent = String(v);
    else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v === true) {
      node.setAttribute(k, '');
    } else {
      node.setAttribute(k, String(v));
    }
  }
  const items = Array.isArray(children) ? children : [children];
  for (const item of items) {
    if (item === null || item === undefined || item === false) continue;
    if (typeof item === 'string' || typeof item === 'number') {
      node.appendChild(document.createTextNode(String(item)));
    } else if (item instanceof Node) {
      node.appendChild(item);
    }
  }
  return node;
}

function clear(node) {
  if (node) node.replaceChildren();
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function toast(msg, type = 'info') {
  const stack = document.getElementById('admin-toasts');
  if (!stack) return;
  const node = el('div', {
    className: type === 'error' ? 'toast toast--error' : 'toast',
    text: msg,
  });
  stack.appendChild(node);
  window.setTimeout(() => node.remove(), 3800);
}

async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (appState.sessionToken) {
    headers.set('Authorization', `Bearer ${appState.sessionToken}`);
  }
  if (appState.csrfToken) {
    headers.set('X-CSRF-Token', appState.csrfToken);
  }

  const targetUrl = `${appState.apiBase}${path}`;
  const res = await fetch(targetUrl, {
    credentials: appState.apiBase === window.location.origin ? 'same-origin' : 'omit',
    ...options,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const err = new Error(data?.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

const adminApi = {
  health: () => apiFetch('/api/health'),
  status: () => apiFetch('/api/admin/status'),
  bootstrap: (username, password) =>
    apiFetch('/api/admin/bootstrap', { method: 'POST', body: { username, password } }),
  login: (username, password) =>
    apiFetch('/api/admin/login', { method: 'POST', body: { username, password } }),
  logout: () => apiFetch('/api/admin/logout', { method: 'POST' }),
  changePassword: (currentPassword, newPassword) =>
    apiFetch('/api/admin/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    }),
  overview: () => apiFetch('/api/admin/overview'),
  listMovies: (q = '', page = 1) => {
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    p.set('page', String(page));
    p.set('sort', 'newest');
    return apiFetch(`/api/movies?${p.toString()}`);
  },
  createMovie: (payload) =>
    apiFetch('/api/admin/movies', { method: 'POST', body: payload }),
  updateMovie: (id, payload) =>
    apiFetch(`/api/admin/movies/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  deleteMovie: (id) =>
    apiFetch(`/api/admin/movies/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  posterLookup: (title, release_year) =>
    apiFetch('/api/admin/poster-lookup', { method: 'POST', body: { title, release_year } }),
  listReviews: (filter = 'all') =>
    apiFetch(`/api/admin/reviews?filter=${encodeURIComponent(filter)}`),
  approveReview: (id) =>
    apiFetch(`/api/admin/reviews/${encodeURIComponent(id)}/approve`, { method: 'POST' }),
  deleteReview: (id) =>
    apiFetch(`/api/admin/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listUsers: () => apiFetch('/api/admin/users'),
  deleteUser: (id) =>
    apiFetch(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listRatings: () => apiFetch('/api/admin/ratings'),
  deleteRating: (userId, movieId) =>
    apiFetch('/api/admin/ratings', { method: 'DELETE', body: { userId, movieId } }),
};

const root = document.getElementById('admin-root');

function renderAuthGateway() {
  clear(root);
  const initialized = Boolean(appState.adminStatus?.initialized);

  const errBox = el('div', { className: 'notice notice--error', style: 'display:none' });
  const connNotice = el('div', { className: 'notice', style: 'display:none' });

  const userInput = el('input', {
    id: 'adm-user',
    type: 'text',
    className: 'input',
    placeholder: 'admin@adtu',
    value: initialized ? '' : 'admin@adtu',
    autocomplete: 'username',
    required: true,
  });

  const passInput = el('input', {
    id: 'adm-pass',
    type: 'password',
    className: 'input',
    placeholder: initialized ? 'Enter administrator password' : 'Create password (min. 8 chars)',
    autocomplete: initialized ? 'current-password' : 'new-password',
    required: true,
  });

  const submitBtn = el('button', {
    type: 'submit',
    className: 'btn btn--primary',
    text: initialized ? 'Sign in to Admin Studio' : 'Initialize Admin Account',
  });

  const form = el('form', {
    className: 'form-stack',
    onSubmit: async (e) => {
      e.preventDefault();
      errBox.style.display = 'none';
      try {
        submitBtn.disabled = true;
        submitBtn.textContent = initialized ? 'Authenticating…' : 'Initializing…';
        const res = initialized
          ? await adminApi.login(userInput.value.trim(), passInput.value)
          : await adminApi.bootstrap(userInput.value.trim(), passInput.value);
        saveAdminSession(res.sessionToken, res.csrfToken);
        toast(initialized ? 'Signed in to watchlistd Studio Admin.' : 'Administrator account created.');
        await boot();
      } catch (err) {
        errBox.textContent = err.message || 'Authentication failed.';
        errBox.style.display = 'block';
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = initialized ? 'Sign in to Admin Studio' : 'Initialize Admin Account';
      }
    },
  }, [
    errBox,
    el('div', { className: 'field' }, [
      el('label', { className: 'field-label', for: 'adm-user', text: 'Administrator Username' }),
      userInput,
    ]),
    el('div', { className: 'field' }, [
      el('label', { className: 'field-label', for: 'adm-pass', text: 'Password' }),
      passInput,
    ]),
    submitBtn,
  ]);

  const apiBaseInput = el('input', {
    id: 'adm-api-base',
    type: 'url',
    className: 'input mono',
    value: appState.apiBase,
    placeholder: 'https://your-watchlistd-server.example',
  });

  const connBox = el('div', { className: 'auth-conn-box' }, [
    el('label', { className: 'field-label', for: 'adm-api-base', text: 'Connected Watchlistd API Server' }),
    el('div', { className: 'auth-conn-row' }, [
      apiBaseInput,
      el('button', {
        type: 'button',
        className: 'btn btn--outline',
        text: 'Connect',
        onClick: async () => {
          connNotice.style.display = 'none';
          saveApiBase(apiBaseInput.value);
          try {
            await adminApi.health();
            connNotice.className = 'notice notice--success';
            connNotice.textContent = `Connected to ${appState.apiBase}`;
            connNotice.style.display = 'block';
            await boot();
          } catch (err) {
            connNotice.className = 'notice notice--error';
            connNotice.textContent = `Cannot reach server: ${err.message}`;
            connNotice.style.display = 'block';
          }
        },
      }),
    ]),
    connNotice,
  ]);

  const card = el('div', { className: 'auth-card' }, [
    el('div', { className: 'auth-brand-row' }, [
      el('span', { className: 'auth-brand', text: 'watchlistd Studio Admin' }),
      el('button', {
        type: 'button',
        className: 'btn btn--outline btn--sm',
        text: appState.theme === 'dark' ? 'Light' : 'Dark',
        onClick: () => {
          applyTheme(appState.theme === 'dark' ? 'light' : 'dark');
          renderAuthGateway();
        },
      }),
    ]),
    el('h1', {
      className: 'auth-title',
      text: initialized ? 'Administrator Sign In' : 'First-Time Admin Setup',
    }),
    el('p', {
      className: 'auth-sub',
      text: initialized
        ? 'Standalone control plane for managing films, official posters, reviews, and member accounts.'
        : 'Establish the primary administrator account for this watchlistd instance.',
    }),
    form,
    connBox,
    el('div', { className: 'auth-footer-link' }, [
      el('span', { text: 'Separate back-office app' }),
      el('a', { href: appState.apiBase, className: 'text-link', text: 'Open watchlistd →' }),
    ]),
  ]);

  root.appendChild(el('div', { className: 'auth-screen' }, [card]));
}

function renderOverviewSection(container) {
  const m = appState.overview?.metrics || {};
  const kpis = [
    ['Catalogue Films', m.moviesCount ?? 0],
    ['Directors', m.directorsCount ?? 0],
    ['Community Reviews', m.reviewsCount ?? 0],
    ['Member Ratings', m.ratingsCount ?? 0],
    ['Registered Accounts', m.usersCount ?? 0],
    ['Avg Rating', m.averageRating ? `${Number(m.averageRating).toFixed(2)} / 5` : '—'],
  ];

  const kpiGrid = el('div', { className: 'kpi-grid' });
  for (const [label, val] of kpis) {
    kpiGrid.appendChild(
      el('div', { className: 'kpi-card' }, [
        el('div', { className: 'kpi-label', text: label }),
        el('div', { className: 'kpi-value mono', text: String(val) }),
      ])
    );
  }

  const genres = appState.overview?.genreBreakdown || [];
  const maxGenreCount = Math.max(1, ...genres.map((g) => Number(g.count) || 0));
  const genreTable = el('table', { className: 'table' }, [
    el('thead', {}, [
      el('tr', {}, [
        el('th', { text: 'Genre' }),
        el('th', { text: 'Share' }),
        el('th', { text: 'Films' }),
      ]),
    ]),
    el('tbody', {}, genres.map((g) => {
      const pct = Math.round(((Number(g.count) || 0) / maxGenreCount) * 100);
      const fill = el('div', { className: 'bar-fill' });
      fill.style.width = `${pct}%`;
      return el('tr', {}, [
        el('td', { text: g.name }),
        el('td', {}, [el('div', { className: 'bar-track' }, [fill])]),
        el('td', { className: 'mono', text: String(g.count) }),
      ]);
    })),
  ]);

  const recentRatings = appState.overview?.recentRatings || [];
  const ratingsTable = el('table', { className: 'table' }, [
    el('thead', {}, [
      el('tr', {}, [
        el('th', { text: 'Film' }),
        el('th', { text: 'Member' }),
        el('th', { text: 'Score' }),
        el('th', { text: 'Date' }),
      ]),
    ]),
    el('tbody', {}, recentRatings.length
      ? recentRatings.slice(0, 10).map((r) =>
          el('tr', {}, [
            el('td', {}, [
              el('div', { text: r.movie_title }),
              el('div', { className: 'table-sub mono', text: String(r.movie_year) }),
            ]),
            el('td', { text: r.user_display_name }),
            el('td', { className: 'score-text mono', text: `★ ${r.rating}/5` }),
            el('td', { className: 'mono', text: formatDate(r.rated_at) }),
          ])
        )
      : [el('tr', {}, [el('td', { colspan: '4', className: 'table-sub', text: 'No member ratings yet.' })])]),
  ]);

  container.append(
    kpiGrid,
    el('div', { className: 'grid-2' }, [
      el('section', { className: 'panel' }, [
        el('div', { className: 'panel-head' }, [
          el('h2', { className: 'panel-title', text: 'Genre Coverage' }),
        ]),
        el('div', { className: 'table-wrap' }, [genreTable]),
      ]),
      el('section', { className: 'panel' }, [
        el('div', { className: 'panel-head' }, [
          el('h2', { className: 'panel-title', text: 'Recent Member Ratings' }),
        ]),
        el('div', { className: 'table-wrap' }, [ratingsTable]),
      ]),
    ])
  );
}

function renderCatalogueSection(container) {
  const editing = appState.editingMovie;
  const allGenres = appState.overview?.genres || [];

  const searchInput = el('input', {
    type: 'search',
    className: 'input',
    placeholder: 'Search title or director…',
    value: appState.movieSearch,
  });

  const searchForm = el('form', {
    style: 'display:flex; gap:0.5rem;',
    onSubmit: async (e) => {
      e.preventDefault();
      appState.movieSearch = searchInput.value;
      appState.moviesPage = 1;
      await refreshMovies();
      renderWorkspace();
    },
  }, [
    searchInput,
    el('button', { type: 'submit', className: 'btn btn--outline', text: 'Filter' }),
  ]);

  const rows = appState.movies.map((m) =>
    el('tr', {}, [
      el('td', {}, [
        el('div', { className: 'table-film-cell' }, [
          el('img', {
            className: 'table-poster-thumb',
            src: `${appState.apiBase}/api/poster/${m.id}?size=card`,
            alt: `${m.title} poster`,
            loading: 'lazy',
            referrerpolicy: 'no-referrer',
          }),
          el('div', {}, [
            el('div', { text: m.title }),
            el('div', { className: 'table-sub', text: m.director }),
          ]),
        ]),
      ]),
      el('td', { className: 'mono', text: String(m.release_year) }),
      el('td', { className: 'score-text mono', text: m.vote_avg ? `★ ${Number(m.vote_avg).toFixed(1)}` : '—' }),
      el('td', { className: 'mono', text: String(Math.round(Number(m.popularity) || 0)) }),
      el('td', {}, [
        el('div', { className: 'row-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn btn--outline btn--sm',
            text: 'Edit',
            onClick: () => {
              appState.editingMovie = m;
              renderWorkspace();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn--danger btn--sm',
            text: 'Delete',
            onClick: async () => {
              try {
                await adminApi.deleteMovie(m.id);
                if (appState.editingMovie?.id === m.id) appState.editingMovie = null;
                toast(`Removed "${m.title}".`);
                await Promise.all([refreshOverview(), refreshMovies()]);
                renderWorkspace();
              } catch (err) {
                toast(err.message || 'Unable to delete film.', 'error');
              }
            },
          }),
        ]),
      ]),
    ])
  );

  const listPanel = el('section', { className: 'panel' }, [
    el('div', { className: 'panel-head' }, [
      el('h2', { className: 'panel-title', text: `Films (${appState.moviesTotal})` }),
      searchForm,
    ]),
    el('div', { className: 'table-wrap' }, [
      el('table', { className: 'table' }, [
        el('thead', {}, [
          el('tr', {}, [
            el('th', { text: 'Film' }),
            el('th', { text: 'Year' }),
            el('th', { text: 'Score' }),
            el('th', { text: 'Trend' }),
            el('th', { text: 'Actions' }),
          ]),
        ]),
        el('tbody', {}, rows.length ? rows : [
          el('tr', {}, [el('td', { colspan: '5', className: 'table-sub', text: 'No matching films.' })]),
        ]),
      ]),
    ]),
    appState.moviesTotalPages > 1
      ? el('div', { className: 'panel-head', style: 'margin-top:0.9rem; margin-bottom:0;' }, [
          el('span', {
            className: 'table-sub mono',
            text: `Page ${appState.moviesPage} / ${appState.moviesTotalPages}`,
          }),
          el('div', { className: 'row-actions' }, [
            el('button', {
              type: 'button',
              className: 'btn btn--outline btn--sm',
              text: '← Prev',
              disabled: appState.moviesPage <= 1,
              onClick: async () => {
                appState.moviesPage = Math.max(1, appState.moviesPage - 1);
                await refreshMovies();
                renderWorkspace();
              },
            }),
            el('button', {
              type: 'button',
              className: 'btn btn--outline btn--sm',
              text: 'Next →',
              disabled: appState.moviesPage >= appState.moviesTotalPages,
              onClick: async () => {
                appState.moviesPage = Math.min(appState.moviesTotalPages, appState.moviesPage + 1);
                await refreshMovies();
                renderWorkspace();
              },
            }),
          ]),
        ])
      : null,
  ]);

  // --- Film Editor Panel with Official Poster Lookup ---
  const titleInput = el('input', { type: 'text', className: 'input', value: editing?.title || '', required: true });
  const directorInput = el('input', { type: 'text', className: 'input', value: editing?.director || '', required: true });
  const yearInput = el('input', { type: 'number', className: 'input mono', min: '1888', max: '2035', value: String(editing?.release_year || 2025), required: true });
  const runtimeInput = el('input', { type: 'number', className: 'input mono', min: '1', max: '999', value: String(editing?.runtime_min || 118), required: true });
  const countryInput = el('input', { type: 'text', className: 'input', value: editing?.country || 'United States', required: true });
  const voteInput = el('input', { type: 'number', step: '0.1', min: '1', max: '10', className: 'input mono', value: String(editing?.vote_avg ?? 8.1) });
  const popInput = el('input', { type: 'number', step: '1', min: '1', max: '200', className: 'input mono', value: String(Math.round(editing?.popularity ?? 92)) });
  const overviewInput = el('textarea', { className: 'textarea', required: true, text: editing?.overview || '' });
  overviewInput.value = editing?.overview || '';

  const initialPosterUrl = editing?.poster_path && /^https?:\/\//i.test(editing.poster_path)
    ? editing.poster_path
    : '';
  const posterUrlInput = el('input', {
    type: 'url',
    className: 'input mono',
    placeholder: 'https://m.media-amazon.com/images/…',
    value: initialPosterUrl,
  });

  const posterPreviewBox = el('div', { className: 'poster-preview-box' });

  function paintPosterPreview() {
    clear(posterPreviewBox);
    const customUrl = posterUrlInput.value.trim();
    const previewSrc = /^https?:\/\//i.test(customUrl)
      ? customUrl
      : editing?.id
        ? `${appState.apiBase}/api/poster/${editing.id}?size=card`
        : '';
    if (previewSrc) {
      const img = el('img', { src: previewSrc, alt: 'Poster preview', referrerpolicy: 'no-referrer' });
      img.addEventListener('error', () => {
        clear(posterPreviewBox);
        posterPreviewBox.textContent = 'No image';
      });
      posterPreviewBox.appendChild(img);
    } else {
      posterPreviewBox.textContent = 'Auto';
    }
  }
  paintPosterPreview();
  posterUrlInput.addEventListener('input', paintPosterPreview);

  const lookupBtn = el('button', {
    type: 'button',
    className: 'btn btn--outline btn--sm',
    text: 'Auto-Fetch Official Poster',
    onClick: async () => {
      const t = titleInput.value.trim();
      if (!t) {
        toast('Enter a film title first.', 'error');
        return;
      }
      try {
        lookupBtn.disabled = true;
        lookupBtn.textContent = 'Searching…';
        const res = await adminApi.posterLookup(t, Number(yearInput.value) || 2024);
        posterUrlInput.value = res.posterUrl || '';
        paintPosterPreview();
        toast('Official theatrical poster found.');
      } catch (err) {
        toast(err.message || 'Poster lookup failed.', 'error');
      } finally {
        lookupBtn.disabled = false;
        lookupBtn.textContent = 'Auto-Fetch Official Poster';
      }
    },
  });

  const selectedGenres = new Set((editing?.genreIds || (editing?.genres || []).map((g) => g.id)).map(Number));
  const genreChecks = el('div', { className: 'genre-grid' });
  for (const g of allGenres) {
    const cb = el('input', { type: 'checkbox', value: String(g.id) });
    cb.checked = selectedGenres.has(Number(g.id));
    cb.addEventListener('change', () => {
      if (cb.checked) selectedGenres.add(Number(g.id));
      else selectedGenres.delete(Number(g.id));
    });
    genreChecks.appendChild(
      el('label', { className: 'genre-item' }, [cb, el('span', { text: g.name })])
    );
  }

  const editorAlert = el('div', { className: 'notice notice--error', style: 'display:none' });
  const saveBtn = el('button', {
    type: 'submit',
    className: 'btn btn--primary',
    text: editing ? 'Save Changes' : 'Add Film to Watchlistd',
  });

  const editorForm = el('form', {
    className: 'form-stack',
    onSubmit: async (e) => {
      e.preventDefault();
      editorAlert.style.display = 'none';
      const payload = {
        title: titleInput.value.trim(),
        director: directorInput.value.trim(),
        release_year: Number(yearInput.value),
        runtime_min: Number(runtimeInput.value),
        country: countryInput.value.trim(),
        vote_avg: Number(voteInput.value),
        popularity: Number(popInput.value),
        poster_path: posterUrlInput.value.trim() || null,
        overview: overviewInput.value.trim(),
        genreIds: Array.from(selectedGenres),
      };

      if (payload.genreIds.length === 0) {
        editorAlert.textContent = 'Select at least one genre.';
        editorAlert.style.display = 'block';
        return;
      }

      try {
        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving…';
        if (editing) {
          await adminApi.updateMovie(editing.id, payload);
          toast(`Updated "${payload.title}".`);
        } else {
          await adminApi.createMovie(payload);
          toast(`Added "${payload.title}" to watchlistd.`);
        }
        appState.editingMovie = null;
        await Promise.all([refreshOverview(), refreshMovies()]);
        renderWorkspace();
      } catch (err) {
        editorAlert.textContent = err.message || 'Unable to save film.';
        editorAlert.style.display = 'block';
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = editing ? 'Save Changes' : 'Add Film to Watchlistd';
      }
    },
  }, [
    editorAlert,
    el('div', { className: 'poster-editor-row' }, [
      posterPreviewBox,
      el('div', { className: 'form-stack', style: 'gap:0.55rem;' }, [
        el('label', { className: 'field-label', text: 'Official Poster URL (optional — auto-resolved if blank)' }),
        posterUrlInput,
        el('div', {}, [lookupBtn]),
      ]),
    ]),
    el('div', { className: 'form-row-2' }, [
      el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Title' }), titleInput]),
      el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Director' }), directorInput]),
    ]),
    el('div', { className: 'form-row-3' }, [
      el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Release Year' }), yearInput]),
      el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Runtime (min)' }), runtimeInput]),
      el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Country' }), countryInput]),
    ]),
    el('div', { className: 'form-row-2' }, [
      el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Archive Score (1–10)' }), voteInput]),
      el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Trending Score (1–200)' }), popInput]),
    ]),
    el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Synopsis' }), overviewInput]),
    el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Genres' }), genreChecks]),
    el('div', { className: 'row-actions' }, [
      saveBtn,
      editing
        ? el('button', {
            type: 'button',
            className: 'btn btn--outline',
            text: 'Cancel Edit',
            onClick: () => {
              appState.editingMovie = null;
              renderWorkspace();
            },
          })
        : null,
    ]),
  ]);

  const editorPanel = el('section', { className: 'panel' }, [
    el('div', { className: 'panel-head' }, [
      el('h2', {
        className: 'panel-title',
        text: editing ? `Edit Film #${editing.id}` : 'Add New Film',
      }),
    ]),
    editorForm,
  ]);

  container.appendChild(el('div', { className: 'grid-catalogue' }, [listPanel, editorPanel]));
}

const ADMIN_STYLE_LABELS = {
  analytical: 'Analytical',
  craft_focused: 'Craft-Focused',
  personal_reflection: 'Personal',
  brief_reaction: 'Brief',
};

function renderReviewsSection(container) {
  const filterOptions = [
    { id: 'all', label: 'All Reviews' },
    { id: 'flagged', label: 'Flagged' },
    { id: 'spoiler', label: 'Spoiler-Masked' },
  ];

  const filterBar = el('div', { className: 'filter-tabs', role: 'tablist', 'aria-label': 'Filter reviews' },
    filterOptions.map((opt) =>
      el('button', {
        type: 'button',
        role: 'tab',
        'aria-selected': String(appState.reviewFilter === opt.id),
        className: `filter-tab${appState.reviewFilter === opt.id ? ' is-active' : ''}`,
        text: opt.label,
        onClick: async () => {
          if (appState.reviewFilter === opt.id) return;
          appState.reviewFilter = opt.id;
          await refreshReviews();
          renderWorkspace();
        },
      })
    )
  );

  const rows = appState.reviews.map((r) => {
    const isFlagged = r.ai_moderation_status === 'flagged' || Boolean(r.ai_flagged);
    const spoilerPct =
      typeof r.ai_spoiler_prob === 'number'
        ? `${Math.round(r.ai_spoiler_prob * 100)}%`
        : r.contains_spoilers
          ? 'Manual'
          : '—';
    const styleName = r.ai_critique_style
      ? ADMIN_STYLE_LABELS[r.ai_critique_style] || r.ai_critique_style
      : '—';
    const depthLabel =
      typeof r.ai_depth_score === 'number'
        ? `${Number(r.ai_depth_score).toFixed(1)} / 3`
        : '—';

    return el('tr', {}, [
      el('td', {}, [
        el('div', { text: r.movie_title || `Film #${r.movie_id}` }),
        el('div', { className: 'table-sub mono', text: r.movie_year ? String(r.movie_year) : '' }),
      ]),
      el('td', {}, [
        el('div', { text: r.author_name }),
        el('div', { className: 'score-text mono', text: `${'★'.repeat(r.rating)} (${r.rating}/5)` }),
      ]),
      el('td', { style: 'max-width:340px;' }, [
        el('div', { style: 'font-weight:600;', text: r.headline }),
        el('div', {
          className: 'table-sub',
          text: r.body.length > 130 ? `${r.body.slice(0, 127)}…` : r.body,
        }),
        r.contains_spoilers ? el('span', { className: 'spoiler-flag', text: 'Spoiler masked' }) : null,
      ]),
      el('td', {}, [
        el('span', {
          className: isFlagged ? 'status-flagged' : 'status-approved',
          text: isFlagged ? 'Needs Review' : 'Approved',
        }),
      ]),
      el('td', { className: 'mono', text: spoilerPct }),
      el('td', {}, [
        el('div', { text: styleName }),
        el('div', { className: 'table-sub mono', text: `Depth ${depthLabel}` }),
      ]),
      el('td', { className: 'mono', text: formatDate(r.created_at) }),
      el('td', {}, [
        el('div', { className: 'row-actions' }, [
          isFlagged
            ? el('button', {
                type: 'button',
                className: 'btn btn--outline btn--sm',
                text: 'Approve',
                onClick: async () => {
                  try {
                    await adminApi.approveReview(r.id);
                    toast('Review approved.');
                    await refreshReviews();
                    renderWorkspace();
                  } catch (err) {
                    toast(err.message || 'Unable to approve review.', 'error');
                  }
                },
              })
            : null,
          el('button', {
            type: 'button',
            className: 'btn btn--danger btn--sm',
            text: 'Delete',
            onClick: async () => {
              try {
                await adminApi.deleteReview(r.id);
                toast('Review removed.');
                await Promise.all([refreshOverview(), refreshReviews()]);
                renderWorkspace();
              } catch (err) {
                toast(err.message || 'Unable to delete review.', 'error');
              }
            },
          }),
        ]),
      ]),
    ]);
  });

  container.appendChild(
    el('section', { className: 'panel' }, [
      el('div', { className: 'panel-head' }, [
        el('h2', { className: 'panel-title', text: `Review Moderation (${appState.reviews.length})` }),
        el('div', { className: 'row-actions' }, [
          filterBar,
          el('button', {
            type: 'button',
            className: 'btn btn--outline btn--sm',
            text: 'Refresh',
            onClick: async () => {
              await refreshReviews();
              renderWorkspace();
            },
          }),
        ]),
      ]),
      el('div', { className: 'table-wrap' }, [
        el('table', { className: 'table' }, [
          el('thead', {}, [
            el('tr', {}, [
              el('th', { text: 'Film' }),
              el('th', { text: 'Reviewer' }),
              el('th', { text: 'Critique' }),
              el('th', { text: 'Status' }),
              el('th', { text: 'Spoiler %' }),
              el('th', { text: 'Style & Depth' }),
              el('th', { text: 'Date' }),
              el('th', { text: 'Action' }),
            ]),
          ]),
          el('tbody', {}, rows.length ? rows : [
            el('tr', {}, [el('td', { colspan: '8', className: 'table-sub', text: 'No reviews match this moderation filter.' })]),
          ]),
        ]),
      ]),
    ])
  );
}

function renderMembersSection(container) {
  const userRows = appState.users.map((u) =>
    el('tr', {}, [
      el('td', {}, [
        el('div', { text: u.display_name }),
        el('div', { className: 'table-sub mono', text: u.email }),
      ]),
      el('td', { className: 'mono', text: u.role }),
      el('td', { className: 'mono', text: String(u.ratings_count) }),
      el('td', { className: 'mono', text: formatDate(u.created_at) }),
      el('td', {}, [
        u.role === 'admin'
          ? el('span', { className: 'table-sub', text: 'Protected' })
          : el('button', {
              type: 'button',
              className: 'btn btn--danger btn--sm',
              text: 'Remove',
              onClick: async () => {
                try {
                  await adminApi.deleteUser(u.id);
                  toast(`Removed account ${u.email}.`);
                  await Promise.all([refreshOverview(), refreshUsers(), refreshRatings()]);
                  renderWorkspace();
                } catch (err) {
                  toast(err.message || 'Unable to remove account.', 'error');
                }
              },
            }),
      ]),
    ])
  );

  const ratingRows = appState.ratings.map((r) =>
    el('tr', {}, [
      el('td', {}, [
        el('div', { text: r.movie_title }),
        el('div', { className: 'table-sub mono', text: String(r.movie_year) }),
      ]),
      el('td', {}, [
        el('div', { text: r.user_display_name }),
        el('div', { className: 'table-sub mono', text: r.user_email }),
      ]),
      el('td', { className: 'score-text mono', text: `★ ${r.rating}/5` }),
      el('td', { className: 'mono', text: formatDate(r.rated_at) }),
      el('td', {}, [
        el('button', {
          type: 'button',
          className: 'btn btn--danger btn--sm',
          text: 'Delete',
          onClick: async () => {
            try {
              await adminApi.deleteRating(r.user_id, r.movie_id);
              toast('Rating removed.');
              await Promise.all([refreshOverview(), refreshRatings()]);
              renderWorkspace();
            } catch (err) {
              toast(err.message || 'Unable to remove rating.', 'error');
            }
          },
        }),
      ]),
    ])
  );

  container.append(
    el('section', { className: 'panel' }, [
      el('div', { className: 'panel-head' }, [
        el('h2', { className: 'panel-title', text: `Registered Accounts (${appState.users.length})` }),
      ]),
      el('div', { className: 'table-wrap' }, [
        el('table', { className: 'table' }, [
          el('thead', {}, [
            el('tr', {}, [
              el('th', { text: 'Account' }),
              el('th', { text: 'Role' }),
              el('th', { text: 'Ratings' }),
              el('th', { text: 'Joined' }),
              el('th', { text: 'Action' }),
            ]),
          ]),
          el('tbody', {}, userRows.length ? userRows : [
            el('tr', {}, [el('td', { colspan: '5', className: 'table-sub', text: 'No accounts registered.' })]),
          ]),
        ]),
      ]),
    ]),
    el('section', { className: 'panel' }, [
      el('div', { className: 'panel-head' }, [
        el('h2', { className: 'panel-title', text: `Member Ratings Ledger (${appState.ratings.length})` }),
      ]),
      el('div', { className: 'table-wrap' }, [
        el('table', { className: 'table' }, [
          el('thead', {}, [
            el('tr', {}, [
              el('th', { text: 'Film' }),
              el('th', { text: 'Member' }),
              el('th', { text: 'Rating' }),
              el('th', { text: 'Date' }),
              el('th', { text: 'Action' }),
            ]),
          ]),
          el('tbody', {}, ratingRows.length ? ratingRows : [
            el('tr', {}, [el('td', { colspan: '5', className: 'table-sub', text: 'No member ratings logged.' })]),
          ]),
        ]),
      ]),
    ])
  );
}

function renderSecuritySection(container) {
  const pwAlert = el('div', { className: 'notice', style: 'display:none' });
  const curInput = el('input', { type: 'password', className: 'input', required: true, autocomplete: 'current-password' });
  const newInput = el('input', { type: 'password', className: 'input', required: true, minlength: '8', autocomplete: 'new-password' });

  const pwForm = el('form', {
    className: 'form-stack',
    onSubmit: async (e) => {
      e.preventDefault();
      pwAlert.style.display = 'none';
      try {
        const res = await adminApi.changePassword(curInput.value, newInput.value);
        if (res.sessionToken) saveAdminSession(res.sessionToken, res.csrfToken);
        curInput.value = '';
        newInput.value = '';
        pwAlert.className = 'notice notice--success';
        pwAlert.textContent = res.message || 'Administrator password updated.';
        pwAlert.style.display = 'block';
        toast('Password updated.');
      } catch (err) {
        pwAlert.className = 'notice notice--error';
        pwAlert.textContent = err.message || 'Unable to update password.';
        pwAlert.style.display = 'block';
      }
    },
  }, [
    pwAlert,
    el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'Current Password' }), curInput]),
    el('div', { className: 'field' }, [el('label', { className: 'field-label', text: 'New Password (min. 8 characters)' }), newInput]),
    el('div', {}, [el('button', { type: 'submit', className: 'btn btn--primary', text: 'Rotate Password' })]),
  ]);

  const apiInput = el('input', { type: 'url', className: 'input mono', value: appState.apiBase });
  const connNotice = el('div', { className: 'notice', style: 'display:none' });

  const connForm = el('form', {
    className: 'form-stack',
    onSubmit: async (e) => {
      e.preventDefault();
      connNotice.style.display = 'none';
      saveApiBase(apiInput.value);
      try {
        await adminApi.health();
        connNotice.className = 'notice notice--success';
        connNotice.textContent = `Connected and verified against ${appState.apiBase}/api/health`;
        connNotice.style.display = 'block';
        await boot();
      } catch (err) {
        connNotice.className = 'notice notice--error';
        connNotice.textContent = `Connection failed: ${err.message}`;
        connNotice.style.display = 'block';
      }
    },
  }, [
    connNotice,
    el('div', { className: 'field' }, [
      el('label', { className: 'field-label', text: 'Watchlistd API Server Origin' }),
      apiInput,
    ]),
    el('div', { className: 'row-actions' }, [
      el('button', { type: 'submit', className: 'btn btn--primary', text: 'Save & Test Connection' }),
      el('button', {
        type: 'button',
        className: 'btn btn--outline',
        text: 'Reset to Local Origin',
        onClick: () => {
          apiInput.value = window.location.origin;
          saveApiBase(window.location.origin);
          toast('Reset API URL to current origin.');
        },
      }),
    ]),
  ]);

  container.appendChild(
    el('div', { className: 'grid-2' }, [
      el('section', { className: 'panel' }, [
        el('div', { className: 'panel-head' }, [
          el('h2', { className: 'panel-title', text: 'API Connection Settings' }),
        ]),
        connForm,
      ]),
      el('section', { className: 'panel' }, [
        el('div', { className: 'panel-head' }, [
          el('h2', { className: 'panel-title', text: 'Administrator Password' }),
        ]),
        pwForm,
      ]),
    ])
  );
}

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', countKey: null },
  { id: 'catalogue', label: 'Catalogue & Posters', countKey: 'moviesCount' },
  { id: 'reviews', label: 'Reviews', countKey: 'reviewsCount' },
  { id: 'members', label: 'Members & Ratings', countKey: 'usersCount' },
  { id: 'security', label: 'Security & API', countKey: null },
];

function renderWorkspace() {
  clear(root);
  const metrics = appState.overview?.metrics || {};
  const activeMeta = NAV_ITEMS.find((i) => i.id === appState.activeSection) || NAV_ITEMS[0];

  const nav = el('nav', { className: 'sidebar-nav', 'aria-label': 'Admin workspaces' });
  for (const item of NAV_ITEMS) {
    const countVal = item.countKey ? metrics[item.countKey] : null;
    nav.appendChild(
      el('button', {
        type: 'button',
        className: `sidebar-btn${appState.activeSection === item.id ? ' is-active' : ''}`,
        onClick: async () => {
          appState.activeSection = item.id;
          if (item.id === 'catalogue' && appState.movies.length === 0) await refreshMovies();
          if (item.id === 'reviews') await refreshReviews();
          if (item.id === 'members') await Promise.all([refreshUsers(), refreshRatings()]);
          renderWorkspace();
        },
      }, [
        el('span', { text: item.label }),
        countVal !== null && countVal !== undefined
          ? el('span', { className: 'sidebar-count mono', text: String(countVal) })
          : null,
      ])
    );
  }

  const sidebar = el('aside', { className: 'sidebar' }, [
    el('div', { className: 'sidebar-brand' }, [
      el('div', { className: 'sidebar-brand-title', text: 'watchlistd Admin' }),
      el('div', { className: 'sidebar-brand-sub mono', text: appState.apiBase.replace(/^https?:\/\//, '') }),
    ]),
    nav,
    el('div', { className: 'sidebar-foot' }, [
      el('div', { className: 'sidebar-user mono', text: appState.adminStatus?.username || 'admin' }),
      el('a', {
        href: appState.apiBase,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'btn btn--outline btn--sm',
        text: 'Open Watchlistd ↗',
      }),
      el('button', {
        type: 'button',
        className: 'btn btn--danger btn--sm',
        text: 'Sign Out',
        onClick: async () => {
          try {
            await adminApi.logout();
          } catch {
            // clear local session regardless
          }
          saveAdminSession('', '');
          appState.overview = null;
          toast('Signed out.');
          await boot();
        },
      }),
    ]),
  ]);

  const content = el('main', { className: 'content' });
  if (appState.activeSection === 'overview') renderOverviewSection(content);
  else if (appState.activeSection === 'catalogue') renderCatalogueSection(content);
  else if (appState.activeSection === 'reviews') renderReviewsSection(content);
  else if (appState.activeSection === 'members') renderMembersSection(content);
  else if (appState.activeSection === 'security') renderSecuritySection(content);

  const topbar = el('header', { className: 'topbar' }, [
    el('h1', { className: 'topbar-title', text: activeMeta.label }),
    el('div', { className: 'topbar-actions' }, [
      el('button', {
        type: 'button',
        className: 'btn btn--outline btn--sm',
        text: 'Refresh',
        onClick: async () => {
          await refreshAllActive();
          renderWorkspace();
          toast('Synced with watchlistd API.');
        },
      }),
      el('button', {
        type: 'button',
        className: 'btn btn--outline btn--sm',
        text: appState.theme === 'dark' ? 'Light Mode' : 'Dark Mode',
        onClick: () => {
          applyTheme(appState.theme === 'dark' ? 'light' : 'dark');
          renderWorkspace();
        },
      }),
    ]),
  ]);

  root.appendChild(
    el('div', { className: 'workspace-layout' }, [
      sidebar,
      el('div', { className: 'main-col' }, [topbar, content]),
    ])
  );
}

async function refreshOverview() {
  appState.overview = await adminApi.overview();
}

async function refreshMovies() {
  const data = await adminApi.listMovies(appState.movieSearch, appState.moviesPage);
  appState.movies = data.movies || [];
  appState.moviesTotal = data.total || 0;
  appState.moviesTotalPages = data.totalPages || 1;
}

async function refreshReviews() {
  const data = await adminApi.listReviews(appState.reviewFilter);
  appState.reviews = data.reviews || [];
}

async function refreshUsers() {
  const data = await adminApi.listUsers();
  appState.users = data.users || [];
}

async function refreshRatings() {
  const data = await adminApi.listRatings();
  appState.ratings = data.ratings || [];
}

async function refreshAllActive() {
  await refreshOverview();
  if (appState.activeSection === 'catalogue') await refreshMovies();
  if (appState.activeSection === 'reviews') await refreshReviews();
  if (appState.activeSection === 'members') await Promise.all([refreshUsers(), refreshRatings()]);
}

async function boot() {
  applyTheme(appState.theme);
  clear(root);
  root.appendChild(
    el('div', { className: 'auth-screen' }, [
      el('div', { className: 'auth-card', text: 'Connecting to watchlistd API…' }),
    ])
  );

  try {
    appState.adminStatus = await adminApi.status();
  } catch (err) {
    appState.adminStatus = { initialized: true, isAdmin: false };
    toast(`API unreachable (${err.message}). Check server URL below.`, 'error');
    renderAuthGateway();
    return;
  }

  if (!appState.adminStatus.isAdmin) {
    renderAuthGateway();
    return;
  }

  try {
    await Promise.all([refreshOverview(), refreshMovies()]);
    renderWorkspace();
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      saveAdminSession('', '');
      appState.adminStatus.isAdmin = false;
      renderAuthGateway();
      return;
    }
    toast(err.message || 'Unable to load admin workspace.', 'error');
    renderAuthGateway();
  }
}

boot();
