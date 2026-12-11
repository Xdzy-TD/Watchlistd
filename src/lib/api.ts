import type {
  AdminMoviePayload,
  AdminOverviewResponse,
  AdminRatingRecord,
  AdminUserRecord,
  ChatMessageRecord,
  ChatPageContext,
  GroundingSource,
  Movie,
  MovieDetail,
  PaginatedMoviesResponse,
  RecommendationsPayload,
  UserAccount,
  UserRatingRecord,
} from '../types';
import { getFirebaseIdToken } from './firebase';
import { resolveApiUrl } from '../utils/basePath';

let inMemorySessionToken: string | null = null;
let inMemoryCsrfToken: string | null = null;

export function setAuthTokens(
  sessionToken: string | null,
  csrfToken: string | null
): void {
  if (sessionToken !== undefined) {
    inMemorySessionToken = sessionToken;
  }
  if (csrfToken !== undefined) {
    inMemoryCsrfToken = csrfToken;
  }
}

export function clearAuthTokens(): void {
  inMemorySessionToken = null;
  inMemoryCsrfToken = null;
}

async function resolveBearerToken(): Promise<string | null> {
  if (inMemorySessionToken) return inMemorySessionToken;
  const firebaseToken = await getFirebaseIdToken();
  if (firebaseToken) return firebaseToken;
  return null;
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'watchlistd');

  const bearer = await resolveBearerToken();
  if (bearer) {
    headers.set('Authorization', `Bearer ${bearer}`);
  }
  if (
    inMemoryCsrfToken &&
    options.method &&
    options.method.toUpperCase() !== 'GET'
  ) {
    headers.set('X-CSRF-Token', inMemoryCsrfToken);
  }

  const response = await fetch(resolveApiUrl(path), {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await response.text();
  let parsed: any = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const message =
      parsed?.error || `Request failed with status ${response.status}.`;
    throw new Error(message);
  }

  return parsed as T;
}

