/**
 * Community Reviews Feed — Letterboxd / IMDb-inspired Film Criticism Stream
 */
import { api } from '../api.js';
import { clear, el, formatDateShort, showToast } from '../dom.js';
import { createFilmPosterElement } from '../posters.js';

const SORT_TABS = [
  { id: 'latest', label: 'Latest' },
  { id: 'insightful', label: 'Most Insightful' },
  { id: 'popular', label: 'Most Liked' },
  { id: 'highest', label: 'Highest Rated' },
  { id: 'new-releases', label: 'New Releases' },
];

const CRITIQUE_STYLE_LABELS = {
  analytical: 'Analytical',
  craft_focused: 'Craft-Focused',
  personal_reflection: 'Personal Reflection',
  brief_reaction: 'Brief Reaction',
};

export function formatCritiqueStyleLabel(style) {
  if (!style) return '';
  return CRITIQUE_STYLE_LABELS[style] || String(style).replace(/_/g, ' ');
}

export function renderStarsText(rating) {
  const count = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  return '★'.repeat(count) + '☆'.repeat(5 - count);
}

export function buildReviewCard(review, navigate, { compact = false, onDeleted = null } = {}) {
  let spoilerRevealed = !review.contains_spoilers;
  let liked = Boolean(review.liked_by_me);
  let likesCount = Number(review.likes_count) || 0;

  const movieObj = {
    id: review.movie_id,
    title: review.movie_title || 'Film',
    release_year: review.movie_year || '',
    director: review.movie_director || '',
  };

  const bodyContainer = el('div', { className: 'review-body-slot' });

  function renderBody() {
    clear(bodyContainer);
    if (review.contains_spoilers && !spoilerRevealed) {
      bodyContainer.appendChild(
        el('div', { className: 'review-spoiler-box' }, [
          el('span', { className: 'review-spoiler-note', text: 'Contains spoilers' }),
          el('button', {
            type: 'button',
            className: 'text-link-btn',
            text: 'Reveal review',
            onClick: () => {
              spoilerRevealed = true;
              renderBody();
            },
          }),
        ])
      );
      return;
    }

    const bodyText = compact && review.body.length > 220
      ? `${review.body.slice(0, 217).trimEnd()}…`
      : review.body;

    bodyContainer.appendChild(el('p', { className: 'review-body', text: bodyText }));
  }

  renderBody();

  const likeCountSpan = el('span', { className: 'mono', text: String(likesCount) });
  const likeBtn = el('button', {
    type: 'button',
    className: `review-like-btn${liked ? ' is-liked' : ''}`,
    'aria-pressed': String(liked),
    onClick: async () => {
      try {
        likeBtn.disabled = true;
        const res = await api.toggleReviewLike(review.id);
        liked = Boolean(res.liked);
        likesCount = Number(res.likes_count) || 0;
        likeBtn.classList.toggle('is-liked', liked);
        likeBtn.setAttribute('aria-pressed', String(liked));
        likeCountSpan.textContent = String(likesCount);
      } catch (err) {
        showToast(err.message || 'Unable to update like.', 'error');
      } finally {
        likeBtn.disabled = false;
      }
    },
  }, [
    el('span', { 'aria-hidden': 'true', text: '♥' }),
    likeCountSpan,
  ]);

  const footerActions = el('div', { className: 'review-card-footer' }, [
    el('div', { className: 'review-footer-left' }, [
      likeBtn,
      el('span', { className: 'review-date', text: formatDateShort(review.created_at) }),
    ]),
    el('div', { className: 'review-footer-right' }, [
      review.can_delete && onDeleted
        ? el('button', {
            type: 'button',
            className: 'text-link-btn review-delete-link',
            text: 'Delete',
            onClick: async () => {
              try {
                await api.deleteReview(review.id);
                showToast('Review removed.');
                onDeleted(review.id);
              } catch (err) {
                showToast(err.message || 'Unable to delete review.', 'error');
              }
            },
          })
        : null,
      el('button', {
        type: 'button',
        className: 'text-link-btn',
        text: 'Open film →',
        onClick: () => navigate(`#/film/${review.movie_id}`),
      }),
    ]),
  ]);

  const styleLabel = formatCritiqueStyleLabel(review.ai_critique_style);
  const depthText =
    typeof review.ai_depth_score === 'number'
      ? `Depth ${Number(review.ai_depth_score).toFixed(1)}/3`
      : '';
  const aiMetaRow =
    styleLabel || depthText
      ? el('div', { className: 'review-ai-meta' }, [
          styleLabel ? el('span', { text: styleLabel }) : null,
          styleLabel && depthText ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }) : null,
          depthText ? el('span', { className: 'mono', text: depthText }) : null,
        ])
      : null;

  return el('article', { className: compact ? 'review-card review-card--compact' : 'review-card' }, [
    el('div', { className: 'review-card-top' }, [
      el('button', {
        type: 'button',
        className: 'review-poster-btn',
        'aria-label': `Open ${movieObj.title}`,
        onClick: () => navigate(`#/film/${review.movie_id}`),
      }, [
        createFilmPosterElement(movieObj, 'thumb'),
      ]),
      el('div', { className: 'review-head-meta' }, [
        el('button', {
          type: 'button',
          className: 'review-film-title',
          text: movieObj.title,
          onClick: () => navigate(`#/film/${review.movie_id}`),
        }),
        el('div', { className: 'review-film-sub' }, [
          movieObj.release_year ? el('span', { className: 'mono', text: String(movieObj.release_year) }) : null,
          movieObj.release_year && movieObj.director ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }) : null,
          movieObj.director ? el('span', { text: movieObj.director }) : null,
        ]),
        el('div', { className: 'review-author-line' }, [
          el('span', { className: 'review-author-name', text: review.author_name || 'Member' }),
          el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }),
          el('span', {
            className: 'review-stars',
            'aria-label': `${review.rating} out of 5 stars`,
            text: renderStarsText(review.rating),
          }),
        ]),
      ]),
    ]),
    el('h3', { className: 'review-headline', text: review.headline }),
    aiMetaRow,
    bodyContainer,
    footerActions,
  ]);
}

