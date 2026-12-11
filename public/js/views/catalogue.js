/**
 * Minimalist Film Catalogue View — Interactive Movie Quote Stage,
 * Quiet Filter Bar with 121-Director Combobox & Clean Poster Grid
 */
import { api } from '../api.js';
import { clear, el, showToast } from '../dom.js';
import { DECADE_OPTIONS, filterDirectors, groupDirectorsAlphabetically } from '../filters.js';
import { createFilmPosterElement } from '../posters.js';
import { getNextQuoteIndex, MOVIE_QUOTES } from '../quotes.js';
import { getEffectiveRating, state } from '../state.js';

export function mountCatalogueView(root, navigate) {
  clear(root);

  let currentData = null;
  let searchTimer = null;
  let directorQuery = state.filters.director || '';
  let comboboxOpen = false;
  let quoteIndex = 0;
  let guessMode = false;

  // --- Minimalist Interactive Movie Quote Stage ---
  const quoteStage = el('div', { className: 'quote-stage' });

  async function openQuotedFilm(item) {
    try {
      const res = await api.listMovies({ q: item.film, page: 1 });
      const exact = (res.movies || []).find(
        (m) => m.title.toLowerCase() === item.film.toLowerCase()
      ) || (res.movies || [])[0];
      if (exact) {
        navigate(`#/film/${exact.id}`);
        return;
      }
    } catch {
      // fall through to filter search
    }
    state.filters.q = item.film;
    state.filters.page = 1;
    searchInput.value = item.film;
    loadCatalogue();
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderQuoteStage() {
    clear(quoteStage);
    const item = MOVIE_QUOTES[quoteIndex];

    const attribution = el('div', { className: 'quote-attribution' });
    if (guessMode) {
      attribution.append(
        el('span', { className: 'quote-hidden-prompt', text: `Guess the film — released in ${item.year}` })
      );
    } else {
      attribution.append(
        el('span', { text: '—' }),
        item.character ? el('span', { text: `${item.character},` }) : null,
        el('button', {
          type: 'button',
          className: 'quote-film-link',
          text: item.film,
          onClick: () => openQuotedFilm(item),
        }),
        el('span', { text: `(${item.year})` }),
        el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }),
        el('span', { text: item.director })
      );
    }

    const controls = el('div', { className: 'quote-controls' }, [
      el('button', {
        type: 'button',
        className: 'btn btn--primary btn--sm',
        text: 'Next Quote',
        onClick: () => {
          quoteIndex = getNextQuoteIndex(quoteIndex, MOVIE_QUOTES.length);
          renderQuoteStage();
        },
      }),
      el('button', {
        type: 'button',
        className: 'btn btn--outline btn--sm',
        text: guessMode ? 'Reveal Film' : 'Guess the Film',
        onClick: () => {
          guessMode = !guessMode;
          renderQuoteStage();
        },
      }),
      !guessMode
        ? el('button', {
            type: 'button',
            className: 'btn btn--ghost btn--sm',
            text: 'Explore Film →',
            onClick: () => openQuotedFilm(item),
          })
        : null,
      el('span', {
        className: 'quote-counter',
        text: `${String(quoteIndex + 1).padStart(2, '0')} / ${String(MOVIE_QUOTES.length).padStart(2, '0')}`,
      }),
    ]);

    quoteStage.append(
      el('span', { className: 'quote-mark', 'aria-hidden': 'true', text: '“' }),
      el('blockquote', {
        id: 'hero-quote',
        className: 'quote-blockquote',
        text: `${item.quote}”`,
      }),
      attribution,
      controls
    );
  }

  const hero = el('section', { className: 'quote-hero', 'aria-labelledby': 'hero-quote' }, [
    el('div', { className: 'container' }, [
      el('div', { className: 'quote-hero-card' }, [
        el('div', { className: 'quote-hero-grid' }, [
          quoteStage,
          el('figure', { className: 'hero-figure' }, [
            el('img', {
              src: '/assets/images/clay_hero_projector_1797017343983.jpg',
              alt: 'Sculpted matte clay 35mm cinema projector in warm studio light',
              referrerpolicy: 'no-referrer',
            }),
          ]),
        ]),
      ]),
    ]),
  ]);

  renderQuoteStage();

  // --- Quiet Minimalist Filter Bar & 121-Director Searchable Combobox ---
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
    ['popularity', 'Curated'],
    ['rating', 'Highest Rated'],
    ['newest', 'Newest'],
    ['oldest', 'Oldest'],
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

  const filterSection = el('section', { className: 'filter-bar', 'aria-label': 'Catalogue filters' }, [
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

  const resultsSection = el('section', { className: 'container catalogue-section', 'aria-label': 'Films' });

  root.append(hero, filterSection, resultsSection);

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

  function populateGenres(genres) {
    clear(genreSelect);
    genreSelect.appendChild(el('option', { value: '', text: 'All Genres' }));
    for (const g of genres) {
      const o = el('option', { value: String(g.id), text: g.name });
      if (String(state.filters.genre) === String(g.id)) o.selected = true;
      genreSelect.appendChild(o);
    }
  }

  function renderFilterMeta(total, page, totalPages) {
    clear(filterMetaRow);
    const hasFilters = Boolean(
      state.filters.q.trim() ||
      state.filters.director ||
      state.filters.genre ||
      state.filters.decade
    );
    const summaryText = totalPages > 1
      ? `${total} ${total === 1 ? 'film' : 'films'} · Page ${page} of ${totalPages}`
      : `${total} ${total === 1 ? 'film' : 'films'}`;
    const left = el('div', { text: summaryText });
    const right = el('div', { className: 'active-filters-text' });
    if (state.filters.director) {
      right.appendChild(el('span', { text: state.filters.director }));
    }
    if (hasFilters) {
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

      const cardTrigger = el('button', {
        type: 'button',
        className: 'film-card-trigger',
        'aria-label': `${movie.title} (${movie.release_year}) directed by ${movie.director}`,
        onClick: () => navigate(`#/film/${movie.id}`),
      }, [
        createFilmPosterElement(movie, 'card'),
        el('h2', { className: 'film-card-title', text: movie.title }),
        el('p', { className: 'film-card-sub' }, [
          el('span', { text: movie.director }),
          el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }),
          el('span', { text: String(movie.release_year) }),
          userRating ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }) : null,
          userRating ? el('span', { className: 'film-card-user-rating', text: `★ ${userRating}` }) : null,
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
          window.scrollTo({ top: 0, behavior: 'smooth' });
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
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      });
      resultsSection.appendChild(
        el('nav', { className: 'pagination', 'aria-label': 'Catalogue pagination' }, [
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
      if (!state.filters.q && !state.filters.director && !state.filters.genre && !state.filters.decade) {
        state.totalCatalogCount = data.total;
      }
      renderFilterMeta(data.total, data.page, data.totalPages);
      renderResults(data);
    } catch (err) {
      showToast(err.message || 'Unable to load films.', 'error');
      clear(resultsSection);
      resultsSection.appendChild(
        el('div', { className: 'empty-box' }, [
          el('h2', { text: 'Unable to load the collection.' }),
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