export const api = {
  async me(): Promise<{ user: UserAccount | null; csrfToken: string | null }> {
    const res = await request<{
      user: UserAccount | null;
      csrfToken: string | null;
    }>('/api/auth/me');
    inMemoryCsrfToken = res.csrfToken;
    return res;
  },

  async register(payload: {
    email: string;
    displayName: string;
    password: string;
    ageConfirmed: boolean;
  }): Promise<{ user: UserAccount; csrfToken: string; sessionToken: string }> {
    const res = await request<{
      user: UserAccount;
      csrfToken: string;
      sessionToken: string;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthTokens(res.sessionToken, res.csrfToken);
    return res;
  },

  async login(payload: {
    email: string;
    password: string;
  }): Promise<{ user: UserAccount; csrfToken: string; sessionToken: string }> {
    const res = await request<{
      user: UserAccount;
      csrfToken: string;
      sessionToken: string;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthTokens(res.sessionToken, res.csrfToken);
    return res;
  },

  async logout(): Promise<void> {
    await request('/api/auth/logout', { method: 'POST' });
    clearAuthTokens();
  },

  async verifyEmail(): Promise<{ user: UserAccount }> {
    return request<{ user: UserAccount }>('/api/auth/verify-email', {
      method: 'POST',
    });
  },

  async forgotPassword(email: string): Promise<{
    message: string;
    previewResetToken?: string;
  }> {
    return request('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async resetPassword(
    token: string,
    newPassword: string
  ): Promise<{ message: string }> {
    return request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
  },

  async listMovies(params: {
    q?: string;
    director?: string | null;
    genre?: number | null;
    year?: number | null;
    decade?: number | null;
    sort?: string;
    page?: number;
  }): Promise<PaginatedMoviesResponse> {
    const query = new URLSearchParams();
    if (params.q) query.set('q', params.q);
    if (params.director) query.set('director', params.director);
    if (params.genre) query.set('genre', String(params.genre));
    if (params.year) query.set('year', String(params.year));
    if (params.decade) query.set('decade', String(params.decade));
    if (params.sort) query.set('sort', params.sort);
    if (params.page) query.set('page', String(params.page));
    return request<PaginatedMoviesResponse>(`/api/movies?${query.toString()}`);
  },

  async getMovie(id: number): Promise<MovieDetail> {
    return request<MovieDetail>(`/api/movie/${id}`);
  },

  async rateMovie(
    movieId: number,
    rating: number
  ): Promise<{ ok: boolean; movieId: number; rating: number; ratingsCount: number }> {
    return request('/api/rate', {
      method: 'POST',
      body: JSON.stringify({ movieId, rating }),
    });
  },

  async deleteRating(
    movieId: number
  ): Promise<{ ok: boolean; movieId: number; ratingsCount: number }> {
    return request('/api/rate_delete', {
      method: 'POST',
      body: JSON.stringify({ movieId }),
    });
  },

  async getRecommendations(): Promise<RecommendationsPayload> {
    return request<RecommendationsPayload>('/api/recommendations');
  },

  async getMyRatings(): Promise<{ ratings: UserRatingRecord[] }> {
    return request<{ ratings: UserRatingRecord[] }>('/api/my_ratings');
  },

  async getChatHistory(): Promise<{
    messages: ChatMessageRecord[];
    persisted: boolean;
  }> {
    return request<{ messages: ChatMessageRecord[]; persisted: boolean }>(
      '/api/chat/history'
    );
  },

  async sendChatMessage(payload: {
    message: string;
    history: Array<{ role: 'user' | 'model'; content: string }>;
    pageContext?: ChatPageContext | null;
  }): Promise<{
    reply: string;
    sources: GroundingSource[];
    persisted: boolean;
  }> {
    return request('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async clearChatHistory(): Promise<{ ok: boolean }> {
    return request('/api/chat/history', {
      method: 'DELETE',
    });
  },

  async exportPersonalData(): Promise<string> {
    const headers = new Headers();
    const bearer = await resolveBearerToken();
    if (bearer) {
      headers.set('Authorization', `Bearer ${bearer}`);
    }
    const response = await fetch(resolveApiUrl('/api/export'), {
      headers,
      credentials: 'include',
    });
    if (!response.ok) {
      throw new Error('Unable to export personal data.');
    }
    return response.text();
  },

  async deleteAccount(confirmation: string): Promise<{ ok: boolean; message: string }> {
    const res = await request<{ ok: boolean; message: string }>(
      '/api/account_delete',
      {
        method: 'POST',
        body: JSON.stringify({ confirmation }),
      }
    );
    clearAuthTokens();
    return res;
  },

  async adminStatus(): Promise<{
    initialized: boolean;
    isAdmin: boolean;
    username: string | null;
  }> {
    return request('/api/admin/status');
  },

  async adminBootstrap(payload: {
    username: string;
    password: string;
  }): Promise<{ user: UserAccount; csrfToken: string; sessionToken: string }> {
    const res = await request<{
      user: UserAccount;
      csrfToken: string;
      sessionToken: string;
    }>('/api/admin/bootstrap', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthTokens(res.sessionToken, res.csrfToken);
    return res;
  },

  async adminLogin(payload: {
    username: string;
    password: string;
  }): Promise<{ user: UserAccount; csrfToken: string; sessionToken: string }> {
    const res = await request<{
      user: UserAccount;
      csrfToken: string;
      sessionToken: string;
    }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthTokens(res.sessionToken, res.csrfToken);
    return res;
  },

  async adminLogout(): Promise<{ ok: boolean }> {
    const res = await request<{ ok: boolean }>('/api/admin/logout', {
      method: 'POST',
    });
    clearAuthTokens();
    return res;
  },

  async adminChangePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ ok: boolean; message: string; csrfToken: string; sessionToken: string }> {
    const res = await request<{
      ok: boolean;
      message: string;
      csrfToken: string;
      sessionToken: string;
    }>('/api/admin/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthTokens(res.sessionToken, res.csrfToken);
    return res;
  },

  async adminOverview(): Promise<AdminOverviewResponse> {
    return request<AdminOverviewResponse>('/api/admin/overview');
  },

  async adminListUsers(): Promise<{ users: AdminUserRecord[] }> {
    return request<{ users: AdminUserRecord[] }>('/api/admin/users');
  },

  async adminDeleteUser(userId: number): Promise<{ ok: boolean; id: number }> {
    return request(`/api/admin/users/${userId}`, {
      method: 'DELETE',
    });
  },

  async adminListRatings(): Promise<{ ratings: AdminRatingRecord[] }> {
    return request<{ ratings: AdminRatingRecord[] }>('/api/admin/ratings');
  },

  async adminDeleteRating(
    userId: number,
    movieId: number
  ): Promise<{ ok: boolean }> {
    return request('/api/admin/ratings', {
      method: 'DELETE',
      body: JSON.stringify({ userId, movieId }),
    });
  },

  async adminCreateMovie(
    payload: AdminMoviePayload
  ): Promise<{ movie: Movie }> {
    return request<{ movie: Movie }>('/api/admin/movies', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async adminUpdateMovie(
    movieId: number,
    payload: AdminMoviePayload
  ): Promise<{ movie: Movie }> {
    return request<{ movie: Movie }>(`/api/admin/movies/${movieId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async adminDeleteMovie(movieId: number): Promise<{ ok: boolean; id: number }> {
    return request(`/api/admin/movies/${movieId}`, {
      method: 'DELETE',
    });
  },
};

