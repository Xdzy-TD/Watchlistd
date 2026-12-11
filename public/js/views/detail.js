/**
 * Minimalist Film Detail View — Pull Quote, Clean Synopsis & 5-Star Rating
 */
import { api } from '../api.js';
import { clear, createStarRatingControl, el, formatRuntime, showToast } from '../dom.js';
import { createFilmPosterElement } from '../posters.js';
import { getQuoteForFilm } from '../quotes.js';
import { getEffectiveRating, removeGuestRating, saveGuestRating, setConciergeOpen, state } from '../state.js';

export function mountDetailView(root, filmId, navigate) {
  clear(root);

  const shell = el('div', { className: 'container detail-page' }, [
    el('div', { className: 'empty-box' }, [
      el('p', { text: 'Loading film…' }),
    ]),
  ]);
  root.appendChild(shell);

  let movie = null;

  async function renderFilm() {
    clear(shell);
    const userRating = getEffectiveRating(movie.id, movie.user_rating);
    const quoteEntry = getQuoteForFilm(movie);

    const breadcrumb = el('div', { className: 'breadcrumb-row' }, [
      el('button', {
        type: 'button',
        className: 'text-link-btn',
        text: '← Back to films',
        onClick: () => navigate('#/'),
      }),
    ]);

    const ratingStatusLabel = el('span', {
      className: 'rating-label',
      text: userRating ? `Your rating: ${userRating} of 5` : 'Rate this film',
    });

    const removeBtn = el('button', {
      type: 'button',
      className: 'btn btn--ghost btn--sm',
      text: 'Remove',
      style: userRating ? '' : 'display:none',
      onClick: async () => {
        try {
          if (state.user) {
            await api.deleteRating(movie.id);
            movie.user_rating = null;
          } else {
            removeGuestRating(movie.id);
          }
          showToast(`Removed rating for ${movie.title}.`);
          renderFilm();
        } catch (err) {
          showToast(err.message || 'Unable to remove rating.', 'error');
        }
      },
    });

    const starWidget = createStarRatingControl({
      filmTitle: movie.title,
      currentRating: userRating || 0,
      onSelect: async (stars) => {
        try {
          if (state.user) {
            await api.saveRating(movie.id, stars);
            movie.user_rating = stars;
          } else {
            saveGuestRating(movie, stars);
          }
          showToast(`Rated "${movie.title}" ${stars}/5.`);
          renderFilm();
        } catch (err) {
          showToast(err.message || 'Unable to save rating.', 'error');
        }
      },
    });

    const ratingPanel = el('div', { className: 'rating-panel' }, [
      ratingStatusLabel,
      el('div', { style: 'display:flex; align-items:center; gap:0.65rem; flex-wrap:wrap' }, [
        starWidget,
        removeBtn,
      ]),
    ]);

    const genresJoined = (movie.genres || []).map((g) => g.name).join(' · ');

    const metaStrip = el('div', { className: 'detail-meta-strip' }, [
      el('button', {
        type: 'button',
        className: 'text-link-btn',
        text: movie.director,
        onClick: () => {
          state.filters.director = movie.director;
          state.filters.page = 1;
          navigate('#/');
        },
      }),
      el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }),
      el('span', { text: String(movie.release_year) }),
      movie.runtime_min ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }) : null,
      movie.runtime_min ? el('span', { text: formatRuntime(movie.runtime_min) }) : null,
      genresJoined ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }) : null,
      genresJoined ? el('span', { text: genresJoined }) : null,
    ]);

    const quoteBlock = el('blockquote', { className: 'detail-quote' }, [
      el('p', { text: `“${quoteEntry.quote}”` }),
      el('cite', { text: `— ${quoteEntry.attribution}` }),
    ]);

    const mainCol = el('div', {}, [
      el('h1', { className: 'detail-title', text: movie.title }),
      metaStrip,
      quoteBlock,
      el('p', { className: 'editorial-synopsis', text: movie.overview || 'Synopsis unavailable.' }),
      ratingPanel,
      el('div', { className: 'hero-actions' }, [
        el('button', {
          type: 'button',
          className: 'btn btn--primary btn--sm',
          text: 'Ask Concierge',
          onClick: () =>
            setConciergeOpen(true, {
              movieTitle: movie.title,
              director: movie.director,
              releaseYear: movie.release_year,
            }),
        }),
        el('button', {
          type: 'button',
          className: 'btn btn--outline btn--sm',
          text: 'More For You',
          onClick: () => navigate('#/recommendations'),
        }),
      ]),
    ]);

    const posterCol = el('figure', { className: 'detail-poster-col' }, [
      createFilmPosterElement(movie, 'detail'),
    ]);

    shell.append(
      breadcrumb,
      el('div', { className: 'detail-slab' }, [
        el('div', { className: 'detail-layout' }, [posterCol, mainCol]),
      ])
    );

    if (Array.isArray(movie.related) && movie.related.length > 0) {
      const relGrid = el('div', { className: 'film-grid' });
      for (const rel of movie.related) {
        relGrid.appendChild(
          el('article', { className: 'film-card' }, [
            el('button', {
              type: 'button',
              className: 'film-card-trigger',
              'aria-label': `${rel.title} (${rel.release_year})`,
              onClick: () => navigate(`#/film/${rel.id}`),
            }, [
              createFilmPosterElement(rel, 'card'),
              el('h3', { className: 'film-card-title', text: rel.title }),
              el('p', { className: 'film-card-sub', text: `${rel.director} · ${rel.release_year}` }),
            ]),
          ])
        );
      }
      shell.appendChild(
        el('section', { className: 'related-section' }, [
          el('div', { className: 'section-header' }, [
            el('h2', { className: 'section-heading', text: 'Companion Films' }),
          ]),
          relGrid,
        ])
      );
    }
  }

  (async () => {
    try {
      movie = await api.getMovie(filmId);
      state.activeFilmContext = {
        movieTitle: movie.title,
        director: movie.director,
        releaseYear: movie.release_year,
      };
      renderFilm();
    } catch (err) {
      clear(shell);
      shell.appendChild(
        el('div', { className: 'empty-box' }, [
          el('h1', { className: 'display-title', text: 'Film Not Found' }),
          el('p', { text: err.message || 'This film could not be found.' }),
          el('button', {
            type: 'button',
            className: 'btn btn--primary btn--sm',
            text: 'Back to films',
            onClick: () => navigate('#/'),
          }),
        ])
      );
    }
  })();

  return () => {
    state.activeFilmContext = null;
  };
}
