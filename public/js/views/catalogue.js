/**
 * Film Discovery & Catalogue View — Official Theatrical Posters,
 * Trending Now & New Releases Rails, Popular Reviews & Full Catalogue
 */
import { api } from '../api.js';
import { clear, el, formatRuntime, showToast } from '../dom.js';
import { DECADE_OPTIONS, filterDirectors, groupDirectorsAlphabetically } from '../filters.js';
import { createFilmPosterElement } from '../posters.js';
import { getNextQuoteIndex, MOVIE_QUOTES } from '../quotes.js';
import { getEffectiveRating, state } from '../state.js';
import { buildReviewCard } from './reviews.js';

export function mountCatalogueView(root, navigate) {
  clear(root);

  let currentData = null;
  let discoverData = null;
  let searchTimer = null;
  let directorQuery = state.filters.director || '';
  let comboboxOpen = false;
  let quoteIndex = 0;
  let guessMode = false;
  const quotedFilmCache = new Map();

  // --- Interactive Movie Quote Hero with Official Theatrical Poster Stage ---
  const quoteStage = el('div', { className: 'quote-stage' });
  const heroPosterStage = el('div', { className: 'hero-poster-stage' });

  async function resolveQuotedMovie(item) {
    const key = item.film.toLowerCase();
    if (quotedFilmCache.has(key)) return quotedFilmCache.get(key);
    try {
      const res = await api.listMovies({ q: item.film, page: 1 });
      const exact = (res.movies || []).find(
        (m) => m.title.toLowerCase() === key
      ) || (res.movies || [])[0] || null;
      quotedFilmCache.set(key, exact);
      return exact;
    } catch {
      return null;
    }
  }

  async function openQuotedFilm(item) {
    const exact = await resolveQuotedMovie(item);
    if (exact) {
      navigate(`#/film/${exact.id}`);
      return;
    }
    state.filters.q = item.film;
    state.filters.page = 1;
    searchInput.value = item.film;
    loadCatalogue();
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function renderHeroPoster(item) {
    clear(heroPosterStage);
    if (guessMode) {
      heroPosterStage.appendChild(
        el('div', { className: 'hero-mystery-poster' }, [
          el('span', { className: 'hero-mystery-year mono', text: String(item.year) }),
          el('span', { className: 'hero-mystery-mark', 'aria-hidden': 'true', text: '?' }),
          el('span', { className: 'hero-mystery-label', text: 'Mystery Feature' }),
        ])
      );
      return;
    }

    const activeIndex = quoteIndex;
    const matched = await resolveQuotedMovie(item);
    if (activeIndex !== quoteIndex || guessMode) return;

    clear(heroPosterStage);
    const filmForPoster = matched || {
      id: 0,
      title: item.film,
      director: item.director,
      release_year: item.year,
    };

    const btn = el('button', {
      type: 'button',
      className: 'hero-poster-trigger',
      'aria-label': `Open ${item.film} (${item.year})`,
      onClick: () => openQuotedFilm(item),
    }, [
      createFilmPosterElement(filmForPoster, 'detail'),
      el('div', { className: 'hero-poster-caption' }, [
        el('span', { className: 'hero-poster-title', text: item.film }),
        el('span', { className: 'hero-poster-meta' }, [
          el('span', { className: 'mono', text: String(item.year) }),
          matched && matched.vote_avg
            ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' })
            : null,
          matched && matched.vote_avg
            ? el('span', { className: 'score-inline mono', text: `★ ${Number(matched.vote_avg).toFixed(1)}` })
            : null,
        ]),
      ]),
    ]);

    heroPosterStage.appendChild(btn);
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

    renderHeroPoster(item);
  }

  const hero = el('section', { className: 'quote-hero', 'aria-labelledby': 'hero-quote' }, [
    el('div', { className: 'container' }, [
      el('div', { className: 'quote-hero-card' }, [
        el('div', { className: 'quote-hero-grid quote-hero-grid--poster' }, [
          quoteStage,
          heroPosterStage,
        ]),
      ]),
    ]),
  ]);

  // --- Discovery Sections: Trending Now, New Releases & Popular Reviews ---
  const discoverContainer = el('div', { className: 'discover-container' });

  function hasActiveFilters() {
    return Boolean(
      state.filters.q.trim() ||
      state.filters.director ||
      state.filters.genre ||
      state.filters.decade
    );
  }

  function buildPosterRailSection({ title, subtitle, movies, showRank = false, showRuntime = false, actionLabel = null, onAction = null }) {
    const rail = el('div', { className: 'poster-rail', role: 'list' });

    movies.forEach((movie, idx) => {
      const scoreText = movie.vote_avg ? `★ ${Number(movie.vote_avg).toFixed(1)}` : '';
      const subParts = [
        el('span', { text: String(movie.release_year) }),
      ];
      if (showRuntime && movie.runtime_min) {
        subParts.push(
          el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }),
          el('span', { text: formatRuntime(movie.runtime_min) })
        );
      } else if (movie.director) {
        subParts.push(
          el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }),
          el('span', { className: 'rail-director', text: movie.director })
        );
      }

      const card = el('article', { className: 'rail-card', role: 'listitem' }, [
        el('button', {
          type: 'button',
          className: 'film-card-trigger',
          'aria-label': `${movie.title} (${movie.release_year})`,
          onClick: () => navigate(`#/film/${movie.id}`),
        }, [
          el('div', { className: 'rail-poster-wrap' }, [
            createFilmPosterElement(movie, 'card'),
          ]),
          el('div', { className: 'rail-meta-top' }, [
            showRank
              ? el('span', { className: 'rail-rank mono', text: String(idx + 1).padStart(2, '0') })
              : el('span', { className: 'rail-rank mono', text: String(movie.release_year) }),
            scoreText
              ? el('span', { className: 'score-inline mono', text: scoreText })
              : null,
          ]),
          el('h3', { className: 'film-card-title rail-card-title', text: movie.title }),
          el('p', { className: 'film-card-sub film-card-sub--rail' }, showRank ? subParts : [
            movie.director
              ? el('span', { className: 'rail-director', text: movie.director })
              : null,
            showRuntime && movie.runtime_min
              ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' })
              : null,
            showRuntime && movie.runtime_min
              ? el('span', { className: 'mono nowrap', text: formatRuntime(movie.runtime_min) })
              : null,
          ]),
        ]),
      ]);
      rail.appendChild(card);
    });

    const scrollByStep = (dir) => {
      const amount = Math.max(320, Math.round(rail.clientWidth * 0.78));
      rail.scrollBy({ left: dir * amount, behavior: 'smooth' });
    };

    const navControls = el('div', { className: 'rail-nav-group' }, [
      actionLabel && onAction
        ? el('button', {
            type: 'button',
            className: 'text-link-btn',
            text: actionLabel,
            onClick: onAction,
          })
        : null,
      el('button', {
        type: 'button',
        className: 'icon-btn icon-btn--square',
        'aria-label': `Scroll ${title} left`,
        text: '←',
        onClick: () => scrollByStep(-1),
      }),
      el('button', {
        type: 'button',
        className: 'icon-btn icon-btn--square',
        'aria-label': `Scroll ${title} right`,
        text: '→',
        onClick: () => scrollByStep(1),
      }),
    ]);

    return el('section', { className: 'container discover-section' }, [
      el('div', { className: 'discover-rail-head' }, [
        el('div', {}, [
          el('h2', { className: 'section-heading', text: title }),
          subtitle ? el('p', { className: 'discover-subtitle', text: subtitle }) : null,
        ]),
        navControls,
      ]),
      rail,
    ]);
  }

  function renderDiscoverSections() {
    clear(discoverContainer);
    if (!discoverData || hasActiveFilters()) {
      discoverContainer.style.display = 'none';
      return;
    }
    discoverContainer.style.display = '';

    if (Array.isArray(discoverData.trending) && discoverData.trending.length > 0) {
      discoverContainer.appendChild(
        buildPosterRailSection({
          title: 'Trending Now',
          subtitle: 'Most talked-about films on watchlistd this week',
          movies: discoverData.trending,
          showRank: true,
        })
      );
    }

    if (Array.isArray(discoverData.newReleases) && discoverData.newReleases.length > 0) {
      discoverContainer.appendChild(
        buildPosterRailSection({
          title: 'New Releases',
          subtitle: 'Recent theatrical standouts from 2024–2025',
          movies: discoverData.newReleases,
          showRuntime: true,
          actionLabel: 'Browse 2020s →',
          onAction: () => {
            state.filters.decade = '2020';
            state.filters.sort = 'newest';
            state.filters.page = 1;
            decadeSelect.value = '2020';
            sortSelect.value = 'newest';
            loadCatalogue();
            filterSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
          },
        })
      );
    }

    if (Array.isArray(discoverData.recentReviews) && discoverData.recentReviews.length > 0) {
      const reviewGrid = el('div', { className: 'reviews-grid reviews-grid--home' });
      for (const review of discoverData.recentReviews.slice(0, 3)) {
        reviewGrid.appendChild(buildReviewCard(review, navigate, { compact: true }));
      }
      discoverContainer.appendChild(
        el('section', { className: 'container discover-section' }, [
          el('div', { className: 'discover-rail-head' }, [
            el('div', {}, [
              el('h2', { className: 'section-heading', text: 'Popular Reviews' }),
              el('p', {
                className: 'discover-subtitle',
                text: 'Recent notes and critiques from the community',
              }),
            ]),
            el('button', {
              type: 'button',
              className: 'btn btn--outline btn--sm',
              text: 'All reviews →',
              onClick: () => navigate('#/reviews'),
            }),
          ]),
          reviewGrid,
        ])
      );
    }
  }

  async function loadDiscover() {
    try {
      discoverData = await api.getDiscover();
      renderDiscoverSections();
    } catch {
      // Discovery sections are progressive; full catalogue still loads independently.
    }
  }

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

  const filterSection = el('section', { className: 'filter-bar', 'aria-label': 'Catalogue filters' }, [
    el('div', { className: 'container' }, [
      el('div', { className: 'discover-rail-head discover-rail-head--compact' }, [
        el('h2', { className: 'section-heading', text: 'Full Archive Catalogue' }),
      ]),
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

  root.append(hero, discoverContainer, filterSection, resultsSection);
  renderQuoteStage();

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
        el('nav', { className: 'pagination', 'aria-label': 'Catalogue pagination' }, [
          prevBtn,
          el('span', { className: 'pagination-status', text: `Page ${data.page} of ${data.totalPages}` }),
          nextBtn,
        ])
      );
    }
  }

  async function loadCatalogue() {
    renderDiscoverSections();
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

  loadDiscover();
  loadCatalogue();

  return () => {
    window.clearTimeout(searchTimer);
    document.removeEventListener('click', handleOutsideClick);
  };
}
