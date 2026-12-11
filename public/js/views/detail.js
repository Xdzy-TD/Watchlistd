/**
 * Film Detail View — Official Poster, Archive Score, 5-Star Rating & Community Reviews
 */
import { api } from '../api.js';
import { clear, createStarRatingControl, el, formatDateShort, formatRuntime, showToast } from '../dom.js';
import { createFilmPosterElement } from '../posters.js';
import { getQuoteForFilm } from '../quotes.js';
import { getEffectiveRating, removeGuestRating, saveGuestRating, setConciergeOpen, state } from '../state.js';
import { formatCritiqueStyleLabel, renderStarsText } from './reviews.js';

export function mountDetailView(root, filmId, navigate) {
  clear(root);

  const shell = el('div', { className: 'container detail-page' }, [
    el('div', { className: 'empty-box' }, [
      el('p', { text: 'Loading film…' }),
    ]),
  ]);
  root.appendChild(shell);

  let movie = null;
  let reviewRatingDraft = 0;
  let liveBriefState = { loading: false, data: null, error: null };
  let watchFitState = { loading: false, data: null, error: null };

  function buildDetailReviewItem(review) {
    let spoilerRevealed = !review.contains_spoilers;
    let liked = Boolean(review.liked_by_me);
    let likesCount = Number(review.likes_count) || 0;

    const bodySlot = el('div', { className: 'review-body-slot' });

    function paintBody() {
      clear(bodySlot);
      if (review.contains_spoilers && !spoilerRevealed) {
        bodySlot.appendChild(
          el('div', { className: 'review-spoiler-box' }, [
            el('span', { className: 'review-spoiler-note', text: 'Contains spoilers' }),
            el('button', {
              type: 'button',
              className: 'text-link-btn',
              text: 'Reveal review',
              onClick: () => {
                spoilerRevealed = true;
                paintBody();
              },
            }),
          ])
        );
      } else {
        bodySlot.appendChild(el('p', { className: 'review-body', text: review.body }));
      }
    }
    paintBody();

    const likeCountNode = el('span', { className: 'mono', text: String(likesCount) });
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
          likeCountNode.textContent = String(likesCount);
        } catch (err) {
          showToast(err.message || 'Unable to update like.', 'error');
        } finally {
          likeBtn.disabled = false;
        }
      },
    }, [
      el('span', { 'aria-hidden': 'true', text: '♥' }),
      likeCountNode,
    ]);

    const styleLabel = formatCritiqueStyleLabel(review.ai_critique_style);
    const depthText =
      typeof review.ai_depth_score === 'number'
        ? `Depth ${Number(review.ai_depth_score).toFixed(1)}/3`
        : '';

    return el('article', { className: 'review-item' }, [
      el('div', { className: 'review-item-head' }, [
        el('div', { className: 'review-author-line' }, [
          el('span', { className: 'review-author-name', text: review.author_name || 'Member' }),
          el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }),
          el('span', {
            className: 'review-stars',
            'aria-label': `${review.rating} out of 5 stars`,
            text: renderStarsText(review.rating),
          }),
          el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }),
          el('span', { className: 'review-date', text: formatDateShort(review.created_at) }),
        ]),
        review.can_delete
          ? el('button', {
              type: 'button',
              className: 'text-link-btn review-delete-link',
              text: 'Delete',
              onClick: async () => {
                try {
                  await api.deleteReview(review.id);
                  movie.reviews = (movie.reviews || []).filter((r) => r.id !== review.id);
                  showToast('Review deleted.');
                  renderFilm();
                } catch (err) {
                  showToast(err.message || 'Unable to delete review.', 'error');
                }
              },
            })
          : null,
      ]),
      el('h3', { className: 'review-headline', text: review.headline }),
      styleLabel || depthText
        ? el('div', { className: 'review-ai-meta' }, [
            styleLabel ? el('span', { text: styleLabel }) : null,
            styleLabel && depthText ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }) : null,
            depthText ? el('span', { className: 'mono', text: depthText }) : null,
          ])
        : null,
      bodySlot,
      el('div', { className: 'review-item-foot' }, [likeBtn]),
    ]);
  }

  async function renderFilm() {
    clear(shell);
    const userRating = getEffectiveRating(movie.id, movie.user_rating);
    if (!reviewRatingDraft && userRating) {
      reviewRatingDraft = userRating;
    }
    const quoteEntry = getQuoteForFilm(movie);
    const reviewsList = Array.isArray(movie.reviews) ? movie.reviews : [];

    const breadcrumb = el('div', { className: 'breadcrumb-row' }, [
      el('button', {
        type: 'button',
        className: 'text-link-btn',
        text: '← Back to films',
        onClick: () => navigate('#/'),
      }),
      el('button', {
        type: 'button',
        className: 'text-link-btn',
        text: 'All community reviews →',
        onClick: () => navigate('#/reviews'),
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
          reviewRatingDraft = stars;
          showToast(`Rated "${movie.title}" ${stars}/5.`);
          renderFilm();
        } catch (err) {
          showToast(err.message || 'Unable to save rating.', 'error');
        }
      },
    });

    const ratingPanel = el('div', { className: 'rating-panel' }, [
      ratingStatusLabel,
      el('div', { className: 'rating-panel-controls' }, [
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
          state.filters = {
            q: '',
            director: movie.director,
            genre: '',
            decade: '',
            sort: 'popularity',
            page: 1,
          };
          navigate('#/archive');
        },
      }),
      el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }),
      el('span', { className: 'mono', text: String(movie.release_year) }),
      movie.runtime_min ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }) : null,
      movie.runtime_min ? el('span', { text: formatRuntime(movie.runtime_min) }) : null,
      genresJoined ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }) : null,
      genresJoined ? el('span', { text: genresJoined }) : null,
    ]);

    const scoreRow = el('div', { className: 'detail-score-strip' }, [
      movie.vote_avg
        ? el('span', { className: 'detail-score-item' }, [
            el('span', { className: 'score-inline mono', text: `★ ${Number(movie.vote_avg).toFixed(1)}` }),
            el('span', { className: 'detail-score-caption', text: '/ 10 archive score' }),
          ])
        : null,
      movie.community_avg
        ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' })
        : null,
      movie.community_avg
        ? el('span', { className: 'detail-score-item' }, [
            el('span', { className: 'mono', text: `${Number(movie.community_avg).toFixed(1)} / 5` }),
            el('span', {
              className: 'detail-score-caption',
              text: `member avg (${movie.community_count})`,
            }),
          ])
        : null,
      el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }),
      el('span', {
        className: 'detail-score-caption',
        text: `${reviewsList.length} ${reviewsList.length === 1 ? 'review' : 'reviews'}`,
      }),
    ]);

    const quoteBlock = el('blockquote', { className: 'detail-quote' }, [
      el('p', { text: `“${quoteEntry.quote}”` }),
      el('cite', { text: `— ${quoteEntry.attribution}` }),
    ]);

    const mainCol = el('div', {}, [
      el('h1', { className: 'detail-title', text: movie.title }),
      metaStrip,
      scoreRow,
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

    // --- Write a Review Composer & Reviews List ---
    const alertBox = el('div', { className: 'alert alert--error', style: 'display:none' });

    const authorInput = el('input', {
      id: 'review-author-input',
      type: 'text',
      className: 'field-input',
      placeholder: 'Your display name (e.g. Elena Vance)',
      value: state.user ? state.user.display_name : '',
      readOnly: Boolean(state.user),
      maxlength: '60',
    });

    const headlineInput = el('input', {
      id: 'review-headline-input',
      type: 'text',
      className: 'field-input',
      placeholder: 'Sum up your take in a headline…',
      required: true,
      maxlength: '140',
    });

    const bodyInput = el('textarea', {
      id: 'review-body-input',
      className: 'field-textarea',
      placeholder: 'Share what stayed with you — direction, performances, pacing, or craft…',
      required: true,
      maxlength: '2500',
    });

    const spoilerCheckbox = el('input', {
      id: 'review-spoiler-checkbox',
      type: 'checkbox',
    });

    const submitBtn = el('button', {
      type: 'submit',
      className: 'btn btn--primary btn--sm',
      text: 'Publish Review',
    });

    const composerStars = createStarRatingControl({
      filmTitle: `${movie.title} review`,
      currentRating: reviewRatingDraft || 0,
      onSelect: (stars) => {
        reviewRatingDraft = stars;
      },
    });

    const composerForm = el('form', {
      className: 'review-composer form-stack',
      onSubmit: async (e) => {
        e.preventDefault();
        alertBox.style.display = 'none';
        if (!reviewRatingDraft || reviewRatingDraft < 1 || reviewRatingDraft > 5) {
          alertBox.textContent = 'Select a star rating from 1 to 5 before publishing.';
          alertBox.style.display = 'block';
          return;
        }
        try {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Publishing…';
          const res = await api.createMovieReview(movie.id, {
            rating: reviewRatingDraft,
            author_name: authorInput.value.trim(),
            headline: headlineInput.value.trim(),
            body: bodyInput.value.trim(),
            contains_spoilers: spoilerCheckbox.checked,
          });
          if (res?.review) {
            movie.reviews = [res.review, ...(movie.reviews || [])];
          }
          if (res?.ai_auto_spoiler) {
            showToast('Published — plot spoilers were detected and automatically masked.');
          } else {
            showToast(`Published your review of "${movie.title}".`);
          }
          renderFilm();
        } catch (err) {
          alertBox.textContent = err.message || 'Unable to publish review.';
          alertBox.style.display = 'block';
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Publish Review';
        }
      },
    }, [
      el('h3', { className: 'composer-heading', text: 'Write a Review' }),
      alertBox,
      el('div', { className: 'composer-top-row' }, [
        el('div', { className: 'field-group' }, [
          el('span', { className: 'field-label', text: 'Your Rating' }),
          composerStars,
        ]),
        el('div', { className: 'field-group composer-author-field' }, [
          el('label', { className: 'field-label', for: 'review-author-input', text: state.user ? 'Signed in as' : 'Display Name' }),
          authorInput,
        ]),
      ]),
      el('div', { className: 'field-group' }, [
        el('label', { className: 'field-label', for: 'review-headline-input', text: 'Headline' }),
        headlineInput,
      ]),
      el('div', { className: 'field-group' }, [
        el('label', { className: 'field-label', for: 'review-body-input', text: 'Review' }),
        bodyInput,
      ]),
      el('div', { className: 'composer-foot-row' }, [
        el('label', { className: 'checkbox-row' }, [
          spoilerCheckbox,
          el('span', { text: 'Contains plot spoilers' }),
        ]),
        submitBtn,
      ]),
    ]);

    const reviewsFeedCol = el('div', { className: 'detail-reviews-list' });
    if (reviewsList.length === 0) {
      reviewsFeedCol.appendChild(
        el('div', { className: 'empty-box empty-box--subtle' }, [
          el('h3', { text: 'No reviews yet' }),
          el('p', { text: `Be the first to share a note on ${movie.title}.` }),
        ])
      );
    } else {
      for (const rev of reviewsList) {
        reviewsFeedCol.appendChild(buildDetailReviewItem(rev));
      }
    }

    const reviewsSection = el('section', { className: 'detail-reviews-section', 'aria-label': 'Member Reviews' }, [
      el('div', { className: 'section-header' }, [
        el('h2', {
          className: 'section-heading',
          text: `Member Reviews (${reviewsList.length})`,
        }),
      ]),
      el('div', { className: 'detail-reviews-grid' }, [
        composerForm,
        reviewsFeedCol,
      ]),
    ]);

    // --- Live Film Brief (Google Search Grounding) & Watch-Fit (Decision 1) ---
    const briefBodySlot = el('div', { className: 'intel-body' });
    const briefActionBtn = el('button', {
      type: 'button',
      className: 'btn btn--outline btn--sm',
      text: liveBriefState.data ? 'Refresh Brief' : 'Check Streaming & Awards',
      disabled: liveBriefState.loading,
      onClick: async () => {
        const shouldRefresh = Boolean(liveBriefState.data);
        liveBriefState = { loading: true, data: liveBriefState.data, error: null };
        renderIntelPanels();
        try {
          const data = await api.getLiveFilmBrief(movie.id, shouldRefresh);
          liveBriefState = { loading: false, data, error: null };
        } catch (err) {
          liveBriefState = {
            loading: false,
            data: liveBriefState.data,
            error: err.message || 'Unable to load Live Film Brief.',
          };
        }
        renderIntelPanels();
      },
    });

    const fitBodySlot = el('div', { className: 'intel-body' });
    const fitActionBtn = el('button', {
      type: 'button',
      className: 'btn btn--primary btn--sm',
      text: watchFitState.data ? 'Recalculate Fit' : 'Score Watch-Fit',
      disabled: watchFitState.loading,
      onClick: async () => {
        watchFitState = { loading: true, data: watchFitState.data, error: null };
        renderIntelPanels();
        try {
          const guestRatings = state.user
            ? []
            : Object.values(state.guestRatings)
                .filter((entry) => entry?.movie && Number(entry.movie_id) !== Number(movie.id))
                .slice(0, 20)
                .map((entry) => ({
                  title: entry.movie.title,
                  director: entry.movie.director || '',
                  release_year: Number(entry.movie.release_year) || 0,
                  rating: Number(entry.rating) || 3,
                  genres: (entry.movie.genres || []).map((g) => g.name || String(g)),
                }));
          const data = await api.scoreWatchFit(movie.id, guestRatings);
          watchFitState = { loading: false, data, error: null };
        } catch (err) {
          watchFitState = {
            loading: false,
            data: watchFitState.data,
            error: err.message || 'Unable to calculate Watch-Fit score.',
          };
        }
        renderIntelPanels();
      },
    });

    function renderIntelPanels() {
      // Live Film Brief body
      clear(briefBodySlot);
      briefActionBtn.disabled = liveBriefState.loading;
      briefActionBtn.textContent = liveBriefState.loading
        ? 'Searching live web…'
        : liveBriefState.data
          ? 'Refresh Brief'
          : 'Check Streaming & Awards';

      if (liveBriefState.error) {
        briefBodySlot.appendChild(
          el('div', { className: 'alert alert--error', role: 'alert', text: liveBriefState.error })
        );
      }

      if (liveBriefState.loading && !liveBriefState.data) {
        briefBodySlot.appendChild(
          el('p', { className: 'intel-placeholder', text: `Verifying streaming platforms, awards, and critical reception for ${movie.title}…` })
        );
      } else if (liveBriefState.data) {
        const paragraphs = String(liveBriefState.data.brief_text || '')
          .split(/\n+/)
          .map((p) => p.trim())
          .filter(Boolean);
        briefBodySlot.appendChild(
          el('div', { className: 'intel-prose' }, paragraphs.map((p) => el('p', { text: p })))
        );
        briefBodySlot.appendChild(
          el('div', { className: 'intel-meta-line' }, [
            el('span', { text: liveBriefState.data.cached ? 'Cached archive brief' : 'Freshly grounded' }),
            el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }),
            el('span', { className: 'mono', text: `Updated ${formatDateShort(liveBriefState.data.updated_at)}` }),
          ])
        );
        if (Array.isArray(liveBriefState.data.sources) && liveBriefState.data.sources.length > 0) {
          briefBodySlot.appendChild(
            el('div', { className: 'intel-sources' }, [
              el('span', { className: 'intel-sources-label', text: 'Verified Sources' }),
              ...liveBriefState.data.sources.map((src) =>
                el('a', {
                  href: src.uri,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  className: 'chat-source-link',
                  text: src.title || src.uri,
                })
              ),
            ])
          );
        }
      } else if (!liveBriefState.error) {
        briefBodySlot.appendChild(
          el('p', {
            className: 'intel-placeholder',
            text: 'Fetch live streaming availability, festival and Academy recognition, and current critical consensus grounded via Google Search.',
          })
        );
      }

      // Personalized Watch-Fit body
      clear(fitBodySlot);
      fitActionBtn.disabled = watchFitState.loading;
      fitActionBtn.textContent = watchFitState.loading
        ? 'Calibrating…'
        : watchFitState.data
          ? 'Recalculate Fit'
          : 'Score Watch-Fit';

      if (watchFitState.error) {
        fitBodySlot.appendChild(
          el('div', { className: 'alert alert--error', role: 'alert', text: watchFitState.error })
        );
      }

      if (watchFitState.loading && !watchFitState.data) {
        fitBodySlot.appendChild(
          el('p', { className: 'intel-placeholder', text: 'Running calibrated taste alignment against your viewing ledger…' })
        );
      } else if (watchFitState.data) {
        const wf = watchFitState.data;
        const pct = Math.round((Number(wf.recommend_prob) || 0) * 100);
        const alignPct = Math.round(
          ((Number(wf.taste_alignment_score) || 0) / Math.max(1, Number(wf.taste_alignment_max) || 4)) * 100
        );
        const barFill = el('div', { className: 'watchfit-bar-fill' });
        barFill.style.width = `${Math.max(4, Math.min(100, alignPct))}%`;

        fitBodySlot.append(
          el('div', { className: 'watchfit-grid' }, [
            el('div', { className: 'watchfit-stat' }, [
              el('span', { className: 'watchfit-label', text: 'Watch Probability' }),
              el('span', { className: 'watchfit-value mono', text: `${pct}%` }),
            ]),
            el('div', { className: 'watchfit-stat' }, [
              el('span', { className: 'watchfit-label', text: 'Viewing Occasion' }),
              el('span', { className: 'watchfit-occasion', text: wf.watch_occasion_label }),
            ]),
            el('div', { className: 'watchfit-stat' }, [
              el('span', { className: 'watchfit-label', text: 'Taste Alignment' }),
              el('span', {
                className: 'watchfit-value mono',
                text: `${Number(wf.taste_alignment_score).toFixed(1)} / ${wf.taste_alignment_max}`,
              }),
            ]),
          ]),
          el('div', { className: 'watchfit-bar-track' }, [barFill]),
          el('p', { className: 'watchfit-summary', text: wf.taste_alignment_label }),
          el('div', { className: 'intel-meta-line' }, [
            el('span', {
              text:
                wf.rated_sample_count > 0
                  ? `Calibrated from ${wf.rated_sample_count} rated ${wf.rated_sample_count === 1 ? 'film' : 'films'}`
                  : 'Rate a few films for stronger personal calibration',
            }),
          ])
        );
      } else if (!watchFitState.error) {
        const localCount = state.user
          ? Number(state.user.ratings_count) || 0
          : Object.keys(state.guestRatings).length;
        fitBodySlot.appendChild(
          el('p', {
            className: 'intel-placeholder',
            text:
              localCount > 0
                ? `Run a calibrated watch-fit check against your ${localCount} rated ${localCount === 1 ? 'film' : 'films'} to gauge probability, mood occasion, and taste alignment.`
                : 'Score how well this film aligns with your cinema profile. Rate a few films first for a sharper personal fit.',
          })
        );
      }
    }

    renderIntelPanels();

    const intelSection = el('section', { className: 'detail-intel-grid', 'aria-label': 'Film Intelligence' }, [
      el('div', { className: 'intel-panel' }, [
        el('div', { className: 'intel-panel-head' }, [
          el('div', {}, [
            el('span', { className: 'intel-eyebrow', text: 'Google Search Grounded' }),
            el('h2', { className: 'intel-title', text: 'Live Film Brief' }),
          ]),
          briefActionBtn,
        ]),
        briefBodySlot,
      ]),
      el('div', { className: 'intel-panel' }, [
        el('div', { className: 'intel-panel-head' }, [
          el('div', {}, [
            el('span', { className: 'intel-eyebrow', text: 'Calibrated Decision Rubric' }),
            el('h2', { className: 'intel-title', text: 'Watch-Fit Score' }),
          ]),
          fitActionBtn,
        ]),
        fitBodySlot,
      ]),
    ]);

    shell.append(
      breadcrumb,
      el('div', { className: 'detail-slab' }, [
        el('div', { className: 'detail-layout' }, [posterCol, mainCol]),
      ]),
      intelSection,
      reviewsSection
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
              el('p', { className: 'film-card-sub film-card-sub--stacked' }, [
                el('span', { className: 'film-card-director', text: rel.director }),
                el('span', { className: 'film-card-meta-row' }, [
                  el('span', { className: 'mono nowrap', text: String(rel.release_year) }),
                  rel.vote_avg ? el('span', { className: 'middot', 'aria-hidden': 'true', text: '·' }) : null,
                  rel.vote_avg ? el('span', { className: 'score-inline mono nowrap', text: `★ ${Number(rel.vote_avg).toFixed(1)}` }) : null,
                ]),
              ]),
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
