import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  Film,
  Lock,
  LogOut,
  Plus,
  Search,
  Shield,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { signOutFirebase } from '../lib/firebase';
import type {
  AdminMoviePayload,
  AdminOverviewResponse,
  AdminRatingRecord,
  AdminUserRecord,
  Genre,
  Movie,
  PosterMotif,
  UserAccount,
} from '../types';
import { ALLOWED_MOTIFS } from '../utils/adminValidation';

interface AdminPageProps {
  user: UserAccount | null;
  onUserChange: (user: UserAccount | null) => void;
  onNavigate: (path: string) => void;
}

type AdminTab = 'overview' | 'catalogue' | 'members' | 'security';

interface MovieFormState {
  title: string;
  director: string;
  release_year: string;
  runtime_min: string;
  country: string;
  overview: string;
  visual_note: string;
  poster_path: string;
  motif: PosterMotif;
  vote_avg: string;
  genreIds: number[];
}

const EMPTY_MOVIE_FORM: MovieFormState = {
  title: '',
  director: '',
  release_year: String(new Date().getFullYear()),
  runtime_min: '120',
  country: '',
  overview: '',
  visual_note: '',
  poster_path: '',
  motif: 'monolith',
  vote_avg: '8.0',
  genreIds: [],
};

function movieToFormState(movie: Movie): MovieFormState {
  return {
    title: movie.title,
    director: movie.director,
    release_year: String(movie.release_year),
    runtime_min: String(movie.runtime_min),
    country: movie.country,
    overview: movie.overview,
    visual_note: movie.visual_note,
    poster_path: movie.poster_path ?? '',
    motif: movie.motif,
    vote_avg: String(movie.vote_avg),
    genreIds: movie.genreIds.length > 0 ? movie.genreIds : movie.genres.map((g) => g.id),
  };
}

