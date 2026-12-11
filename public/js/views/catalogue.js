/**
 * Film Discovery Home View — Official Theatrical Poster Hero,
 * Trending Now & New Releases Rails, and Popular Community Reviews.
 * (The Full Archive Catalogue now lives in its own dedicated Archive panel.)
 */
import { api } from '../api.js';
import { clear, el, formatRuntime, showToast } from '../dom.js';
import { createFilmPosterElement } from '../posters.js';
import { getNextQuoteIndex, MOVIE_QUOTES } from '../quotes.js';
import { state } from '../state.js';
import { buildReviewCard } from './reviews.js';

export function mountCatalogueView(root, navigate) {
  clear(root);

  let discoverData = null;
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
    state.filters = {
      q: item.film,
      director: '',
      genre: '',
      decade: '',
      sort: 'popularity',
      page: 1,
    };
    navigate('#/archive');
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

  function renderDiscoverSkeletons() {
    clear(discoverContainer);
    const skeletonGrid = el('div', { className: 'film-grid', 'aria-busy': 'true' });
    for (let i = 0; i < 6; i += 1) {
      skeletonGrid.appendChild(el('div', { className: 'skeleton-poster' }));
    }
    discoverContainer.appendChild(
      el('section', { className: 'container discover-section' }, [skeletonGrid])
    );
  }

  function renderDiscoverSections() {
    clear(discoverContainer);
    if (!discoverData) return;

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
            state.filters = {
              q: '',
              director: '',
              genre: '',
              decade: '2020',
              sort: 'newest',
              page: 1,
            };
            navigate('#/archive');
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
    renderDiscoverSkeletons();
    try {
      discoverData = await api.getDiscover();
      renderDiscoverSections();
    } catch (err) {
      showToast(err.message || 'Unable to load featured rails.', 'error');
      clear(discoverContainer);
      discoverContainer.appendChild(
        el('section', { className: 'container discover-section' }, [
          el('div', { className: 'empty-box' }, [
            el('h2', { text: 'Unable to load discovery highlights.' }),
            el('p', { text: err.message || 'Please try again in a moment.' }),
            el('button', { type: 'button', className: 'btn btn--primary btn--sm', text: 'Retry', onClick: loadDiscover }),
          ]),
        ])
      );
    }
  }

  root.append(hero, discoverContainer);
  renderQuoteStage();
  loadDiscover();

  return null;
}
