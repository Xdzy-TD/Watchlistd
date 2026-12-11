import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import {
  COLD_START_MIN_RATINGS,
  filterByMatch,
  recommend,
} from '../lib/recommender';
import type { RecommendationsPayload, UserAccount } from '../types';
import { MovieCard } from '../components/MovieCard';

interface RecommendationsPageProps {
  user: UserAccount | null;
  onSelectMovie: (movieId: number) => void;
  onNavigate: (path: string) => void;
}

export function RecommendationsPage({
  user,
  onSelectMovie,
  onNavigate,
}: RecommendationsPageProps) {
  const [payload, setPayload] = useState<RecommendationsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [minMatch, setMinMatch] = useState(0);
  const [maxMatch, setMaxMatch] = useState(100);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    api
      .getRecommendations()
      .then((data) => {
        if (!cancelled) {
          setPayload(data);
          setMinMatch(0);
          setMaxMatch(100);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to assemble recommendation candidates.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.ratings_count]);

  const recommendation = useMemo(() => {
    if (!payload) return null;
    return recommend(payload.candidates, payload.ratedMovies, {
      limit: 48,
      globalMean: payload.globalMean,
    });
  }, [payload]);

  const displayedItems = useMemo(() => {
    if (!recommendation) return [];
    if (recommendation.coldStart || !recommendation.tree) {
      return recommendation.items;
    }
    if (minMatch === 0 && maxMatch === 100) {
      return recommendation.items;
    }
    return filterByMatch(recommendation.tree, minMatch, maxMatch).slice(0, 60);
  }, [recommendation, minMatch, maxMatch]);

  const topAffinities = useMemo(() => {
    if (!recommendation || !payload) return [];
    const genreById = new Map(payload.genres.map((g) => [g.id, g.name]));
    return Array.from(recommendation.profile.entries())
      .map(([id, weight]) => ({
        id,
        name: genreById.get(id) ?? 'Unknown',
        weight,
      }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 6);
  }, [recommendation, payload]);

  const ratedCount = payload?.ratedMovies.length ?? 0;

  return (
    <div className="mx-auto max-w-7xl px-6 py-12 lg:px-10">
      <header className="border-b border-[#DDD7CC] pb-8 dark:border-[#2B518A]">
        <h1 className="font-editorial text-4xl font-medium text-balance text-[#161514] sm:text-5xl dark:text-[#F3F1EC]">
          Curated Recommendations
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#5E5A53] dark:text-[#BFD2EA]">
          Every unrated candidate is scored across personal genre affinity
          (60%), Bayesian archival quality (30%), and chronological recency
          (10%), shuffled, and indexed in a browser-side Binary Search Tree for
          instant ordered retrieval and range queries.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="mt-8 border border-[#A63A32]/40 bg-[#A63A32]/10 p-6 text-sm text-[#161514] dark:text-[#F3F1EC]"
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="mt-10 grid animate-pulse grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i}>
              <div className="aspect-[2/3] bg-[#EFECE5] dark:bg-[#17386A]" />
              <div className="mt-3 h-4 w-3/4 bg-[#EFECE5] dark:bg-[#17386A]" />
            </div>
          ))}
        </div>
      )}

      {!loading && !error && recommendation && (
        <>
          {recommendation.coldStart ? (
            <section className="mt-10 border border-[#DDD7CC] bg-[#EFECE5] p-8 dark:border-[#2B518A] dark:bg-[#17386A]">
              <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                <div className="max-w-2xl">
                  <p className="font-mono-tabular text-xs text-[#8C6834] dark:text-[#E6C690]">
                    {user
                      ? `Calibration progress: ${ratedCount} of ${COLD_START_MIN_RATINGS} films rated`
                      : 'Guest observation mode'}
                  </p>
                  <h2 className="mt-2 font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
                    {user
                      ? 'Rate three films to shape your personalised ranking.'
                      : 'Establish an account to unlock personalised ranking.'}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#5E5A53] dark:text-[#BFD2EA]">
                    With fewer than three recorded assessments, watchlistd
                    presents the most acclaimed works in the archive. Select any
                    title below to register your rating.
                  </p>
                </div>

                <div className="flex shrink-0 gap-3">
                  {user ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('/')}
                      className="bg-[#161514] px-5 py-3 text-xs font-medium text-[#F7F4EE] hover:bg-[#2C2A28] dark:bg-[#F3F1EC] dark:text-[#102B54]"
                    >
                      Rate Films in Catalogue
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onNavigate('/register')}
                        className="bg-[#161514] px-5 py-3 text-xs font-medium text-[#F7F4EE] hover:bg-[#2C2A28] dark:bg-[#F3F1EC] dark:text-[#102B54]"
                      >
                        Create Account
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate('/login')}
                        className="border border-[#DDD7CC] px-5 py-3 text-xs font-medium text-[#161514] hover:border-[#8C6834] dark:border-[#2B518A] dark:text-[#F3F1EC]"
                      >
                        Sign In
                      </button>
                    </>
                  )}
                </div>
              </div>
            </section>
          ) : (
            <section
              aria-label="Taste profile and match range controls"
              className="mt-10 grid gap-8 border border-[#DDD7CC] bg-[#EFECE5] p-6 lg:grid-cols-12 lg:p-8 dark:border-[#2B518A] dark:bg-[#17386A]"
            >
              <div className="lg:col-span-6">
                <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
                  Genre Affinity Ledger
                </h2>
                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 text-sm">
                  {topAffinities.map((entry) => (
                    <div
                      key={entry.id}
                      className="border-b border-[#DDD7CC] pb-2 dark:border-[#2B518A]"
                    >
                      <dt className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                        {entry.name}
                      </dt>
                      <dd className="mt-0.5 font-mono-tabular text-sm font-medium text-[#161514] dark:text-[#F3F1EC]">
                        {entry.weight >= 0 ? '+' : ''}
                        {entry.weight.toFixed(2)}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#5E5A53] font-mono-tabular dark:text-[#BFD2EA]">
                  <span>BST nodes: {recommendation.treeSize}</span>
                  <span>Tree height: {recommendation.treeHeight}</span>
                  <span>Rated films: {ratedCount}</span>
                </div>
              </div>

              <div className="flex flex-col justify-between border-t border-[#DDD7CC] pt-6 lg:col-span-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8 dark:border-[#2B518A]">
                <div>
                  <div className="flex items-baseline justify-between gap-4">
                    <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
                      Match Range Filter
                    </h2>
                    <span className="font-mono-tabular text-xs font-medium text-[#8C6834] dark:text-[#E6C690]">
                      {minMatch}% — {maxMatch}%
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                    Queries the Binary Search Tree directly via bounded key
                    traversal.
                  </p>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="min-match-slider"
                        className="flex justify-between text-xs text-[#5E5A53] dark:text-[#BFD2EA]"
                      >
                        <span>Minimum match</span>
                        <span className="font-mono-tabular">{minMatch}%</span>
                      </label>
                      <input
                        id="min-match-slider"
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={minMatch}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          setMinMatch(Math.min(next, maxMatch));
                        }}
                        className="archival-slider mt-2 w-full"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="max-match-slider"
                        className="flex justify-between text-xs text-[#5E5A53] dark:text-[#BFD2EA]"
                      >
                        <span>Maximum match</span>
                        <span className="font-mono-tabular">{maxMatch}%</span>
                      </label>
                      <input
                        id="max-match-slider"
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={maxMatch}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          setMaxMatch(Math.max(next, minMatch));
                        }}
                        className="archival-slider mt-2 w-full"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                  <span className="font-mono-tabular" aria-live="polite">
                    {displayedItems.length}{' '}
                    {displayedItems.length === 1 ? 'work' : 'works'} within
                    bounds
                  </span>
                  {(minMatch > 0 || maxMatch < 100) && (
                    <button
                      type="button"
                      onClick={() => {
                        setMinMatch(0);
                        setMaxMatch(100);
                      }}
                      className="underline-offset-4 hover:text-[#161514] hover:underline dark:hover:text-[#F3F1EC]"
                    >
                      Reset range
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}

          {displayedItems.length === 0 ? (
            <div className="mt-12 border border-[#DDD7CC] bg-[#EFECE5] px-8 py-14 text-center dark:border-[#2B518A] dark:bg-[#17386A]">
              <h3 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
                No unrated works fall inside {minMatch}% — {maxMatch}%.
              </h3>
              <p className="mt-2 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
                Widen the match percentage bounds to inspect adjacent nodes in
                your tree.
              </p>
              <button
                type="button"
                onClick={() => {
                  setMinMatch(0);
                  setMaxMatch(100);
                }}
                className="mt-6 bg-[#161514] px-5 py-2.5 text-xs font-medium text-[#F7F4EE] dark:bg-[#F3F1EC] dark:text-[#102B54]"
              >
                Show Full Range
              </button>
            </div>
          ) : (
            <div
              data-testid="recommendations-grid"
              className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
            >
              {displayedItems.map((scored) => (
                <MovieCard
                  key={scored.movie.id}
                  movie={scored.movie}
                  onSelect={onSelectMovie}
                  matchPercent={
                    recommendation.coldStart ? undefined : scored.matchPercent
                  }
                  subtitleNote={
                    recommendation.coldStart
                      ? 'Popular archival entry'
                      : `Affinity ${Math.round(scored.affinity * 100)}% · Quality ${Math.round(scored.quality * 100)}%`
                  }
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