export function AdminPage({ user, onUserChange, onNavigate }: AdminPageProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [initialized, setInitialized] = useState(true);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [usersList, setUsersList] = useState<AdminUserRecord[]>([]);
  const [ratingsList, setRatingsList] = useState<AdminRatingRecord[]>([]);
  const [catalogueMovies, setCatalogueMovies] = useState<Movie[]>([]);
  const [catalogueTotal, setCatalogueTotal] = useState(0);
  const [cataloguePage, setCataloguePage] = useState(1);
  const [catalogueTotalPages, setCatalogueTotalPages] = useState(1);
  const [catalogueSearch, setCatalogueSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loadingData, setLoadingData] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingMovieId, setEditingMovieId] = useState<number | null>(null);
  const [movieForm, setMovieForm] = useState<MovieFormState>(EMPTY_MOVIE_FORM);
  const [savingMovie, setSavingMovie] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  const [confirmDeleteMovieId, setConfirmDeleteMovieId] = useState<number | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<number | null>(null);

  const [currentAdminPassword, setCurrentAdminPassword] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [rotatingPassword, setRotatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    let active = true;
    setStatusLoading(true);
    api
      .adminStatus()
      .then((res) => {
        if (!active) return;
        setInitialized(res.initialized);
      })
      .catch(() => {
        if (!active) return;
        setInitialized(true);
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(catalogueSearch.trim());
      setCataloguePage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [catalogueSearch]);

  const loadOverview = useCallback(async () => {
    const data = await api.adminOverview();
    setOverview(data);
  }, []);

  const loadCatalogue = useCallback(
    async (pageNum: number, search: string) => {
      const data = await api.listMovies({
        q: search || undefined,
        page: pageNum,
        sort: 'title',
      });
      setCatalogueMovies(data.movies);
      setCatalogueTotal(data.total);
      setCatalogueTotalPages(data.totalPages);
    },
    []
  );

  const loadMembersAndRatings = useCallback(async () => {
    const [uRes, rRes] = await Promise.all([
      api.adminListUsers(),
      api.adminListRatings(),
    ]);
    setUsersList(uRes.users);
    setRatingsList(rRes.ratings);
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    setLoadingData(true);

    Promise.all([
      loadOverview(),
      loadMembersAndRatings(),
      loadCatalogue(1, ''),
    ])
      .catch((err) => {
        if (cancelled) return;
        setFeedback({
          type: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Unable to load administrator ledger.',
        });
      })
      .finally(() => {
        if (!cancelled) setLoadingData(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin, loadOverview, loadMembersAndRatings, loadCatalogue]);

  useEffect(() => {
    if (!isAdmin || activeTab !== 'catalogue') return;
    loadCatalogue(cataloguePage, debouncedSearch).catch(() => {});
  }, [isAdmin, activeTab, cataloguePage, debouncedSearch, loadCatalogue]);

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      await signOutFirebase().catch(() => {});
      const res = initialized
        ? await api.adminLogin({ username: username.trim(), password })
        : await api.adminBootstrap({ username: username.trim(), password });
      setInitialized(true);
      setPassword('');
      onUserChange(res.user);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Unable to verify administrator credentials.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutFirebase().catch(() => {});
      if (isAdmin) {
        await api.adminLogout();
      } else {
        await api.logout();
      }
    } catch {
      // ignore sign-out transport errors
    }
    onUserChange(null);
    setUsername('');
    setPassword('');
    setFeedback(null);
  };

  const handleRotatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    if (newAdminPassword.length < 8) {
      setPasswordError('New administrator password must be at least 8 characters.');
      return;
    }
    if (newAdminPassword !== confirmAdminPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    setRotatingPassword(true);
    try {
      const res = await api.adminChangePassword({
        currentPassword: currentAdminPassword,
        newPassword: newAdminPassword,
      });
      setCurrentAdminPassword('');
      setNewAdminPassword('');
      setConfirmAdminPassword('');
      setFeedback({ type: 'success', message: res.message });
    } catch (err) {
      setPasswordError(
        err instanceof Error
          ? err.message
          : 'Unable to update administrator password.'
      );
    } finally {
      setRotatingPassword(false);
    }
  };

  const openCreateMovie = () => {
    setEditingMovieId(null);
    setMovieForm(EMPTY_MOVIE_FORM);
    setEditorError(null);
    setEditorOpen(true);
  };

  const openEditMovie = (movie: Movie) => {
    setEditingMovieId(movie.id);
    setMovieForm(movieToFormState(movie));
    setEditorError(null);
    setEditorOpen(true);
  };

  const toggleGenreInForm = (genreId: number) => {
    setMovieForm((prev) => ({
      ...prev,
      genreIds: prev.genreIds.includes(genreId)
        ? prev.genreIds.filter((id) => id !== genreId)
        : [...prev.genreIds, genreId],
    }));
  };

  const handleSaveMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditorError(null);
    setSavingMovie(true);

    const payload: AdminMoviePayload = {
      title: movieForm.title.trim(),
      director: movieForm.director.trim(),
      release_year: Number(movieForm.release_year),
      runtime_min: Number(movieForm.runtime_min),
      country: movieForm.country.trim(),
      overview: movieForm.overview.trim(),
      visual_note: movieForm.visual_note.trim() || undefined,
      poster_path: movieForm.poster_path.trim() || null,
      motif: movieForm.motif,
      vote_avg: Number(movieForm.vote_avg),
      genreIds: movieForm.genreIds,
    };

    try {
      if (editingMovieId) {
        await api.adminUpdateMovie(editingMovieId, payload);
        setFeedback({
          type: 'success',
          message: `Updated archival entry "${payload.title}".`,
        });
      } else {
        await api.adminCreateMovie(payload);
        setFeedback({
          type: 'success',
          message: `Added "${payload.title}" to the permanent catalogue.`,
        });
      }
      setEditorOpen(false);
      await Promise.all([
        loadOverview(),
        loadCatalogue(cataloguePage, debouncedSearch),
      ]);
    } catch (err) {
      setEditorError(
        err instanceof Error ? err.message : 'Unable to save film accession.'
      );
    } finally {
      setSavingMovie(false);
    }
  };

  const handleDeleteMovie = async (movie: Movie) => {
    try {
      await api.adminDeleteMovie(movie.id);
      setConfirmDeleteMovieId(null);
      setFeedback({
        type: 'success',
        message: `Removed "${movie.title}" from the catalogue.`,
      });
      await Promise.all([
        loadOverview(),
        loadCatalogue(cataloguePage, debouncedSearch),
      ]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to delete film entry.',
      });
    }
  };

  const handleDeleteUser = async (member: AdminUserRecord) => {
    try {
      await api.adminDeleteUser(member.id);
      setConfirmDeleteUserId(null);
      setFeedback({
        type: 'success',
        message: `Removed member account ${member.email}.`,
      });
      await Promise.all([loadOverview(), loadMembersAndRatings()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to delete member account.',
      });
    }
  };

  const handleDeleteRating = async (record: AdminRatingRecord) => {
    try {
      await api.adminDeleteRating(record.user_id, record.movie_id);
      setFeedback({
        type: 'success',
        message: `Removed ${record.user_display_name}'s rating for "${record.movie_title}".`,
      });
      await Promise.all([loadOverview(), loadMembersAndRatings()]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to remove rating.',
      });
    }
  };

  // ---------------------------------------------------------------------------
  // Gate View: Unauthenticated or Non-Admin Member
  // ---------------------------------------------------------------------------
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20 lg:py-28">
        <div className="border border-[#DDD7CC] bg-[#EFECE5] p-8 sm:p-10 dark:border-[#2B518A] dark:bg-[#17386A]">
          <div className="flex items-center gap-2.5 text-xs font-medium tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
            <Shield aria-hidden="true" className="h-4 w-4" />
            <span>Restricted Curatorial Console</span>
          </div>

          <h1 className="mt-4 font-editorial text-4xl font-medium tracking-tight text-[#161514] dark:text-[#F3F1EC]">
            {initialized
              ? 'Administrator Sign-In'
              : 'Establish Administrator Access'}
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-[#5E5A53] dark:text-[#BFD2EA]">
            {initialized
              ? 'Access to the Watchlistd administrative control desk is strictly limited to authorized archive administrators.'
              : 'No administrator credentials have been registered on this server yet. Establish the initial administrator account below.'}
          </p>

          {user && user.role !== 'admin' && (
            <div className="mt-6 border border-[#DDD7CC] bg-[#F7F4EE] p-4 text-sm text-[#161514] dark:border-[#2B518A] dark:bg-[#102B54] dark:text-[#F3F1EC]">
              <p className="font-medium">
                Currently signed in as member ({user.email})
              </p>
              <p className="mt-1 text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                Standard member accounts cannot access administrative controls.
                Sign out or enter administrator credentials below.
              </p>
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-3 inline-flex items-center gap-2 border border-[#DDD7CC] px-3 py-1.5 text-xs font-medium text-[#161514] transition-colors hover:border-[#8C6834] dark:border-[#2B518A] dark:text-[#F3F1EC] dark:hover:border-[#E6C690]"
              >
                <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Sign Out Member Session</span>
              </button>
            </div>
          )}

          {statusLoading ? (
            <p className="mt-8 text-xs tracking-[0.14em] text-[#5E5A53] dark:text-[#BFD2EA]">
              Verifying desk status…
            </p>
          ) : (
            <form onSubmit={handleAdminSubmit} className="mt-8 space-y-5">
              {authError && (
                <div
                  role="alert"
                  className="border border-red-400/50 bg-red-950/20 px-4 py-3 text-sm text-red-700 dark:text-red-200"
                >
                  {authError}
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-username"
                  className="block text-xs font-medium tracking-[0.12em] text-[#161514] dark:text-[#F3F1EC]"
                >
                  Administrator Username
                </label>
                <input
                  id="admin-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter administrator username"
                  className="mt-2 w-full border border-[#DDD7CC] bg-[#F7F4EE] px-4 py-3 text-sm text-[#161514] placeholder:text-[#5E5A53]/60 focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#102B54] dark:text-[#F3F1EC] dark:placeholder:text-[#BFD2EA]/50 dark:focus:border-[#E6C690]"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-medium tracking-[0.12em] text-[#161514] dark:text-[#F3F1EC]"
                >
                  Password
                </label>
                <div className="relative mt-2">
                  <input
                    id="admin-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={initialized ? 'current-password' : 'new-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter administrator password"
                    className="w-full border border-[#DDD7CC] bg-[#F7F4EE] px-4 py-3 pr-11 text-sm text-[#161514] placeholder:text-[#5E5A53]/60 focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#102B54] dark:text-[#F3F1EC] dark:placeholder:text-[#BFD2EA]/50 dark:focus:border-[#E6C690]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 p-1 text-[#5E5A53] hover:text-[#161514] dark:text-[#BFD2EA] dark:hover:text-[#F3F1EC]"
                  >
                    {showPassword ? (
                      <EyeOff aria-hidden="true" className="h-4 w-4" />
                    ) : (
                      <Eye aria-hidden="true" className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={authSubmitting}
                className="inline-flex w-full items-center justify-center gap-2.5 bg-[#161514] px-6 py-3.5 text-sm font-medium text-[#F7F4EE] transition-colors hover:bg-[#2C2A28] disabled:opacity-60 dark:bg-[#F3F1EC] dark:text-[#102B54] dark:hover:bg-[#DDD7CC]"
              >
                <Lock aria-hidden="true" className="h-4 w-4" />
                <span>
                  {authSubmitting
                    ? 'Verifying Credentials…'
                    : initialized
                      ? 'Enter Admin Panel'
                      : 'Establish Admin Account'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Authenticated Administrator Control Room
  // ---------------------------------------------------------------------------
  const genres: Genre[] = overview?.genres ?? [];
  const maxGenreCount = Math.max(
    1,
    ...(overview?.genreBreakdown.map((g) => g.count) ?? [1])
  );

  return (
    <div className="mx-auto max-w-7xl px-6 py-12 lg:px-10">
      <div className="flex flex-col justify-between gap-6 border-b border-[#DDD7CC] pb-8 md:flex-row md:items-end dark:border-[#2B518A]">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
            <Shield aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Curatorial Control Desk · Authorized Session</span>
          </p>
          <h1 className="mt-3 font-editorial text-4xl font-medium tracking-tight text-[#161514] sm:text-5xl dark:text-[#F3F1EC]">
            Archive Administration
          </h1>
          <p className="mt-2 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
            Signed in as <span className="font-mono-tabular text-[#161514] dark:text-[#F3F1EC]">{user.email}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openCreateMovie}
            className="inline-flex items-center gap-2 bg-[#161514] px-5 py-2.5 text-xs font-medium tracking-wide text-[#F7F4EE] transition-colors hover:bg-[#2C2A28] dark:bg-[#F3F1EC] dark:text-[#102B54] dark:hover:bg-[#DDD7CC]"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span>Add Film Accession</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 border border-[#DDD7CC] px-4 py-2.5 text-xs font-medium text-[#161514] transition-colors hover:border-[#8C6834] dark:border-[#2B518A] dark:text-[#F3F1EC] dark:hover:border-[#E6C690]"
          >
            <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`mt-6 flex items-center justify-between border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-[#8C6834]/50 bg-[#EFECE5] text-[#161514] dark:border-[#E6C690]/40 dark:bg-[#17386A] dark:text-[#F3F1EC]'
              : 'border-red-400/50 bg-red-950/20 text-red-700 dark:text-red-200'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="p-1 opacity-70 hover:opacity-100"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="mt-8 flex flex-wrap gap-8 border-b border-[#DDD7CC] dark:border-[#2B518A]"
      >
        {(
          [
            { id: 'overview', label: 'Archive Overview' },
            { id: 'catalogue', label: `Catalogue Manager (${overview?.metrics.moviesCount ?? catalogueTotal})` },
            { id: 'members', label: `Members & Ratings (${usersList.length})` },
            { id: 'security', label: 'Security & Access' },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`border-b-2 pb-3.5 text-sm font-medium transition-colors ${
                active
                  ? 'border-[#8C6834] text-[#161514] dark:border-[#E6C690] dark:text-[#F3F1EC]'
                  : 'border-transparent text-[#5E5A53] hover:text-[#161514] dark:text-[#BFD2EA] dark:hover:text-[#F3F1EC]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {loadingData && !overview ? (
        <p className="mt-12 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
          Loading archive telemetry…
        </p>
      ) : null}

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && overview && (
        <div className="mt-8 space-y-10">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: 'Catalogued Works',
                value: overview.metrics.moviesCount,
                sub: `${overview.metrics.directorsCount} auteurs · ${overview.metrics.genresCount} genres`,
                icon: Film,
              },
              {
                label: 'Registered Accounts',
                value: overview.metrics.usersCount,
                sub: 'Cloud SQL PostgreSQL directory',
                icon: Users,
              },
              {
                label: 'Recorded Ratings',
                value: overview.metrics.ratingsCount,
                sub:
                  overview.metrics.averageRating !== null
                    ? `Mean score ${overview.metrics.averageRating.toFixed(2)} / 5.0`
                    : 'Awaiting first member ratings',
                icon: Star,
              },
              {
                label: 'Concierge Exchanges',
                value: overview.metrics.chatMessagesCount,
                sub: 'Persisted archival inquiries',
                icon: Shield,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="border border-[#DDD7CC] bg-[#EFECE5] p-6 dark:border-[#2B518A] dark:bg-[#17386A]"
                >
                  <div className="flex items-center justify-between text-xs tracking-[0.14em] text-[#8C6834] dark:text-[#E6C690]">
                    <span>{card.label}</span>
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </div>
                  <p className="mt-3 font-editorial text-4xl font-medium text-[#161514] font-mono-tabular dark:text-[#F3F1EC]">
                    {card.value}
                  </p>
                  <p className="mt-2 text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                    {card.sub}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="grid gap-8 lg:grid-cols-12">
            <section className="border border-[#DDD7CC] bg-[#EFECE5] p-6 lg:col-span-5 dark:border-[#2B518A] dark:bg-[#17386A]">
              <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
                Archive Composition by Genre
              </h2>
              <div className="mt-6 space-y-3.5">
                {overview.genreBreakdown.map((g) => (
                  <div key={g.id}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#161514] dark:text-[#F3F1EC]">
                        {g.name}
                      </span>
                      <span className="font-mono-tabular text-[#5E5A53] dark:text-[#BFD2EA]">
                        {g.count}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full bg-[#DDD7CC] dark:bg-[#102B54]">
                      <div
                        className="h-full bg-[#8C6834] dark:bg-[#E6C690]"
                        style={{
                          width: `${Math.max(4, Math.round((g.count / maxGenreCount) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="border border-[#DDD7CC] bg-[#EFECE5] p-6 lg:col-span-7 dark:border-[#2B518A] dark:bg-[#17386A]">
              <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
                Recent Member Ratings
              </h2>
              {overview.recentRatings.length === 0 ? (
                <p className="mt-6 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
                  No member ratings have been recorded in the ledger yet.
                </p>
              ) : (
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#DDD7CC] text-xs tracking-[0.12em] text-[#5E5A53] dark:border-[#2B518A] dark:text-[#BFD2EA]">
                        <th className="py-2.5 pr-4 font-medium">Film</th>
                        <th className="py-2.5 pr-4 font-medium">Member</th>
                        <th className="py-2.5 pr-4 font-medium">Score</th>
                        <th className="py-2.5 font-medium">Recorded</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DDD7CC]/60 dark:divide-[#2B518A]/70">
                      {overview.recentRatings.slice(0, 10).map((r) => (
                        <tr key={`${r.user_id}-${r.movie_id}`}>
                          <td className="py-3 pr-4 font-medium text-[#161514] dark:text-[#F3F1EC]">
                            {r.movie_title}{' '}
                            <span className="font-mono-tabular text-xs font-normal text-[#5E5A53] dark:text-[#BFD2EA]">
                              ({r.movie_year})
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                            {r.user_email}
                          </td>
                          <td className="py-3 pr-4 font-mono-tabular text-xs text-[#8C6834] dark:text-[#E6C690]">
                            {r.rating} / 5
                          </td>
                          <td className="py-3 font-mono-tabular text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                            {new Date(r.rated_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: CATALOGUE MANAGER */}
      {activeTab === 'catalogue' && (
        <div className="mt-8 space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="relative w-full max-w-md">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5E5A53] dark:text-[#BFD2EA]"
              />
              <input
                type="search"
                value={catalogueSearch}
                onChange={(e) => setCatalogueSearch(e.target.value)}
                placeholder="Filter catalogue by title, director, or country…"
                className="w-full border border-[#DDD7CC] bg-[#F7F4EE] py-2.5 pr-4 pl-10 text-sm text-[#161514] placeholder:text-[#5E5A53]/70 focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:placeholder:text-[#BFD2EA]/60 dark:focus:border-[#E6C690]"
              />
            </div>
            <p className="font-mono-tabular text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
              {catalogueTotal} entries · Page {cataloguePage} of {catalogueTotalPages}
            </p>
          </div>

          <div className="overflow-x-auto border border-[#DDD7CC] bg-[#EFECE5] dark:border-[#2B518A] dark:bg-[#17386A]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DDD7CC] text-xs tracking-[0.12em] text-[#5E5A53] dark:border-[#2B518A] dark:text-[#BFD2EA]">
                  <th className="px-4 py-3 font-medium">No.</th>
                  <th className="px-4 py-3 font-medium">Work &amp; Director</th>
                  <th className="px-4 py-3 font-medium">Year</th>
                  <th className="px-4 py-3 font-medium">Genres</th>
                  <th className="px-4 py-3 font-medium">Score</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDD7CC]/70 dark:divide-[#2B518A]/70">
                {catalogueMovies.map((movie) => (
                  <tr
                    key={movie.id}
                    className="transition-colors hover:bg-[#F7F4EE]/60 dark:hover:bg-[#102B54]/40"
                  >
                    <td className="px-4 py-3 font-mono-tabular text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                      {String(movie.id).padStart(3, '0')}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/movie/${movie.id}`)}
                        className="text-left font-medium text-[#161514] underline-offset-4 hover:underline dark:text-[#F3F1EC]"
                      >
                        {movie.title}
                      </button>
                      <p className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                        {movie.director} · {movie.country}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-[#161514] dark:text-[#F3F1EC]">
                      {movie.release_year}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                      {movie.genres.map((g) => g.name).join(', ')}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-[#8C6834] dark:text-[#E6C690]">
                      {movie.vote_avg.toFixed(1)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditMovie(movie)}
                          className="inline-flex items-center gap-1.5 border border-[#DDD7CC] px-2.5 py-1.5 text-xs font-medium text-[#161514] hover:border-[#8C6834] dark:border-[#2B518A] dark:text-[#F3F1EC] dark:hover:border-[#E6C690]"
                        >
                          <Edit3 aria-hidden="true" className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        {confirmDeleteMovieId === movie.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteMovie(movie)}
                              className="inline-flex items-center gap-1 bg-red-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-800"
                            >
                              <Check aria-hidden="true" className="h-3.5 w-3.5" />
                              <span>Confirm</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMovieId(null)}
                              className="border border-[#DDD7CC] px-2 py-1.5 text-xs text-[#5E5A53] dark:border-[#2B518A] dark:text-[#BFD2EA]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMovieId(movie.id)}
                            aria-label={`Delete ${movie.title}`}
                            className="inline-flex items-center gap-1 border border-[#DDD7CC] px-2.5 py-1.5 text-xs text-red-700 hover:border-red-500 dark:border-[#2B518A] dark:text-red-300"
                          >
                            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {catalogueTotalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={cataloguePage <= 1}
                onClick={() => setCataloguePage((p) => Math.max(1, p - 1))}
                className="border border-[#DDD7CC] px-4 py-2 text-xs font-medium text-[#161514] disabled:opacity-40 dark:border-[#2B518A] dark:text-[#F3F1EC]"
              >
                Previous
              </button>
              <span className="font-mono-tabular text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                Page {cataloguePage} of {catalogueTotalPages}
              </span>
              <button
                type="button"
                disabled={cataloguePage >= catalogueTotalPages}
                onClick={() =>
                  setCataloguePage((p) => Math.min(catalogueTotalPages, p + 1))
                }
                className="border border-[#DDD7CC] px-4 py-2 text-xs font-medium text-[#161514] disabled:opacity-40 dark:border-[#2B518A] dark:text-[#F3F1EC]"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MEMBERS & RATINGS */}
      {activeTab === 'members' && (
        <div className="mt-8 space-y-10">
          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
              Registered Directory
            </h2>
            <div className="mt-4 overflow-x-auto border border-[#DDD7CC] bg-[#EFECE5] dark:border-[#2B518A] dark:bg-[#17386A]">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#DDD7CC] text-xs tracking-[0.12em] text-[#5E5A53] dark:border-[#2B518A] dark:text-[#BFD2EA]">
                    <th className="px-4 py-3 font-medium">Account</th>
                    <th className="px-4 py-3 font-medium">Role</th>
                    <th className="px-4 py-3 font-medium">Provider</th>
                    <th className="px-4 py-3 font-medium">Ratings</th>
                    <th className="px-4 py-3 font-medium">Joined</th>
                    <th className="px-4 py-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDD7CC]/70 dark:divide-[#2B518A]/70">
                  {usersList.map((member) => (
                    <tr key={member.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#161514] dark:text-[#F3F1EC]">
                          {member.display_name}
                        </p>
                        <p className="font-mono-tabular text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                          {member.email}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs uppercase tracking-wider text-[#8C6834] dark:text-[#E6C690]">
                        {member.role}
                      </td>
                      <td className="px-4 py-3 text-xs capitalize text-[#5E5A53] dark:text-[#BFD2EA]">
                        {member.auth_provider}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs text-[#161514] dark:text-[#F3F1EC]">
                        {member.ratings_count}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                        {new Date(member.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {member.role === 'admin' ? (
                          <span className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                            Protected
                          </span>
                        ) : confirmDeleteUserId === member.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(member)}
                              className="bg-red-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-800"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUserId(null)}
                              className="border border-[#DDD7CC] px-2 py-1 text-xs dark:border-[#2B518A]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUserId(member.id)}
                            className="inline-flex items-center gap-1 border border-[#DDD7CC] px-2.5 py-1 text-xs text-red-700 hover:border-red-500 dark:border-[#2B518A] dark:text-red-300"
                          >
                            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
              Ratings Moderation Ledger
            </h2>
            {ratingsList.length === 0 ? (
              <p className="mt-4 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
                No member ratings recorded yet.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto border border-[#DDD7CC] bg-[#EFECE5] dark:border-[#2B518A] dark:bg-[#17386A]">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#DDD7CC] text-xs tracking-[0.12em] text-[#5E5A53] dark:border-[#2B518A] dark:text-[#BFD2EA]">
                      <th className="px-4 py-3 font-medium">Film</th>
                      <th className="px-4 py-3 font-medium">Member</th>
                      <th className="px-4 py-3 font-medium">Rating</th>
                      <th className="px-4 py-3 font-medium">Date</th>
                      <th className="px-4 py-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DDD7CC]/70 dark:divide-[#2B518A]/70">
                    {ratingsList.map((r) => (
                      <tr key={`${r.user_id}-${r.movie_id}`}>
                        <td className="px-4 py-3 font-medium text-[#161514] dark:text-[#F3F1EC]">
                          {r.movie_title} ({r.movie_year})
                        </td>
                        <td className="px-4 py-3 text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                          {r.user_display_name} · {r.user_email}
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-xs text-[#8C6834] dark:text-[#E6C690]">
                          {r.rating} / 5
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                          {new Date(r.rated_at).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteRating(r)}
                            className="inline-flex items-center gap-1 border border-[#DDD7CC] px-2.5 py-1 text-xs text-red-700 hover:border-red-500 dark:border-[#2B518A] dark:text-red-300"
                          >
                            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: SECURITY & ACCESS */}
      {activeTab === 'security' && (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <section className="border border-[#DDD7CC] bg-[#EFECE5] p-6 sm:p-8 lg:col-span-5 dark:border-[#2B518A] dark:bg-[#17386A]">
            <p className="text-xs font-medium tracking-[0.14em] text-[#8C6834] dark:text-[#E6C690]">
              Active Protection Posture
            </p>
            <h2 className="mt-2 font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
              Administrator Session
            </h2>
            <dl className="mt-6 space-y-4 text-sm">
              <div className="border-b border-[#DDD7CC] pb-3 dark:border-[#2B518A]">
                <dt className="text-xs tracking-[0.12em] text-[#5E5A53] dark:text-[#BFD2EA]">
                  Authorized Identity
                </dt>
                <dd className="mt-1 font-mono-tabular text-[#161514] dark:text-[#F3F1EC]">
                  {user.email}
                </dd>
              </div>
              <div className="border-b border-[#DDD7CC] pb-3 dark:border-[#2B518A]">
                <dt className="text-xs tracking-[0.12em] text-[#5E5A53] dark:text-[#BFD2EA]">
                  Credential Storage
                </dt>
                <dd className="mt-1 text-[#161514] dark:text-[#F3F1EC]">
                  Salted server-side scrypt hash with constant-time verification
                </dd>
              </div>
              <div className="border-b border-[#DDD7CC] pb-3 dark:border-[#2B518A]">
                <dt className="text-xs tracking-[0.12em] text-[#5E5A53] dark:text-[#BFD2EA]">
                  Session &amp; Brute-Force Controls
                </dt>
                <dd className="mt-1 text-[#161514] dark:text-[#F3F1EC]">
                  HttpOnly + Bearer session tokens, CSRF verification on mutations, and 15-minute lockout after 5 failed attempts
                </dd>
              </div>
            </dl>
          </section>

          <section className="border border-[#DDD7CC] bg-[#EFECE5] p-6 sm:p-8 lg:col-span-7 dark:border-[#2B518A] dark:bg-[#17386A]">
            <p className="text-xs font-medium tracking-[0.14em] text-[#8C6834] dark:text-[#E6C690]">
              Credential Management
            </p>
            <h2 className="mt-2 font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
              Rotate Administrator Password
            </h2>
            <p className="mt-2 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
              Updating your password hashes the new credential with a fresh salt and immediately revokes all earlier administrator sessions.
            </p>

            <form onSubmit={handleRotatePassword} className="mt-6 space-y-4">
              {passwordError && (
                <div
                  role="alert"
                  className="border border-red-400/50 bg-red-950/20 px-4 py-3 text-sm text-red-700 dark:text-red-200"
                >
                  {passwordError}
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-current-password"
                  className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]"
                >
                  Current Password
                </label>
                <input
                  id="admin-current-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentAdminPassword}
                  onChange={(e) => setCurrentAdminPassword(e.target.value)}
                  className="mt-1.5 w-full border border-[#DDD7CC] bg-[#F7F4EE] px-4 py-2.5 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#102B54] dark:text-[#F3F1EC]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="admin-new-password"
                    className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]"
                  >
                    New Password
                  </label>
                  <input
                    id="admin-new-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    className="mt-1.5 w-full border border-[#DDD7CC] bg-[#F7F4EE] px-4 py-2.5 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#102B54] dark:text-[#F3F1EC]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]"
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="admin-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmAdminPassword}
                    onChange={(e) => setConfirmAdminPassword(e.target.value)}
                    className="mt-1.5 w-full border border-[#DDD7CC] bg-[#F7F4EE] px-4 py-2.5 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#102B54] dark:text-[#F3F1EC]"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={rotatingPassword}
                  className="inline-flex items-center gap-2 bg-[#161514] px-6 py-2.5 text-xs font-medium text-[#F7F4EE] transition-colors hover:bg-[#2C2A28] disabled:opacity-60 dark:bg-[#F3F1EC] dark:text-[#102B54] dark:hover:bg-[#DDD7CC]"
                >
                  <Lock aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>
                    {rotatingPassword
                      ? 'Updating Credentials…'
                      : 'Update Administrator Password'}
                  </span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* FILM ACCESSION EDITOR MODAL */}
      {editorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="movie-editor-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[#DDD7CC] bg-[#F7F4EE] p-6 sm:p-8 dark:border-[#2B518A] dark:bg-[#102B54]">
            <div className="flex items-start justify-between gap-4 border-b border-[#DDD7CC] pb-4 dark:border-[#2B518A]">
              <div>
                <p className="text-xs font-medium tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
                  Permanent Catalogue Entry
                </p>
                <h2
                  id="movie-editor-title"
                  className="mt-1 font-editorial text-3xl font-medium text-[#161514] dark:text-[#F3F1EC]"
                >
                  {editingMovieId ? 'Edit Film Accession' : 'New Film Accession'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close editor"
                className="p-1.5 text-[#5E5A53] hover:text-[#161514] dark:text-[#BFD2EA] dark:hover:text-[#F3F1EC]"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMovie} className="mt-6 space-y-4">
              {editorError && (
                <div
                  role="alert"
                  className="border border-red-400/50 bg-red-950/20 px-4 py-3 text-sm text-red-700 dark:text-red-200"
                >
                  {editorError}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    value={movieForm.title}
                    onChange={(e) =>
                      setMovieForm((f) => ({ ...f, title: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3 py-2 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]">
                    Director
                  </label>
                  <input
                    type="text"
                    required
                    value={movieForm.director}
                    onChange={(e) =>
                      setMovieForm((f) => ({ ...f, director: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3 py-2 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]">
                    Year
                  </label>
                  <input
                    type="number"
                    min={1888}
                    max={2030}
                    required
                    value={movieForm.release_year}
                    onChange={(e) =>
                      setMovieForm((f) => ({
                        ...f,
                        release_year: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3 py-2 text-sm font-mono-tabular text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]">
                    Runtime (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    required
                    value={movieForm.runtime_min}
                    onChange={(e) =>
                      setMovieForm((f) => ({
                        ...f,
                        runtime_min: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3 py-2 text-sm font-mono-tabular text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]">
                    Score (1–10)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={1}
                    max={10}
                    required
                    value={movieForm.vote_avg}
                    onChange={(e) =>
                      setMovieForm((f) => ({ ...f, vote_avg: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3 py-2 text-sm font-mono-tabular text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]">
                    Country
                  </label>
                  <input
                    type="text"
                    required
                    value={movieForm.country}
                    onChange={(e) =>
                      setMovieForm((f) => ({ ...f, country: e.target.value }))
                    }
                    className="mt-1.5 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3 py-2 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]">
                    Poster Motif
                  </label>
                  <select
                    value={movieForm.motif}
                    onChange={(e) =>
                      setMovieForm((f) => ({
                        ...f,
                        motif: e.target.value as PosterMotif,
                      }))
                    }
                    className="mt-1.5 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3 py-2 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
                  >
                    {ALLOWED_MOTIFS.map((m) => (
                      <option key={m} value={m}>
                        {m.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]">
                    Poster Image URL (optional)
                  </label>
                  <input
                    type="text"
                    value={movieForm.poster_path}
                    onChange={(e) =>
                      setMovieForm((f) => ({
                        ...f,
                        poster_path: e.target.value,
                      }))
                    }
                    placeholder="https://... or /src/assets/images/..."
                    className="mt-1.5 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3 py-2 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]">
                  Genres (select at least one)
                </span>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {genres.map((g) => {
                    const checked = movieForm.genreIds.includes(g.id);
                    return (
                      <label
                        key={g.id}
                        className={`flex cursor-pointer items-center gap-2 border px-3 py-2 text-xs transition-colors ${
                          checked
                            ? 'border-[#8C6834] bg-[#EFECE5] text-[#161514] dark:border-[#E6C690] dark:bg-[#17386A] dark:text-[#F3F1EC]'
                            : 'border-[#DDD7CC] text-[#5E5A53] dark:border-[#2B518A] dark:text-[#BFD2EA]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleGenreInForm(g.id)}
                          className="accent-[#8C6834] dark:accent-[#E6C690]"
                        />
                        <span>{g.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]">
                  Synopsis
                </label>
                <textarea
                  rows={3}
                  required
                  value={movieForm.overview}
                  onChange={(e) =>
                    setMovieForm((f) => ({ ...f, overview: e.target.value }))
                  }
                  className="mt-1.5 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3 py-2 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]">
                  Archival Visual Note (optional)
                </label>
                <input
                  type="text"
                  value={movieForm.visual_note}
                  onChange={(e) =>
                    setMovieForm((f) => ({
                      ...f,
                      visual_note: e.target.value,
                    }))
                  }
                  placeholder="Brief curatorial visual note for the accession plate"
                  className="mt-1.5 w-full border border-[#DDD7CC] bg-[#EFECE5] px-3 py-2 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[#DDD7CC] pt-4 dark:border-[#2B518A]">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="border border-[#DDD7CC] px-5 py-2.5 text-xs font-medium text-[#161514] dark:border-[#2B518A] dark:text-[#F3F1EC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMovie}
                  className="bg-[#161514] px-6 py-2.5 text-xs font-medium text-[#F7F4EE] transition-colors hover:bg-[#2C2A28] disabled:opacity-60 dark:bg-[#F3F1EC] dark:text-[#102B54] dark:hover:bg-[#DDD7CC]"
                >
                  {savingMovie
                    ? 'Saving…'
                    : editingMovieId
                      ? 'Save Changes'
                      : 'Add Accession'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
