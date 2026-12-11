/**
 * Personalised "For You" Discovery View
 * Powered silently by the pure Vanilla JS BST recommendation engine
 * with a clean, minimalist gallery presentation and zero technical telemetry.
 */
import { api } from '../api.js';
import { computeBstRecommendations } from '../bst.js';
import { clear, el, showToast } from '../dom.js';
import { createFilmPosterElement } from '../posters.js';
import { state } from '../state.js';

function humanizeNote(item, isPersonalised) {
  if (!isPersonalised) {
    const firstGenre = (item.movie?.genres || [])[0]?.name;
    return firstGenre ? `Essential ${firstGenre}` : 'Essential cinema';
  }
  if (item.directorBonus > 0.3) {
    return `More from ${item.movie.director}`;
  }
  if (Array.isArray(item.matchedGenres) && item.matchedGenres.length > 0) {
    return `Because you enjoy ${item.matchedGenres.slice(0, 2).join(' & ')}`;
  }
  const firstGenre = (item.movie?.genres || [])[0]?.name;
  return firstGenre ? `Curated ${firstGenre}` : 'Curated for your taste';
}

export function mountRecommendationsView(root, navigate) {
  clear(root);

  const container = el('div', { className: 'container' });
  const header = el('header', { className: 'page-header' }, [
    el('h1', { text: 'For You' }),
    el('p', { className: 'page-epigraph' }, [
      el('span', { text: '“Movies are like a machine that generates empathy.”' }),
      el('span', { className: 'page-epigraph-credit', text: '— Roger Ebert' }),
    ]),
  ]);
  const contentArea = el('div', {}, [
    el('div', { className: 'empty-box' }, [el('p', { text: 'Curating your picks…' })]),
  ]);

  container.append(header, contentArea);
  root.appendChild(container);

  async function loadAndCompute() {
    try {
      const data = await api.getRecommendations();
      let ratedMovies = Array.isArray(data.ratedMovies) ? data.ratedMovies : [];
      if (!data.authenticated) {
        ratedMovies = Object.values(state.guestRatings).map((r) => ({
          movie_id: r.movie_id,
          rating: r.rating,
          genreIds: r.movie?.genreIds || (r.movie?.genres || []).map((g) => g.id),
          director: r.movie?.director,
          release_year: r.movie?.release_year,
        }));
      }

      const computed = computeBstRecommendations({
        candidates: data.candidates || [],
        ratedMovies,
        genres: data.genres || [],
        globalMean: data.globalMean || 7.8,
        limit: 24,
      });

      clear(contentArea);

      const isPersonalised = computed.profile.ratedCount > 0;
      const summary = el('div', { className: 'taste-summary' });
      if (isPersonalised && computed.profile.topGenres.length > 0) {
        const names = computed.profile.topGenres.slice(0, 3).map((g) => g.name).join(', ');
        summary.append(
          el('span', { text: 'Shaped by your taste in' }),
          el('strong', { text: names })
        );
      } else {
        summary.append(
          el('span', { text: 'Rate a few films to shape these selections to your taste.' })
        );
      }
      contentArea.appendChild(summary);

      const grid = el('div', { className: 'film-grid' });
      computed.recommendations.forEach((item) => {
        const movie = item.movie;
        const card = el('article', { className: 'rec-card' }, [
          el('button', {
            type: 'button',
            className: 'film-card-trigger',
            'aria-label': `${movie.title} (${movie.release_year})`,
            onClick: () => navigate(`#/film/${movie.id}`),
          }, [
            createFilmPosterElement(movie, 'card'),
            el('h2', { className: 'film-card-title', text: movie.title }),
            el('p', { className: 'film-card-sub film-card-sub--stacked' }, [
              el('span', { className: 'film-card-director', text: movie.director }),
              el('span', { className: 'film-card-meta-row' }, [
                el('span', { className: 'mono nowrap', text: String(movie.release_year) }),
                movie.vote_avg ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }) : null,
                movie.vote_avg ? el('span', { className: 'score-inline mono nowrap', text: `★ ${Number(movie.vote_avg).toFixed(1)}` }) : null,
              ]),
            ]),
            el('div', { className: 'rec-reason', text: humanizeNote(item, isPersonalised) }),
          ]),
        ]);
        grid.appendChild(card);
      });

      contentArea.appendChild(grid);
    } catch (err) {
      showToast(err.message || 'Unable to load recommendations.', 'error');
      clear(contentArea);
      contentArea.appendChild(
        el('div', { className: 'empty-box' }, [
          el('h2', { text: 'Unable to load your picks.' }),
          el('p', { text: err.message }),
          el('button', { type: 'button', className: 'btn btn--primary btn--sm', text: 'Retry', onClick: loadAndCompute }),
        ])
      );
    }
  }

  loadAndCompute();
}
