/**
 * Unified REST API Client for watchlistd (Member & Discovery Surface)
 */
import { buildMoviesQuery } from './filters.js';
import { getFreshFirebaseIdToken } from './firebase-auth.js';
import { state } from './state.js';

async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (state.csrfToken) {
    headers.set('X-CSRF-Token', state.csrfToken);
  }
  if (!headers.has('Authorization')) {
    const firebaseToken = await getFreshFirebaseIdToken();
    if (firebaseToken) {
      headers.set('Authorization', `Bearer ${firebaseToken}`);
    } else if (state.sessionToken) {
      headers.set('Authorization', `Bearer ${state.sessionToken}`);
    }
  }

  const res = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  getMe: () => apiRequest('/api/auth/me'),
  login: (email, password) =>
    apiRequest('/api/auth/login', { method: 'POST', body: { email, password } }),
  register: (payload) =>
    apiRequest('/api/auth/register', { method: 'POST', body: payload }),
  logout: () => apiRequest('/api/auth/logout', { method: 'POST' }),
  forgotPassword: (email) =>
    apiRequest('/api/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (token, newPassword) =>
    apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword },
    }),
  deleteAccount: (confirmation) =>
    apiRequest('/api/account_delete', {
      method: 'POST',
      body: { confirmation },
    }),

  getDiscover: () => apiRequest('/api/discover'),
  listMovies: (filters) => apiRequest(`/api/movies${buildMoviesQuery(filters)}`),
  getMovie: (id) => apiRequest(`/api/movie/${encodeURIComponent(id)}`),
  getLiveFilmBrief: (id, refresh = false) =>
    apiRequest(
      `/api/movies/${encodeURIComponent(id)}/live-brief${refresh ? '?refresh=1' : ''}`
    ),
  scoreWatchFit: (id, guestRatings = []) =>
    apiRequest(`/api/movies/${encodeURIComponent(id)}/watch-fit`, {
      method: 'POST',
      body: { guestRatings },
    }),
  saveRating: (movieId, rating) =>
    apiRequest('/api/rate', { method: 'POST', body: { movieId, rating } }),
  deleteRating: (movieId) =>
    apiRequest('/api/rate_delete', { method: 'POST', body: { movieId } }),
  getMyRatings: () => apiRequest('/api/my_ratings'),
  getRecommendations: () => apiRequest('/api/recommendations'),

  listReviews: (sort = 'latest') =>
    apiRequest(`/api/reviews?sort=${encodeURIComponent(sort)}`),
  getMovieReviews: (movieId, sort = 'popular') =>
    apiRequest(
      `/api/movies/${encodeURIComponent(movieId)}/reviews?sort=${encodeURIComponent(sort)}`
    ),
  createMovieReview: (movieId, payload) =>
    apiRequest(`/api/movies/${encodeURIComponent(movieId)}/reviews`, {
      method: 'POST',
      body: payload,
    }),
  toggleReviewLike: (reviewId) =>
    apiRequest(`/api/reviews/${encodeURIComponent(reviewId)}/like`, {
      method: 'POST',
    }),
  deleteReview: (reviewId) =>
    apiRequest(`/api/reviews/${encodeURIComponent(reviewId)}`, {
      method: 'DELETE',
    }),

  getChatHistory: () => apiRequest('/api/chat/history'),
  sendChat: (payload) =>
    apiRequest('/api/chat', { method: 'POST', body: payload }),
  clearChatHistory: () => apiRequest('/api/chat/history', { method: 'DELETE' }),
};
