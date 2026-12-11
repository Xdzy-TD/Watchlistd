/**
 * Curatorial Administrator Console (Restricted to role === 'admin', e.g. admin@adtu)
 * 4 Tabs: Overview · Catalogue Management (CRUD) · Members & Ratings · Security & Access
 */
import { api } from '../api.js';
import { clear, el, formatDateShort, showToast } from '../dom.js';
import { setAuthSession, state } from '../state.js';

const MOTIF_CHOICES = [
  'monolith', 'accretion', 'labyrinth', 'staircase', 'lighthouse', 'eclipse',
  'crimson_corridor', 'desert_horizon', 'totem', 'cathedral', 'ocean_abyss',
  'metropolis', 'cinema_eye', 'pendulum', 'alpine_facade', 'bamboo_mist',
  'rose_shadow', 'chessboard', 'hourglass', 'train_bridge', 'mirror_portal',
  'volcano_ash', 'venetian_arch', 'orbit_station', 'neon_rain', 'violin_bow',
  'crown_obsidian', 'island_fog', 'prism_refraction', 'theatre_curtain',
  'snow_pine', 'harbor_crane', 'spiral_shell', 'golden_ratio', 'celestial_map',
];

export function mountAdminView(root, navigate) {
  clear(root);

  const container = el('div', { className: 'container' });
  root.appendChild(container);

  let status = { initialized: true, isAdmin: false, username: null };
  let activeTab = 'overview';
  let overviewData = null;
  let catalogSearch = '';
  let catalogMovies = [];
  let editingMovie = null;
  let usersList = [];
  let ratingsList = [];
  let gatewayError = null;

  async function refreshStatus() {
    clear(container);
    container.appendChild(
      el('div', { className: 'empty-box', style: 'margin-top:2rem' }, [
        el('p', { text: 'Verifying administrator privileges…' }),
      ])
    );
    try {
      status = await api.adminStatus();
      if (status.isAdmin) {
        await loadDashboardData();
      } else {
        renderGateway();
      }
    } catch (err) {
      gatewayError = err.message || 'Unable to contact administrator gateway.';
      renderGateway();
    }
  }

  function renderGateway() {
    clear(container);
    const isBootstrap = !status.initialized;
    const shell = el('section', { className: 'auth-shell', 'aria-labelledby': 'admin-gate-heading' });

    shell.append(
      el('div', { className: 'kicker', text: 'RESTRICTED ARCHIVE GOVERNANCE' }),
      el('h1', {
        id: 'admin-gate-heading',
        className: 'display-title',
        style: 'font-size:2.2rem; margin:0.4rem 0 0.65rem',
        text: isBootstrap ? 'Establish Administrator Account' : 'Administrator Console',
      }),
      el('p', {
        style: 'color:var(--text-secondary); margin:0 0 1.4rem; font-size:0.9rem',
        text: isBootstrap
          ? 'No administrator has been configured in this database yet. Claim the archive curator account (e.g. admin@adtu) with a strong password.'
          : 'Sign in with your archive administrator credentials (for example, admin@adtu) to manage films, member records, and security settings.',
      })
    );

    if (gatewayError) {
      shell.appendChild(el('div', { className: 'alert alert--error', role: 'alert', text: gatewayError }));
    }

    const userInput = el('input', {
      id: 'admin-username',
      type: 'text',
      className: 'field-input',
      required: true,
      value: 'admin@adtu',
      autocomplete: 'username',
      placeholder: 'admin@adtu',
    });
    const passInput = el('input', {
      id: 'admin-password',
      type: 'password',
      className: 'field-input',
      required: true,
      autocomplete: isBootstrap ? 'new-password' : 'current-password',
      placeholder: isBootstrap ? 'Choose password (8+ chars)' : 'Enter administrator password',
    });
    const submitBtn = el('button', {
      type: 'submit',
      className: 'btn btn--primary',
      text: isBootstrap ? 'Claim Administrator Access' : 'Sign In to Admin Console',
    });

    const form = el('form', {
      className: 'form-stack',
      onSubmit: async (e) => {
        e.preventDefault();
        gatewayError = null;
        submitBtn.disabled = true;
        try {
          const res = isBootstrap
            ? await api.adminBootstrap(userInput.value.trim(), passInput.value)
            : await api.adminLogin(userInput.value.trim(), passInput.value);
          setAuthSession({ user: res.user, csrfToken: res.csrfToken, sessionToken: res.sessionToken });
          status = { initialized: true, isAdmin: true, username: res.user.email };
          showToast(`Administrator session active (${res.user.email}).`);
          await loadDashboardData();
        } catch (err) {
          gatewayError = err.message || 'Administrator authentication failed.';
          renderGateway();
        } finally {
          submitBtn.disabled = false;
        }
      },
    }, [
      el('div', { className: 'field-group' }, [
        el('label', { className: 'field-label', for: 'admin-username', text: 'Administrator Username' }),
        userInput,
      ]),
      el('div', { className: 'field-group' }, [
        el('label', { className: 'field-label', for: 'admin-password', text: 'Password' }),
        passInput,
      ]),
      submitBtn,
    ]);

    shell.appendChild(form);
    container.appendChild(shell);
  }

  async function loadDashboardData() {
    try {
      const [ov, mov, usr, rat] = await Promise.all([
        api.adminOverview(),
        api.listMovies({ q: catalogSearch, sort: 'title', page: 1 }),
        api.adminUsers(),
        api.adminRatings(),
      ]);
      overviewData = ov;
      catalogMovies = mov.movies || [];
      usersList = usr.users || [];
      ratingsList = rat.ratings || [];
      renderDashboard();
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        status.isAdmin = false;
        gatewayError = err.message;
        renderGateway();
        return;
      }
      showToast(err.message || 'Failed to load admin console.', 'error');
    }
  }

  function renderDashboard() {
    clear(container);

    const header = el('header', { className: 'page-header', style: 'display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-end; gap:1rem' }, [
      el('div', {}, [
        el('div', { className: 'kicker', text: `CURATORIAL ADMINISTRATION · ${status.username || 'ADMIN'}` }),
        el('h1', { className: 'display-title', style: 'font-size: clamp(2rem, 3.8vw, 3rem); margin-top: 0.4rem', text: 'Archive Control Room' }),
      ]),
      el('div', { style: 'display:flex; gap:0.75rem' }, [
        el('button', { type: 'button', className: 'btn btn--outline btn--sm', text: 'Refresh Data', onClick: loadDashboardData }),
        el('button', {
          type: 'button',
          className: 'btn btn--danger btn--sm',
          text: 'End Admin Session',
          onClick: async () => {
            try {
              await api.adminLogout();
            } finally {
              setAuthSession({ user: null, csrfToken: null, sessionToken: null });
              status.isAdmin = false;
              showToast('Administrator session closed.');
              renderGateway();
            }
          },
        }),
      ]),
    ]);

    const tabs = el('div', { className: 'tab-strip', role: 'tablist', 'aria-label': 'Admin sections' }, [
      ['overview', 'Overview'],
      ['catalogue', 'Catalogue Management'],
      ['members', 'Members & Ratings'],
      ['security', 'Security & Access'],
    ].map(([id, label]) =>
      el('button', {
        type: 'button',
        role: 'tab',
        'aria-selected': String(activeTab === id),
        className: `tab-btn${activeTab === id ? ' is-active' : ''}`,
        text: label,
        onClick: () => {
          activeTab = id;
          renderDashboard();
        },
      })
    ));

    const panel = el('div', {});
    container.append(header, tabs, panel);

    if (activeTab === 'overview') renderOverviewTab(panel);
    else if (activeTab === 'catalogue') renderCatalogueTab(panel);
    else if (activeTab === 'members') renderMembersTab(panel);
    else renderSecurityTab(panel);
  }

  function renderOverviewTab(panel) {
    const m = overviewData?.metrics || {};
    const kpiGrid = el('div', { className: 'bst-panel' }, [
      el('div', { className: 'bst-metrics-row', style: 'border-bottom:none; padding-bottom:0; margin-bottom:0' }, [
        el('div', {}, [el('div', { className: 'kicker', text: 'FILMS' }), el('div', { className: 'metric-value mono', text: String(m.moviesCount ?? 0) })]),
        el('div', {}, [el('div', { className: 'kicker', text: 'DIRECTORS' }), el('div', { className: 'metric-value mono', text: String(m.directorsCount ?? 0) })]),
        el('div', {}, [el('div', { className: 'kicker', text: 'GENRES' }), el('div', { className: 'metric-value mono', text: String(m.genresCount ?? 0) })]),
        el('div', {}, [el('div', { className: 'kicker', text: 'ACCOUNTS' }), el('div', { className: 'metric-value mono', text: String(m.usersCount ?? 0) })]),
        el('div', {}, [el('div', { className: 'kicker', text: 'RATINGS' }), el('div', { className: 'metric-value mono', text: String(m.ratingsCount ?? 0) })]),
        el('div', {}, [el('div', { className: 'kicker', text: 'CONCIERGE LOGS' }), el('div', { className: 'metric-value mono', text: String(m.chatMessagesCount ?? 0) })]),
      ]),
    ]);

    const genreRows = el('tbody');
    for (const g of overviewData?.genreBreakdown || []) {
      genreRows.appendChild(el('tr', {}, [
        el('td', { text: g.name }),
        el('td', { className: 'mono', text: String(g.count) }),
      ]));
    }

    const recentRows = el('tbody');
    for (const r of overviewData?.recentRatings || []) {
      recentRows.appendChild(el('tr', {}, [
        el('td', { text: `${r.movie_title} (${r.movie_year})` }),
        el('td', { text: r.user_email }),
        el('td', { className: 'mono', text: `${r.rating} / 5` }),
        el('td', { className: 'mono', text: formatDateShort(r.rated_at) }),
      ]));
    }

    panel.append(
      kpiGrid,
      el('div', { className: 'admin-grid-2' }, [
        el('div', {}, [
          el('div', { className: 'kicker', style: 'margin-bottom:0.75rem', text: 'GENRE DISTRIBUTION' }),
          el('div', { className: 'ledger-table-wrap' }, [
            el('table', { className: 'ledger-table' }, [
              el('thead', {}, [el('tr', {}, [el('th', { text: 'Genre' }), el('th', { text: 'Works' })])]),
              genreRows,
            ]),
          ]),
        ]),
        el('div', {}, [
          el('div', { className: 'kicker', style: 'margin-bottom:0.75rem', text: 'RECENT MEMBER RATINGS' }),
          (overviewData?.recentRatings || []).length === 0
            ? el('div', { className: 'empty-box' }, [el('p', { text: 'No member ratings recorded yet.' })])
            : el('div', { className: 'ledger-table-wrap' }, [
                el('table', { className: 'ledger-table' }, [
                  el('thead', {}, [el('tr', {}, [el('th', { text: 'Film' }), el('th', { text: 'Member' }), el('th', { text: 'Stars' }), el('th', { text: 'Date' })])]),
                  recentRows,
                ]),
              ]),
        ]),
      ])
    );
  }

  function renderCatalogueTab(panel) {
    const allGenres = overviewData?.genres || state.genres || [];
    const cur = editingMovie || {
      title: '', director: '', release_year: 2024, runtime_min: 115, country: 'France',
      overview: '', vote_avg: 8.2, vote_count: 1500, popularity: 45, motif: 'monolith',
      palette: ['#0F172A', '#1E3A5F', '#D9B474'], visual_note: '', poster_path: '', genreIds: [1],
    };

    const titleIn = el('input', { type: 'text', className: 'field-input', required: true, value: cur.title, placeholder: 'Film title' });
    const dirIn = el('input', { type: 'text', className: 'field-input', required: true, value: cur.director, placeholder: 'Director full name' });
    const yearIn = el('input', { type: 'number', className: 'field-input', required: true, min: '1888', max: '2035', value: String(cur.release_year) });
    const runIn = el('input', { type: 'number', className: 'field-input', required: true, min: '1', max: '999', value: String(cur.runtime_min) });
    const countryIn = el('input', { type: 'text', className: 'field-input', required: true, value: cur.country });
    const voteIn = el('input', { type: 'number', step: '0.1', min: '0', max: '10', className: 'field-input', required: true, value: String(cur.vote_avg) });
    const motifSelect = el('select', { className: 'field-select' }, MOTIF_CHOICES.map((m) => {
      const o = el('option', { value: m, text: m });
      if (cur.motif === m) o.selected = true;
      return o;
    }));
    const overviewIn = el('textarea', { className: 'field-textarea', required: true, placeholder: 'Editorial synopsis…' });
    overviewIn.value = cur.overview || '';

    const selectedGenres = new Set(cur.genreIds || []);
    const genreBox = el('div', { className: 'genre-checkboxes' }, allGenres.map((g) => {
      const cb = el('input', { type: 'checkbox', checked: selectedGenres.has(g.id) });
      cb.addEventListener('change', () => {
        if (cb.checked) selectedGenres.add(g.id);
        else selectedGenres.delete(g.id);
      });
      return el('label', { className: 'genre-checkbox-item' }, [cb, el('span', { text: g.name })]);
    }));

    const form = el('form', {
      className: 'admin-panel-box form-stack',
      onSubmit: async (e) => {
        e.preventDefault();
        const gIds = Array.from(selectedGenres);
        if (gIds.length === 0) {
          showToast('Select at least one genre.', 'error');
          return;
        }
        const payload = {
          title: titleIn.value.trim(),
          director: dirIn.value.trim(),
          release_year: Number(yearIn.value),
          runtime_min: Number(runIn.value),
          country: countryIn.value.trim(),
          overview: overviewIn.value.trim(),
          vote_avg: Number(voteIn.value),
          vote_count: Number(cur.vote_count || 1200),
          popularity: Number(cur.popularity || 40),
          motif: motifSelect.value,
          palette: cur.palette || ['#0F172A', '#1E3A5F', '#D9B474'],
          visual_note: cur.visual_note || `Archival accession: ${titleIn.value.trim()}`,
          poster_path: cur.poster_path || null,
          genreIds: gIds,
        };
        try {
          if (editingMovie) {
            await api.adminUpdateMovie(editingMovie.id, payload);
            showToast(`Updated "${payload.title}".`);
          } else {
            await api.adminCreateMovie(payload);
            showToast(`Added "${payload.title}" to the archive.`);
          }
          editingMovie = null;
          await loadDashboardData();
        } catch (err) {
          showToast(err.message || 'Unable to save film accession.', 'error');
        }
      },
    }, [
      el('div', { className: 'kicker', text: editingMovie ? `EDITING ACCESSION #${editingMovie.id}` : 'NEW FILM ACCESSION' }),
      el('div', { className: 'field-group' }, [el('label', { className: 'field-label', text: 'Title' }), titleIn]),
      el('div', { className: 'field-group' }, [el('label', { className: 'field-label', text: 'Director' }), dirIn]),
      el('div', { style: 'display:grid; grid-template-columns:1fr 1fr 1fr; gap:0.75rem' }, [
        el('div', { className: 'field-group' }, [el('label', { className: 'field-label', text: 'Year' }), yearIn]),
        el('div', { className: 'field-group' }, [el('label', { className: 'field-label', text: 'Runtime (m)' }), runIn]),
        el('div', { className: 'field-group' }, [el('label', { className: 'field-label', text: 'Rating' }), voteIn]),
      ]),
      el('div', { style: 'display:grid; grid-template-columns:1fr 1fr; gap:0.75rem' }, [
        el('div', { className: 'field-group' }, [el('label', { className: 'field-label', text: 'Country' }), countryIn]),
        el('div', { className: 'field-group' }, [el('label', { className: 'field-label', text: 'Poster Motif' }), motifSelect]),
      ]),
      el('div', { className: 'field-group' }, [el('label', { className: 'field-label', text: 'Genres' }), genreBox]),
      el('div', { className: 'field-group' }, [el('label', { className: 'field-label', text: 'Editorial Synopsis' }), overviewIn]),
      el('div', { style: 'display:flex; gap:0.75rem' }, [
        el('button', { type: 'submit', className: 'btn btn--primary', text: editingMovie ? 'Save Changes' : 'Add Film to Archive' }),
        editingMovie
          ? el('button', { type: 'button', className: 'btn btn--outline', text: 'Cancel Edit', onClick: () => { editingMovie = null; renderDashboard(); } })
          : null,
      ]),
    ]);

    const searchIn = el('input', {
      type: 'search',
      className: 'field-input',
      value: catalogSearch,
      placeholder: 'Filter archive rows by title or director…',
      'aria-label': 'Filter catalogue rows',
    });
    const searchForm = el('form', {
      style: 'display:flex; gap:0.65rem; margin-bottom:1rem',
      onSubmit: async (e) => {
        e.preventDefault();
        catalogSearch = searchIn.value.trim();
        await loadDashboardData();
      },
    }, [
      searchIn,
      el('button', { type: 'submit', className: 'btn btn--outline btn--sm', text: 'Filter' }),
    ]);

    const tbody = el('tbody');
    for (const film of catalogMovies) {
      tbody.appendChild(el('tr', {}, [
        el('td', {}, [
          el('div', { className: 'ledger-film-title', style: 'font-size:1.05rem', text: film.title }),
          el('div', { style: 'font-size:0.78rem; color:var(--text-muted)', text: `${film.director} · ${film.release_year}` }),
        ]),
        el('td', { className: 'mono', text: Number(film.vote_avg).toFixed(1) }),
        el('td', { style: 'white-space:nowrap' }, [
          el('button', {
            type: 'button',
            className: 'btn btn--outline btn--sm',
            style: 'margin-right:0.45rem',
            text: 'Edit',
            onClick: () => {
              editingMovie = film;
              renderDashboard();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn--danger btn--sm',
            'aria-label': `Delete ${film.title}`,
            text: 'Delete',
            onClick: async () => {
              try {
                await api.adminDeleteMovie(film.id);
                showToast(`Removed "${film.title}" from the archive.`);
                await loadDashboardData();
              } catch (err) {
                showToast(err.message || 'Unable to delete film.', 'error');
              }
            },
          }),
        ]),
      ]));
    }

    const listCol = el('div', {}, [
      searchForm,
      el('div', { className: 'ledger-table-wrap' }, [
        el('table', { className: 'ledger-table' }, [
          el('thead', {}, [el('tr', {}, [el('th', { text: 'Film Accession' }), el('th', { text: 'Score' }), el('th', { text: 'Actions' })])]),
          tbody,
        ]),
      ]),
    ]);

    panel.appendChild(el('div', { className: 'admin-grid-2' }, [listCol, form]));
  }

  function renderMembersTab(panel) {
    const userBody = el('tbody');
    for (const u of usersList) {
      userBody.appendChild(el('tr', {}, [
        el('td', {}, [
          el('div', { text: u.display_name }),
          el('div', { className: 'mono', style: 'font-size:0.74rem; color:var(--text-muted)', text: u.email }),
        ]),
        el('td', { className: 'mono', text: u.role }),
        el('td', { className: 'mono', text: String(u.ratings_count ?? 0) }),
        el('td', {}, [
          u.role === 'admin'
            ? el('span', { className: 'kicker', text: 'PROTECTED' })
            : el('button', {
                type: 'button',
                className: 'btn btn--danger btn--sm',
                text: 'Remove',
                onClick: async () => {
                  try {
                    await api.adminDeleteUser(u.id);
                    showToast(`Removed account ${u.email}.`);
                    await loadDashboardData();
                  } catch (err) {
                    showToast(err.message, 'error');
                  }
                },
              }),
        ]),
      ]));
    }

    const ratBody = el('tbody');
    for (const r of ratingsList) {
      ratBody.appendChild(el('tr', {}, [
        el('td', { text: `${r.movie_title} (${r.movie_year})` }),
        el('td', { text: r.user_email }),
        el('td', { className: 'mono', text: `${r.rating} / 5` }),
        el('td', {}, [
          el('button', {
            type: 'button',
            className: 'btn btn--danger btn--sm',
            text: 'Delete',
            onClick: async () => {
              try {
                await api.adminDeleteRating(r.user_id, r.movie_id);
                showToast('Rating removed.');
                await loadDashboardData();
              } catch (err) {
                showToast(err.message, 'error');
              }
            },
          }),
        ]),
      ]));
    }

    panel.appendChild(
      el('div', { className: 'admin-grid-2' }, [
        el('div', {}, [
          el('div', { className: 'kicker', style: 'margin-bottom:0.75rem', text: `REGISTERED ACCOUNTS (${usersList.length})` }),
          el('div', { className: 'ledger-table-wrap' }, [
            el('table', { className: 'ledger-table' }, [
              el('thead', {}, [el('tr', {}, [el('th', { text: 'Account' }), el('th', { text: 'Role' }), el('th', { text: 'Ratings' }), el('th', { text: 'Action' })])]),
              userBody,
            ]),
          ]),
        ]),
        el('div', {}, [
          el('div', { className: 'kicker', style: 'margin-bottom:0.75rem', text: `RATINGS MODERATION (${ratingsList.length})` }),
          ratingsList.length === 0
            ? el('div', { className: 'empty-box' }, [el('p', { text: 'No member ratings to moderate.' })])
            : el('div', { className: 'ledger-table-wrap' }, [
                el('table', { className: 'ledger-table' }, [
                  el('thead', {}, [el('tr', {}, [el('th', { text: 'Film' }), el('th', { text: 'Member' }), el('th', { text: 'Stars' }), el('th', { text: 'Action' })])]),
                  ratBody,
                ]),
              ]),
        ]),
      ])
    );
  }

  function renderSecurityTab(panel) {
    const curIn = el('input', { id: 'sec-cur', type: 'password', className: 'field-input', required: true, autocomplete: 'current-password' });
    const newIn = el('input', { id: 'sec-new', type: 'password', className: 'field-input', required: true, minlength: '8', autocomplete: 'new-password' });
    const confirmIn = el('input', { id: 'sec-confirm', type: 'password', className: 'field-input', required: true, minlength: '8', autocomplete: 'new-password' });
    const alertSlot = el('div');

    const form = el('form', {
      className: 'admin-panel-box form-stack',
      style: 'max-width:520px',
      onSubmit: async (e) => {
        e.preventDefault();
        clear(alertSlot);
        if (newIn.value !== confirmIn.value) {
          alertSlot.appendChild(el('div', { className: 'alert alert--error', text: 'New password confirmation does not match.' }));
          return;
        }
        try {
          const res = await api.adminChangePassword(curIn.value, newIn.value);
          setAuthSession({ user: state.user, csrfToken: res.csrfToken, sessionToken: res.sessionToken });
          curIn.value = '';
          newIn.value = '';
          confirmIn.value = '';
          alertSlot.appendChild(el('div', { className: 'alert alert--success', text: res.message }));
          showToast('Administrator password rotated.');
        } catch (err) {
          alertSlot.appendChild(el('div', { className: 'alert alert--error', text: err.message }));
        }
      },
    }, [
      el('div', { className: 'kicker', text: 'CREDENTIAL ROTATION' }),
      el('h2', { className: 'display-title', style: 'font-size:1.75rem', text: 'Rotate Administrator Password' }),
      el('p', { style: 'color:var(--text-secondary); margin:0; font-size:0.88rem', text: 'Updating your password stores a fresh salted hash and revokes all prior administrator sessions.' }),
      alertSlot,
      el('div', { className: 'field-group' }, [el('label', { className: 'field-label', for: 'sec-cur', text: 'Current Password' }), curIn]),
      el('div', { className: 'field-group' }, [el('label', { className: 'field-label', for: 'sec-new', text: 'New Password (8+ chars)' }), newIn]),
      el('div', { className: 'field-group' }, [el('label', { className: 'field-label', for: 'sec-confirm', text: 'Confirm New Password' }), confirmIn]),
      el('button', { type: 'submit', className: 'btn btn--primary', text: 'Update Administrator Password' }),
    ]);

    panel.appendChild(form);
  }

  refreshStatus();
}
