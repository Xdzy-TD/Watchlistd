import { ArrowRight, ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DirectorCombobox } from '../components/DirectorCombobox';
import { HERO_IMAGE_PATH } from '../data/catalog';
import { api } from '../lib/api';
import type { DirectorSummary, Genre, Movie } from '../types';
import { resolveAssetUrl } from '../utils/basePath';
import { MovieCard } from '../components/MovieCard';

interface HomePageProps {
  initialDirector?: string;
  onSelectMovie: (movieId: number) => void;
  onNavigate: (path: string) => void;
  onReplaceUrl?: (path: string) => void;
}

const DECADES = [
  { label: 'All Eras', value: '' },
  { label: '2020s', value: '2020' },
  { label: '2010s', value: '2010' },
  { label: '2000s', value: '2000' },
  { label: '1990s', value: '1990' },
  { label: '1980s', value: '1980' },
  { label: '1970s', value: '1970' },
  { label: '1960s', value: '1960' },
  { label: '1950s', value: '1950' },
  { label: '1940s', value: '1940' },
  { label: '1920s–1930s', value: '1920' },
];

export function HomePage({
  initialDirector = '',
  onSelectMovie,
  onNavigate,
  onReplaceUrl,
}: HomePageProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedDirector, setSelectedDirector] =
    useState<string>(initialDirector);
  const [selectedGenre, setSelectedGenre] = useState<string>('');
  const [selectedDecade, setSelectedDecade] = useState<string>('');
  const [selectedSort, setSelectedSort] = useState<string>('popularity');
  const [page, setPage] = useState(1);

  const [movies, setMovies] = useState<Movie[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [directors, setDirectors] = useState<DirectorSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedDirector(initialDirector);
    setPage(1);
  }, [initialDirector]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    api
      .listMovies({
        q: debouncedSearch || undefined,
        director: selectedDirector || null,
        genre: selectedGenre ? Number(selectedGenre) : null,
        decade: selectedDecade ? Number(selectedDecade) : null,
        sort: selectedSort,
        page,
      })
      .then((data) => {
        if (cancelled) return;
        setMovies(data.movies);
        setGenres(data.genres);
        setDirectors(data.directors);
        setTotal(data.total);
        setTotalPages(data.totalPages);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to retrieve the archive catalogue.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    debouncedSearch,
    selectedDirector,
    selectedGenre,
    selectedDecade,
    selectedSort,
    page,
  ]);

  const syncDirectorInUrl = (director: string) => {
    const params = new URLSearchParams(window.location.search);
    if (director) {
      params.set('director', director);
    } else {
      params.delete('director');
    }
    const queryStr = params.toString();
    const nextUrl = queryStr ? `/?${queryStr}` : '/';
    if (onReplaceUrl) {
      onReplaceUrl(nextUrl);
    } else {
      window.history.replaceState({}, '', nextUrl);
    }
  };

  const handleDirectorChange = (nextDirector: string) => {
    setSelectedDirector(nextDirector);
    setPage(1);
    syncDirectorInUrl(nextDirector);
  };

  const totalArchiveCount = useMemo(
    () => directors.reduce((sum, item) => sum + item.count, 0) || 216,
    [directors]
  );

  const hasActiveFilters = Boolean(
    debouncedSearch ||
      selectedDirector ||
      selectedGenre ||
      selectedDecade ||
      selectedSort !== 'popularity'
  );

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedDirector('');
    setSelectedGenre('');
    setSelectedDecade('');
    setSelectedSort('popularity');
    setPage(1);
    syncDirectorInUrl('');
  };

  return (
    <div>
      <section className="relative overflow-hidden border-b border-[#DDD7CC] dark:border-[#2B518A]">
        <div className="relative mx-auto max-w-7xl px-6 py-14 lg:px-10 lg:py-20">
          <div className="grid items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-between lg:col-span-6">
              <div>
                <p className="text-xs font-medium tracking-[0.18em] text-[#8C6834] dark:text-[#E6C690]">
                  Archival Cinema Ledger · 216 Curated Works
                </p>
                <h1 className="mt-4 font-editorial text-4xl font-medium leading-[1.08] tracking-tight text-balance text-[#161514] sm:text-5xl lg:text-[3.5rem] dark:text-[#F3F1EC]">
                  Cinema weighed with deliberation and order.
                </h1>
                <p className="mt-6 max-w-xl font-editorial text-xl italic leading-relaxed text-[#5E5A53] dark:text-[#BFD2EA]">
                  &ldquo;He remembers those vanished years. As though looking
                  through a dusty window pane, the past is something he could
                  see, but not touch.&rdquo;
                  <span className="mt-2 block font-sans text-xs not-italic tracking-[0.14em] text-[#8C6834] dark:text-[#E6C690]">
                    — In the Mood for Love (2000)
                  </span>
                </p>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-6">
                <a
                  href="/recommendations"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/recommendations');
                  }}
                  className="inline-flex items-center gap-3 bg-[#161514] px-6 py-3.5 text-sm font-medium text-[#F7F4EE] transition-colors hover:bg-[#2C2A28] whitespace-nowrap dark:bg-[#F3F1EC] dark:text-[#102B54] dark:hover:bg-[#DDD7CC]"
                >
                  <span>Explore Recommendations</span>
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </a>
                <a
                  href="#catalogue"
                  className="text-sm font-medium text-[#5E5A53] underline-offset-8 transition-colors hover:text-[#161514] hover:underline dark:text-[#BFD2EA] dark:hover:text-[#F3F1EC]"
                >
                  Browse the Archive
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <figure className="h-full overflow-hidden border border-[#DDD7CC] bg-[#17386A] dark:border-[#2B518A]">
                <div className="relative h-64 w-full overflow-hidden sm:h-80 lg:h-full lg:min-h-[360px]">
                  <img
                    src={resolveAssetUrl(HERO_IMAGE_PATH)}
                    alt="Architectural travertine screening colonnade bathed in golden afternoon light"
                    referrerPolicy="no-referrer"
                    className="h-full w-full scale-[1.06] object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent"
                  />
                  <figcaption className="absolute bottom-4 left-5 right-5 flex items-baseline justify-between gap-4 text-xs text-[#F3F1EC]/90">
                    <span className="font-editorial italic text-sm">
                      Plate I — The Architecture of Light &amp; Celluloid
                    </span>
                    <span className="shrink-0 whitespace-nowrap font-mono-tabular text-[11px] tracking-wider text-[#E6C690]">
                      1922 — 2024
                    </span>
                  </figcaption>
                </div>
              </figure>
            </div>
          </div>
        </div>
      </section>

      <section
        id="catalogue"
        aria-labelledby="catalogue-heading"
        className="mx-auto max-w-7xl scroll-mt-16 px-6 pt-14 lg:px-10"
      >
        <div className="flex flex-col gap-6 border-b border-[#DDD7CC] pb-8 dark:border-[#2B518A]">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="catalogue-heading"
                className="font-editorial text-3xl font-medium text-[#161514] dark:text-[#F3F1EC]"
              >
                The Permanent Catalogue
              </h2>
              <p className="mt-1 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
                Search by title, director, or synopsis, and refine by auteur,
                discipline, or era.
              </p>
            </div>
            <p
              className="font-mono-tabular text-xs text-[#5E5A53] dark:text-[#BFD2EA]"
              aria-live="polite"
            >
              {loading
                ? 'Indexing archive…'
                : `${total} ${total === 1 ? 'film' : 'films'} catalogued`}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative sm:col-span-2 lg:col-span-3">
              <label htmlFor="archive-search" className="sr-only">
                Search films by title, director, or synopsis
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5E5A53] dark:text-[#BFD2EA]"
              />
              <input
                id="archive-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title, director, or motif…"
                className="w-full border border-[#DDD7CC] bg-[#EFECE5] py-2.5 pr-4 pl-10 text-sm text-[#161514] placeholder:text-[#5E5A53]/75 focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:placeholder:text-[#BFD2EA]/75 dark:focus:border-[#E6C690]"
              />
            </div>

            <div className="lg:col-span-3">
              <DirectorCombobox
                directors={directors}
                value={selectedDirector}
                totalArchiveCount={totalArchiveCount}
                onChange={handleDirectorChange}
              />
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="archive-genre" className="sr-only">
                Filter by genre
              </label>
              <select
                id="archive-genre"
                value={selectedGenre}
                onChange={(e) => {
                  setSelectedGenre(e.target.value);
                  setPage(1);
                }}
                className="w-full border border-[#DDD7CC] bg-[#EFECE5] px-3.5 py-2.5 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:focus:border-[#E6C690]"
              >
                <option value="">All Genres</option>
                {genres.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="archive-decade" className="sr-only">
                Filter by decade
              </label>
              <select
                id="archive-decade"
                value={selectedDecade}
                onChange={(e) => {
                  setSelectedDecade(e.target.value);
                  setPage(1);
                }}
                className="w-full border border-[#DDD7CC] bg-[#EFECE5] px-3.5 py-2.5 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:focus:border-[#E6C690]"
              >
                {DECADES.map((d) => (
                  <option key={d.label} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="archive-sort" className="sr-only">
                Sort films
              </label>
              <select
                id="archive-sort"
                value={selectedSort}
                onChange={(e) => {
                  setSelectedSort(e.target.value);
                  setPage(1);
                }}
                className="w-full border border-[#DDD7CC] bg-[#EFECE5] px-3.5 py-2.5 text-sm text-[#161514] focus:border-[#8C6834] focus:outline-none dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC] dark:focus:border-[#E6C690]"
              >
                <option value="popularity">Curated Order</option>
                <option value="rating">Highest Rated</option>
                <option value="newest">Newest First</option>
                <option value="oldest">Earliest First</option>
                <option value="title">Alphabetical</option>
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5" />
                <span>
                  {selectedDirector
                    ? `Filmography: ${selectedDirector}`
                    : 'Active refinement applied'}
                </span>
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 underline-offset-4 hover:text-[#161514] hover:underline dark:hover:text-[#F3F1EC]"
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Reset filters</span>
              </button>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-10 border border-[#A63A32]/40 bg-[#A63A32]/10 p-6 text-sm text-[#161514] dark:text-[#F3F1EC]"
          >
            <p className="font-medium">Unable to load catalogue</p>
            <p className="mt-1 text-[#5E5A53] dark:text-[#BFD2EA]">{error}</p>
          </div>
        )}

        {loading && !error && (
          <div
            aria-label="Loading film catalogue"
            className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
          >
            {Array.from({ length: 12 }).map((_, idx) => (
              <div key={idx} className="animate-pulse">
                <div className="aspect-[2/3] w-full bg-[#EFECE5] dark:bg-[#17386A]" />
                <div className="mt-3 h-4 w-3/4 bg-[#EFECE5] dark:bg-[#17386A]" />
                <div className="mt-2 h-3 w-1/2 bg-[#EFECE5] dark:bg-[#17386A]" />
              </div>
            ))}
          </div>
        )}

        {!loading && !error && movies.length === 0 && (
          <div className="mt-16 border border-[#DDD7CC] bg-[#EFECE5] px-8 py-14 text-center dark:border-[#2B518A] dark:bg-[#17386A]">
            <h3 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
              No works match these criteria.
            </h3>
            <p className="mt-2 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
              Broaden your search terms or clear active director, genre, and
              decade constraints to restore the full 216-film archive.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-6 bg-[#161514] px-5 py-2.5 text-xs font-medium text-[#F7F4EE] hover:bg-[#2C2A28] dark:bg-[#F3F1EC] dark:text-[#102B54]"
            >
              Restore Full Archive
            </button>
          </div>
        )}

        {!loading && !error && movies.length > 0 && (
          <>
            <div
              data-testid="movie-grid"
              className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
            >
              {movies.map((movie) => (
                <MovieCard
                  key={movie.id}
                  movie={movie}
                  onSelect={onSelectMovie}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Catalogue pagination"
                className="mt-14 flex items-center justify-between border-t border-[#DDD7CC] pt-8 dark:border-[#2B518A]"
              >
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 380, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 border border-[#DDD7CC] px-4 py-2 text-xs font-medium text-[#161514] transition-colors hover:border-[#8C6834] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2B518A] dark:text-[#F3F1EC] dark:hover:border-[#E6C690]"
                >
                  <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                  <span>Previous</span>
                </button>

                <span className="font-mono-tabular text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                  Page {page} of {totalPages}
                </span>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 380, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 border border-[#DDD7CC] px-4 py-2 text-xs font-medium text-[#161514] transition-colors hover:border-[#8C6834] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2B518A] dark:text-[#F3F1EC] dark:hover:border-[#E6C690]"
                >
                  <span>Next</span>
                  <ChevronRight aria-hidden="true" className="h-4 w-4" />
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}
