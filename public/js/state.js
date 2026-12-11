/**
 * Central Lightweight Observable State Store (Pure Vanilla JS)
 */

const GUEST_RATINGS_KEY = 'watchlistd_guest_ratings_v1';
const THEME_KEY = 'watchlistd_theme_v1';
const SESSION_TOKEN_KEY = 'watchlistd_session_token_v1';

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export const state = {
  theme: (() => {
    try {
      return window.localStorage.getItem(THEME_KEY) || 'light';
    } catch {
      return 'light';
    }
  })(),
  user: null,
  csrfToken: null,
  sessionToken: (() => {
    try {
      return window.sessionStorage.getItem(SESSION_TOKEN_KEY) || null;
    } catch {
      return null;
    }
  })(),
  guestRatings: readJsonStorage(GUEST_RATINGS_KEY, {}),
  filters: {
    q: '',
    director: '',
    genre: '',
    decade: '',
    sort: 'popularity',
    page: 1,
  },
  genres: [],
  directors: [],
  totalCatalogCount: 216,
  activeFilmContext: null,
  conciergeOpen: false,
  chatMessages: [],
  mobileMenuOpen: false,
};

const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify(topic = 'all') {
  for (const fn of listeners) {
    try {
      fn(topic, state);
    } catch (err) {
      console.error('State subscriber error:', err);
    }
  }
}

export function setTheme(nextTheme) {
  state.theme = nextTheme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', state.theme);
  try {
    window.localStorage.setItem(THEME_KEY, state.theme);
  } catch {
    // ignore
  }
  notify('theme');
}

export function toggleTheme() {
  setTheme(state.theme === 'dark' ? 'light' : 'dark');
}

export function setAuthSession({ user = null, csrfToken = null, sessionToken = undefined }) {
  state.user = user;
  state.csrfToken = csrfToken;
  if (sessionToken !== undefined) {
    state.sessionToken = sessionToken;
    try {
      if (sessionToken) window.sessionStorage.setItem(SESSION_TOKEN_KEY, sessionToken);
      else window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
    } catch {
      // ignore
    }
  }
  notify('auth');
}

export function saveGuestRating(movie, rating) {
  state.guestRatings[String(movie.id)] = {
    movie_id: movie.id,
    rating: Number(rating),
    rated_at: new Date().toISOString(),
    movie,
  };
  try {
    window.localStorage.setItem(GUEST_RATINGS_KEY, JSON.stringify(state.guestRatings));
  } catch {
    // ignore
  }
  notify('ratings');
}

export function removeGuestRating(movieId) {
  delete state.guestRatings[String(movieId)];
  try {
    window.localStorage.setItem(GUEST_RATINGS_KEY, JSON.stringify(state.guestRatings));
  } catch {
    // ignore
  }
  notify('ratings');
}

export function clearGuestRatings() {
  state.guestRatings = {};
  try {
    window.localStorage.removeItem(GUEST_RATINGS_KEY);
  } catch {
    // ignore
  }
  notify('ratings');
}

export function getEffectiveRating(movieId, serverRating = null) {
  if (state.user) return serverRating ?? null;
  const entry = state.guestRatings[String(movieId)];
  return entry ? entry.rating : null;
}

export function setConciergeOpen(isOpen, filmContext = undefined) {
  state.conciergeOpen = Boolean(isOpen);
  if (filmContext !== undefined) {
    state.activeFilmContext = filmContext;
  }
  notify('concierge');
}
