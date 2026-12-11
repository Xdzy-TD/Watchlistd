/**
 * Official Theatrical Movie Poster Renderer (Pure Vanilla JS)
 * Loads real official movie posters via the server-side resolver & cache (/api/poster/:id)
 * with an archival typographic fallback if an upstream image is unavailable.
 */
import { el } from './dom.js';

function buildFallbackPoster(movie) {
  const titleText = movie.title || 'Untitled Film';
  const directorText = movie.director || '';
  const yearText = movie.release_year ? String(movie.release_year) : '';

  return el('div', { className: 'poster-fallback' }, [
    el('span', { className: 'poster-fallback-year mono', text: yearText }),
    el('div', { className: 'poster-fallback-body' }, [
      el('div', { className: 'poster-fallback-title', text: titleText }),
      directorText
        ? el('div', { className: 'poster-fallback-dir', text: directorText })
        : null,
    ]),
  ]);
}

export function getRealPosterUrl(movie, size = 'card') {
  if (!movie) return '';
  if (movie.id) {
    return `/api/poster/${encodeURIComponent(movie.id)}?size=${size === 'detail' ? 'detail' : 'card'}`;
  }
  const raw = String(movie.poster_path || '').trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  return '';
}

export function createFilmPosterElement(movie, size = 'card') {
  const frame = el('div', {
    className: size === 'thumb' ? 'poster-frame poster-frame--thumb' : 'poster-frame',
    role: 'img',
    'aria-label': `${movie.title} (${movie.release_year}) official poster`,
  });

  const media = el('div', { className: 'poster-media' });
  const imgSrc = getRealPosterUrl(movie, size);

  if (imgSrc) {
    // Show clean typographic backing underneath until the real poster finishes loading
    const fallback = buildFallbackPoster(movie);
    const img = el('img', {
      src: imgSrc,
      alt: `${movie.title} (${movie.release_year}) theatrical poster`,
      loading: size === 'detail' ? 'eager' : 'lazy',
      decoding: 'async',
      referrerpolicy: 'no-referrer',
      className: 'poster-real-img is-loading',
    });

    img.addEventListener('load', () => {
      img.classList.remove('is-loading');
      img.classList.add('is-loaded');
      fallback.remove();
    });

    img.addEventListener('error', () => {
      img.remove();
    });

    media.append(fallback, img);
  } else {
    media.appendChild(buildFallbackPoster(movie));
  }

  frame.appendChild(media);
  return frame;
}