export function mountReviewsView(root, navigate) {
  clear(root);

  let currentSort = 'latest';
  let reviews = [];

  const tabStrip = el('div', { className: 'tab-strip', role: 'tablist', 'aria-label': 'Sort reviews' });
  const listSlot = el('div', { className: 'reviews-feed-slot' });

  const header = el('header', { className: 'page-header' }, [
    el('h1', { text: 'Community Reviews' }),
    el('p', { className: 'page-epigraph' }, [
      '“Movies are like a machine that generates empathy.”',
      el('span', { className: 'page-epigraph-credit', text: '— Roger Ebert' }),
    ]),
  ]);

  const controlsBar = el('div', { className: 'reviews-controls-bar' }, [
    tabStrip,
    el('button', {
      type: 'button',
      className: 'btn btn--outline btn--sm',
      text: 'Browse Archive to Review',
      onClick: () => navigate('#/archive'),
    }),
  ]);

  const container = el('div', { className: 'container' }, [header, controlsBar, listSlot]);
  root.appendChild(container);

  function renderTabs() {
    clear(tabStrip);
    for (const tab of SORT_TABS) {
      tabStrip.appendChild(
        el('button', {
          type: 'button',
          role: 'tab',
          'aria-selected': String(currentSort === tab.id),
          className: `tab-btn${currentSort === tab.id ? ' is-active' : ''}`,
          text: tab.label,
          onClick: () => {
            if (currentSort === tab.id) return;
            currentSort = tab.id;
            renderTabs();
            loadReviews();
          },
        })
      );
    }
  }

  function renderList() {
    clear(listSlot);
    if (!reviews.length) {
      listSlot.appendChild(
        el('div', { className: 'empty-box' }, [
          el('h2', { text: 'No reviews in this view yet.' }),
          el('p', { text: 'Open any film in the catalogue to publish the first critical note.' }),
          el('button', {
            type: 'button',
            className: 'btn btn--primary btn--sm',
            text: 'Explore Films',
            onClick: () => navigate('#/archive'),
          }),
        ])
      );
      return;
    }

    const grid = el('div', { className: 'reviews-grid' });
    for (const review of reviews) {
      grid.appendChild(
        buildReviewCard(review, navigate, {
          compact: false,
          onDeleted: (deletedId) => {
            reviews = reviews.filter((r) => r.id !== deletedId);
            renderList();
          },
        })
      );
    }
    listSlot.appendChild(grid);
  }

  async function loadReviews() {
    clear(listSlot);
    listSlot.appendChild(
      el('div', { className: 'empty-box' }, [el('p', { text: 'Loading reviews…' })])
    );
    try {
      const data = await api.listReviews(currentSort);
      reviews = Array.isArray(data.reviews) ? data.reviews : [];
      renderList();
    } catch (err) {
      showToast(err.message || 'Unable to load reviews.', 'error');
      clear(listSlot);
      listSlot.appendChild(
        el('div', { className: 'empty-box' }, [
          el('h2', { text: 'Unable to load reviews.' }),
          el('p', { text: err.message || 'Please try again in a moment.' }),
          el('button', {
            type: 'button',
            className: 'btn btn--primary btn--sm',
            text: 'Retry',
            onClick: loadReviews,
          }),
        ])
      );
    }
  }

  renderTabs();
  loadReviews();

  return () => {};
}
