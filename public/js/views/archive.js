/**
 * Full Archive Catalogue View — Dedicated Panel
 * Searchable, filterable cinema archive with A–Z Director combobox,
 * Genre, Era, Sort, and paginated poster grid.
 */
import { api } from '../api.js';
import { clear, el, showToast } from '../dom.js';
import { DECADE_OPTIONS, filterDirectors, groupDirectorsAlphabetically } from '../filters.js';
import { createFilmPosterElement } from '../posters.js';
import { getEffectiveRating, state } from '../state.js';

export function mountArchiveView(root, navigate) {
  clear(root);

  let currentData = null;
  let searchTimer = null;
  let directorQuery = state.filters.director || '';
  let comboboxOpen = false;

  function hasActiveFilters() {
    return Boolean(
      state.filters.q.trim() ||
      state.filters.director ||
      state.filters.genre ||
      state.filters.decade
    );
  }

  // --- Editorial Archive Page Header ---
  const header = el('div', { className: 'container' }, [
    el('header', { className: 'page-header' }, [
      el('h1', { text: 'Full Archive Catalogue' }),
      el('p', { className: 'page-epigraph' }, [
        el('span', { text: '“Cinema is a matter of what’s in the frame and what’s out.”' }),
        el('span', { className: 'page-epigraph-credit', text: '— Martin Scorsese' }),
      ]),
    ]),
  ]);

  // --- Filter Bar & 121-Director Searchable Combobox ---
  const searchInput = el('input', {
    id: 'catalogue-search',
    type: 'search',
    className: 'field-input',
    placeholder: 'Search films or directors…',
    value: state.filters.q,
    'aria-label': 'Search films',
  });

  const directorInput = el('input', {
    id: 'director-combobox-input',
    type: 'text',
    className: 'field-input combobox-input',
    placeholder: 'Director (A–Z)…',
    value: directorQuery,
    autocomplete: 'off',
    role: 'combobox',
    'aria-expanded': 'false',
    'aria-controls': 'director-combobox-menu',
    'aria-autocomplete': 'list',
    'aria-label': 'Filter by director',
  });

  const directorClearBtn = el('button', {
    type: 'button',
    className: 'combobox-clear',
    'aria-label': 'Clear director filter',
    text: '×',
    onClick: () => {
      directorQuery = '';
      directorInput.value = '';
      state.filters.director = '';
      state.filters.page = 1;
      directorClearBtn.style.display = 'none';
      closeCombobox();
      loadCatalogue();
    },
  });
  directorClearBtn.style.display = directorQuery || state.filters.director ? 'inline-flex' : 'none';

  const directorMenu = el('div', {
    id: 'director-combobox-menu',
    className: 'combobox-menu',
    role: 'listbox',
    'aria-label': 'Directors A to Z',
  });

  const genreSelect = el('select', {
    id: 'catalogue-genre',
    className: 'field-select',
    'aria-label': 'Filter by genre',
  });

  const decadeSelect = el('select', {
    id: 'catalogue-decade',
    className: 'field-select',
    'aria-label': 'Filter by era',
  });
  for (const opt of DECADE_OPTIONS) {
    const o = el('option', { value: opt.value, text: opt.label });
    if (String(state.filters.decade) === opt.value) o.selected = true;
    decadeSelect.appendChild(o);
  }

  const sortSelect = el('select', {
    id: 'catalogue-sort',
    className: 'field-select',
    'aria-label': 'Sort films',
  });
  const sortOptions = [
    ['popularity', 'Trending & Curated'],
    ['rating', 'Highest Rated'],
    ['newest', 'Newest First'],
    ['oldest', 'Oldest First'],
    ['title', 'Title (A–Z)'],
  ];
  for (const [val, label] of sortOptions) {
    const o = el('option', { value: val, text: label });
    if (state.filters.sort === val) o.selected = true;
    sortSelect.appendChild(o);
  }

  const filterMetaRow = el('div', { className: 'filter-meta-row' });

  const comboboxWrap = el('div', { className: 'combobox' }, [
    el('label', { className: 'sr-only', for: 'director-combobox-input', text: 'Director' }),
    el('div', { className: 'combobox-control' }, [
      directorInput,
      directorClearBtn,
    ]),
    directorMenu,
  ]);

  const filterSection = el('section', { className: 'filter-bar', 'aria-label': 'Archive filters' }, [
    el('div', { className: 'container' }, [
      el('div', { className: 'filter-clay-tray' }, [
        el('div', { className: 'filter-grid' }, [
          el('div', { className: 'field-group' }, [
            el('label', { className: 'sr-only', for: 'catalogue-search', text: 'Search' }),
            searchInput,
          ]),
          comboboxWrap,
          el('div', { className: 'field-group' }, [
            el('label', { className: 'sr-only', for: 'catalogue-genre', text: 'Genre' }),
            genreSelect,
          ]),
          el('div', { className: 'field-group' }, [
            el('label', { className: 'sr-only', for: 'catalogue-decade', text: 'Era' }),
            decadeSelect,
          ]),
          el('div', { className: 'field-group' }, [
            el('label', { className: 'sr-only', for: 'catalogue-sort', text: 'Sort' }),
            sortSelect,
          ]),
        ]),
        filterMetaRow,
      ]),
    ]),
  ]);

  const resultsSection = el('section', { className: 'container catalogue-section', 'aria-label': 'Archive films' });

  root.append(header, filterSection, resultsSection);

  function populateGenres(genres) {
    clear(genreSelect);
    genreSelect.appendChild(el('option', { value: '', text: 'All Genres' }));
    for (const g of genres) {
      const o = el('option', { value: String(g.id), text: g.name });
      if (String(state.filters.genre) === String(g.id)) o.selected = true;
      genreSelect.appendChild(o);
    }
  }

  if (Array.isArray(state.genres) && state.genres.length > 0) {
    populateGenres(state.genres);
  } else {
    genreSelect.appendChild(el('option', { value: '', text: 'All Genres' }));
  }

  // --- Director Combobox Behavior ---
  function renderDirectorMenu() {
    clear(directorMenu);
    const matches = filterDirectors(state.directors, directorQuery);
    directorClearBtn.style.display = directorQuery || state.filters.director ? 'inline-flex' : 'none';

    const allBtn = el('button', {
      type: 'button',
      role: 'option',
      className: `combobox-option${!state.filters.director ? ' is-selected' : ''}`,
      onClick: () => {
        state.filters.director = '';
        directorQuery = '';
        directorInput.value = '';
        state.filters.page = 1;
        closeCombobox();
        loadCatalogue();
      },
    }, [
      el('span', { text: 'All Directors' }),
      el('span', { className: 'combobox-option-count', text: `${state.totalCatalogCount}` }),
    ]);
    directorMenu.appendChild(allBtn);

    if (matches.length === 0) {
      directorMenu.appendChild(
        el('div', {
          className: 'combobox-option',
          text: `No directors matching "${directorQuery}"`,
        })
      );
      return;
    }

    const grouped = groupDirectorsAlphabetically(matches);
    for (const [letter, items] of grouped) {
      directorMenu.appendChild(el('div', { className: 'combobox-group-header', text: letter }));
      for (const dir of items) {
        const isSel = state.filters.director === dir.name;
        directorMenu.appendChild(
          el('button', {
            type: 'button',
            role: 'option',
            'aria-selected': String(isSel),
            className: `combobox-option${isSel ? ' is-selected' : ''}`,
            onClick: () => {
              state.filters.director = dir.name;
              directorQuery = dir.name;
              directorInput.value = dir.name;
              state.filters.page = 1;
              closeCombobox();
              loadCatalogue();
            },
          }, [
            el('span', { text: dir.name }),
            el('span', { className: 'combobox-option-count', text: `${dir.count}` }),
          ])
        );
      }
    }
  }

  function openCombobox() {
    comboboxOpen = true;
    directorMenu.classList.add('is-open');
    directorInput.setAttribute('aria-expanded', 'true');
    renderDirectorMenu();
  }

  function closeCombobox() {
    comboboxOpen = false;
    directorMenu.classList.remove('is-open');
    directorInput.setAttribute('aria-expanded', 'false');
  }

  directorInput.addEventListener('focus', openCombobox);
  directorInput.addEventListener('click', openCombobox);
  directorInput.addEventListener('input', () => {
    directorQuery = directorInput.value;
    if (!comboboxOpen) openCombobox();
    else renderDirectorMenu();
    if (!directorQuery.trim() && state.filters.director) {
      state.filters.director = '';
      state.filters.page = 1;
      loadCatalogue();
    }
  });
  directorInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeCombobox();
    } else if (e.key === 'Enter' && comboboxOpen) {
      e.preventDefault();
      const matches = filterDirectors(state.directors, directorQuery);
      if (matches.length > 0) {
        state.filters.director = matches[0].name;
        directorQuery = matches[0].name;
        directorInput.value = matches[0].name;
        state.filters.page = 1;
        closeCombobox();
        loadCatalogue();
      }
    }
  });

  const handleOutsideClick = (e) => {
    if (!comboboxWrap.contains(e.target)) closeCombobox();
  };
  document.addEventListener('click', handleOutsideClick);

  // --- Other Filter Listeners ---
  searchInput.addEventListener('input', () => {
    state.filters.q = searchInput.value;
    state.filters.page = 1;
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(loadCatalogue, 220);
  });

  genreSelect.addEventListener('change', () => {
    state.filters.genre = genreSelect.value;
    state.filters.page = 1;
    loadCatalogue();
  });

  decadeSelect.addEventListener('change', () => {
    state.filters.decade = decadeSelect.value;
    state.filters.page = 1;
    loadCatalogue();
  });

  sortSelect.addEventListener('change', () => {
    state.filters.sort = sortSelect.value;
    state.filters.page = 1;
    loadCatalogue();
  });

  function renderFilterMeta(total, page, totalPages) {
    clear(filterMetaRow);
    const active = hasActiveFilters();
    const summaryText = totalPages > 1
      ? `${total} ${total === 1 ? 'film' : 'films'} · Page ${page} of ${totalPages}`
      : `${total} ${total === 1 ? 'film' : 'films'}`;
    const left = el('div', { text: summaryText });
    const right = el('div', { className: 'active-filters-text' });
    if (state.filters.director) {
      right.appendChild(el('span', { text: state.filters.director }));
    }
    if (active) {
      right.appendChild(
        el('button', {
          type: 'button',
          className: 'text-link-btn',
          text: 'Clear filters',
          onClick: () => {
            state.filters = { q: '', director: '', genre: '', decade: '', sort: state.filters.sort, page: 1 };
            searchInput.value = '';
            directorQuery = '';
            directorInput.value = '';
            directorClearBtn.style.display = 'none';
            genreSelect.value = '';
            decadeSelect.value = '';
            loadCatalogue();
          },
        })
      );
    }
    filterMetaRow.append(left, right);
  }

  function renderSkeletons() {
    clear(resultsSection);
    const grid = el('div', { className: 'film-grid', 'aria-busy': 'true' });
    for (let i = 0; i < 12; i += 1) {
      grid.appendChild(el('div', { className: 'skeleton-poster' }));
    }
    resultsSection.appendChild(grid);
  }

  function renderResults(data) {
    clear(resultsSection);
    if (!data.movies || data.movies.length === 0) {
      resultsSection.appendChild(
        el('div', { className: 'empty-box' }, [
          el('p', { className: 'empty-quote', text: '“You know what kind of plan never fails? No plan. No plan at all.”' }),
          el('p', { text: 'No films match your current filters.' }),
          el('button', {
            type: 'button',
            className: 'btn btn--outline btn--sm',
            text: 'Show all films',
            onClick: () => {
              state.filters = { q: '', director: '', genre: '', decade: '', sort: 'popularity', page: 1 };
              searchInput.value = '';
              directorQuery = '';
              directorInput.value = '';
              directorClearBtn.style.display = 'none';
              genreSelect.value = '';
              decadeSelect.value = '';
              sortSelect.value = 'popularity';
              loadCatalogue();
            },
          }),
        ])
      );
      return;
    }

    const grid = el('div', { className: 'film-grid' });
    for (const movie of data.movies) {
      const userRating = getEffectiveRating(movie.id, movie.user_rating);
      const score = movie.vote_avg ? Number(movie.vote_avg).toFixed(1) : '';

      const cardTrigger = el('button', {
        type: 'button',
        className: 'film-card-trigger',
        'aria-label': `${movie.title} (${movie.release_year}) directed by ${movie.director}`,
        onClick: () => navigate(`#/film/${movie.id}`),
      }, [
        createFilmPosterElement(movie, 'card'),
        el('h2', { className: 'film-card-title', text: movie.title }),
        el('p', { className: 'film-card-sub film-card-sub--stacked' }, [
          el('span', { className: 'film-card-director', text: movie.director }),
          el('span', { className: 'film-card-meta-row' }, [
            el('span', { className: 'mono nowrap', text: String(movie.release_year) }),
            score ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }) : null,
            score ? el('span', { className: 'score-inline mono nowrap', text: `★ ${score}` }) : null,
            userRating ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }) : null,
            userRating ? el('span', { className: 'film-card-user-rating mono nowrap', text: `You ${userRating}/5` }) : null,
          ]),
        ]),
      ]);

      grid.appendChild(el('article', { className: 'film-card' }, [cardTrigger]));
    }
    resultsSection.appendChild(grid);

    if (data.totalPages > 1) {
      const prevBtn = el('button', {
        type: 'button',
        className: 'btn btn--outline btn--sm',
        text: '← Previous',
        disabled: data.page <= 1,
        onClick: () => {
          state.filters.page = Math.max(1, data.page - 1);
          loadCatalogue();
          filterSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },
      });
      const nextBtn = el('button', {
        type: 'button',
        className: 'btn btn--outline btn--sm',
        text: 'Next →',
        disabled: data.page >= data.totalPages,
        onClick: () => {
          state.filters.page = Math.min(data.totalPages, data.page + 1);
          loadCatalogue();
          filterSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },
      });
      resultsSection.appendChild(
        el('nav', { className: 'pagination', 'aria-label': 'Archive pagination' }, [
          prevBtn,
          el('span', { className: 'pagination-status', text: `Page ${data.page} of ${data.totalPages}` }),
          nextBtn,
        ])
      );
    }
  }

  async function loadCatalogue() {
    if (!currentData) renderSkeletons();
    try {
      const data = await api.listMovies(state.filters);
      currentData = data;
      if (Array.isArray(data.genres) && data.genres.length > 0) {
        state.genres = data.genres;
        populateGenres(data.genres);
      }
      if (Array.isArray(data.directors) && data.directors.length > 0) {
        state.directors = data.directors;
      }
      if (!hasActiveFilters()) {
        state.totalCatalogCount = data.total;
      }
      renderFilterMeta(data.total, data.page, data.totalPages);
      renderResults(data);
    } catch (err) {
      showToast(err.message || 'Unable to load archive films.', 'error');
      clear(resultsSection);
      resultsSection.appendChild(
        el('div', { className: 'empty-box' }, [
          el('h2', { text: 'Unable to load the archive.' }),
          el('p', { text: err.message || 'Please try again in a moment.' }),
          el('button', { type: 'button', className: 'btn btn--primary btn--sm', text: 'Retry', onClick: loadCatalogue }),
        ])
      );
    }
  }

  loadCatalogue();

  return () => {
    window.clearTimeout(searchTimer);
    document.removeEventListener('click', handleOutsideClick);
  };
}
