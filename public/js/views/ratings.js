/**
 * Minimalist Personal Ratings View & Account Data Controls
 */
import { api } from '../api.js';
import { clear, createStarRatingControl, el, formatDateShort, showToast } from '../dom.js';
import { removeGuestRating, saveGuestRating, setAuthSession, state } from '../state.js';

export function mountRatingsView(root, navigate) {
  clear(root);

  const container = el('div', { className: 'container' });
  const header = el('header', { className: 'page-header' }, [
    el('h1', { text: 'My Ratings' }),
    el('p', { className: 'page-epigraph' }, [
      el('span', { text: '“Once you’ve met someone, you never really forget them.”' }),
      el('span', { className: 'page-epigraph-credit', text: '— Spirited Away' }),
    ]),
  ]);

  const body = el('div', {});
  container.append(header, body);
  root.appendChild(container);

  async function loadRatings() {
    clear(body);
    let entries = [];
    try {
      if (state.user) {
        const res = await api.getMyRatings();
        entries = res.ratings || [];
      } else {
        entries = Object.values(state.guestRatings).sort(
          (a, b) => new Date(b.rated_at).getTime() - new Date(a.rated_at).getTime()
        );
      }
    } catch (err) {
      showToast(err.message || 'Unable to load your ratings.', 'error');
      body.appendChild(
        el('div', { className: 'empty-box' }, [
          el('h2', { text: 'Unable to load your ratings.' }),
          el('p', { text: err.message }),
        ])
      );
      return;
    }

    if (entries.length === 0) {
      body.appendChild(
        el('div', { className: 'empty-box' }, [
          el('p', { className: 'empty-quote', text: '“Whatever you end up doing, love it.”' }),
          el('p', { text: 'You haven’t rated any films yet. Open a film to leave your first rating.' }),
          el('button', {
            type: 'button',
            className: 'btn btn--primary btn--sm',
            text: 'Browse films',
            onClick: () => navigate('#/'),
          }),
        ])
      );
    } else {
      const tbody = el('tbody');
      for (const entry of entries) {
        const film = entry.movie;
        const stars = createStarRatingControl({
          filmTitle: film.title,
          currentRating: entry.rating,
          onSelect: async (nextStars) => {
            try {
              if (state.user) {
                await api.saveRating(film.id, nextStars);
              } else {
                saveGuestRating(film, nextStars);
              }
              showToast(`Updated "${film.title}" to ${nextStars}/5.`);
              loadRatings();
            } catch (err) {
              showToast(err.message || 'Failed to update rating.', 'error');
            }
          },
        });

        const delBtn = el('button', {
          type: 'button',
          className: 'btn btn--ghost btn--sm',
          'aria-label': `Delete rating for ${film.title}`,
          text: 'Remove',
          onClick: async () => {
            try {
              if (state.user) {
                await api.deleteRating(film.id);
              } else {
                removeGuestRating(film.id);
              }
              showToast(`Removed rating for "${film.title}".`);
              loadRatings();
            } catch (err) {
              showToast(err.message || 'Unable to remove rating.', 'error');
            }
          },
        });

        tbody.appendChild(
          el('tr', {}, [
            el('td', {}, [
              el('button', {
                type: 'button',
                className: 'ledger-film-title',
                text: film.title,
                onClick: () => navigate(`#/film/${film.id}`),
              }),
              el('div', { style: 'font-size:0.8rem; color:var(--text-muted)', text: film.director }),
            ]),
            el('td', { className: 'mono', text: String(film.release_year) }),
            el('td', {}, [stars]),
            el('td', { className: 'mono', text: formatDateShort(entry.rated_at) }),
            el('td', {}, [delBtn]),
          ])
        );
      }

      const table = el('div', { className: 'ledger-table-wrap' }, [
        el('table', { className: 'ledger-table' }, [
          el('thead', {}, [
            el('tr', {}, [
              el('th', { text: 'Film' }),
              el('th', { text: 'Year' }),
              el('th', { text: 'Rating' }),
              el('th', { text: 'Date' }),
              el('th', { text: '' }),
            ]),
          ]),
          tbody,
        ]),
      ]);
      body.appendChild(table);
    }

    // Quiet Account Controls
    const controls = el('section', { className: 'quiet-panel' });
    if (state.user) {
      const confirmInput = el('input', {
        type: 'text',
        className: 'field-input',
        placeholder: 'Type DELETE to erase account',
        'aria-label': 'Type DELETE to confirm account erasure',
        style: 'max-width:240px',
      });
      controls.append(
        el('p', {
          style: 'color:var(--text-secondary); margin:0 0 1rem; font-size:0.86rem',
          text: `Signed in as ${state.user.display_name}. Export your ratings or erase your account anytime.`,
        }),
        el('div', { style: 'display:flex; flex-wrap:wrap; gap:0.75rem; align-items:center' }, [
          el('a', {
            href: '/api/export',
            download: 'watchlistd-personal-data.json',
            className: 'btn btn--outline btn--sm',
            text: 'Export JSON',
          }),
          confirmInput,
          el('button', {
            type: 'button',
            className: 'btn btn--danger btn--sm',
            text: 'Delete Account',
            onClick: async () => {
              if (confirmInput.value.trim() !== 'DELETE') {
                showToast('Type DELETE to confirm account removal.', 'error');
                return;
              }
              try {
                await api.deleteAccount('DELETE');
                setAuthSession({ user: null, csrfToken: null, sessionToken: null });
                showToast('Account deleted.');
                navigate('#/');
              } catch (err) {
                showToast(err.message || 'Unable to delete account.', 'error');
              }
            },
          }),
        ])
      );
    } else {
      controls.append(
        el('p', {
          style: 'color:var(--text-secondary); margin:0 0 1rem; font-size:0.86rem',
          text: 'Sign in to keep your ratings saved across devices.',
        }),
        el('button', {
          type: 'button',
          className: 'btn btn--outline btn--sm',
          text: 'Sign In',
          onClick: () => navigate('#/auth'),
        })
      );
    }
    body.appendChild(controls);
  }

  loadRatings();
}
