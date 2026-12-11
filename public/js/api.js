/**
 * Unified REST API Client (Pure Fetch, Compatible with Pure Java HttpServer & Preview Host)
 */
import { buildMoviesQuery } from './filters.js';
import { state } from './state.js';

async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (state.csrfToken) {
    headers.set('X-CSRF-Token', state.csrfToken);
  }
  if (state.sessionToken) {
    headers.set('Authorization', `Bearer ${state.sessionToken}`);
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
  login: (email, password) => apiRequest('/api/auth/login', { method: 'POST', body: { email, password } }),
  register: (payload) => apiRequest('/api/auth/register', { method: 'POST', body: payload }),
  logout: () => apiRequest('/api/auth/logout', { method: 'POST' }),
  forgotPassword: (email) => apiRequest('/api/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (token, newPassword) => apiRequest('/api/auth/reset-password', { method: 'POST', body: { token, newPassword } }),
  deleteAccount: (confirmation) => apiRequest('/api/account_delete', { method: 'POST', body: { confirmation } }),

  listMovies: (filters) => apiRequest(`/api/movies${buildMoviesQuery(filters)}`),
  getMovie: (id) => apiRequest(`/api/movie/${encodeURIComponent(id)}`),
  saveRating: (movieId, rating) => apiRequest('/api/rate', { method: 'POST', body: { movieId, rating } }),
  deleteRating: (movieId) => apiRequest('/api/rate_delete', { method: 'POST', body: { movieId } }),
  getMyRatings: () => apiRequest('/api/my_ratings'),
  getRecommendations: () => apiRequest('/api/recommendations'),

  getChatHistory: () => apiRequest('/api/chat/history'),
  sendChat: (payload) => apiRequest('/api/chat', { method: 'POST', body: payload }),
  clearChatHistory: () => apiRequest('/api/chat/history', { method: 'DELETE' }),

  adminStatus: () => apiRequest('/api/admin/status'),
  adminBootstrap: (username, password) => apiRequest('/api/admin/bootstrap', { method: 'POST', body: { username, password } }),
  adminLogin: (username, password) => apiRequest('/api/admin/login', { method: 'POST', body: { username, password } }),
  adminLogout: () => apiRequest('/api/admin/logout', { method: 'POST' }),
  adminChangePassword: (currentPassword, newPassword) =>
    apiRequest('/api/admin/change-password', { method: 'POST', body: { currentPassword, newPassword } }),
  adminOverview: () => apiRequest('/api/admin/overview'),
  adminUsers: () => apiRequest('/api/admin/users'),
  adminDeleteUser: (id) => apiRequest(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  adminRatings: () => apiRequest('/api/admin/ratings'),
  adminDeleteRating: (userId, movieId) => apiRequest('/api/admin/ratings', { method: 'DELETE', body: { userId, movieId } }),
  adminCreateMovie: (payload) => apiRequest('/api/admin/movies', { method: 'POST', body: payload }),
  adminUpdateMovie: (id, payload) => apiRequest(`/api/admin/movies/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  adminDeleteMovie: (id) => apiRequest(`/api/admin/movies/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
