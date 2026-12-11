import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import type { UserAccount, UserRatingRecord } from '../types';
import { FilmPoster } from '../components/FilmPoster';
import { StarRating } from '../components/StarRating';

interface MyRatingsPageProps {
  user: UserAccount | null;
  onNavigate: (path: string) => void;
  onSelectMovie: (movieId: number) => void;
  onRatingsCountChange: (count: number) => void;
}

export function MyRatingsPage({
  user,
  onNavigate,
  onSelectMovie,
  onRatingsCountChange,
}: MyRatingsPageProps) {
  const [ratings, setRatings] = useState<UserRatingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'recent' | 'highest' | 'lowest'>('recent');
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    api
      .getMyRatings()
      .then((res) => {
        if (!cancelled) setRatings(res.ratings);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Unable to load your ratings.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const sortedRatings = useMemo(() => {
    const copy = [...ratings];
    if (sortBy === 'highest') {
      copy.sort((a, b) => b.rating - a.rating || a.movie.title.localeCompare(b.movie.title));
    } else if (sortBy === 'lowest') {
      copy.sort((a, b) => a.rating - b.rating || a.movie.title.localeCompare(b.movie.title));
    }
    return copy;
  }, [ratings, sortBy]);

  const handleUpdate = async (movieId: number, rating: number) => {
    setBusyId(movieId);
    try {
      const res = await api.rateMovie(movieId, rating);
      setRatings((prev) =>
        prev.map((item) =>
          item.movie_id === movieId
            ? { ...item, rating, rated_at: new Date().toISOString() }
            : item
        )
      );
      onRatingsCountChange(res.ratingsCount);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update rating.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (movieId: number) => {
    setBusyId(movieId);
    try {
      const res = await api.deleteRating(movieId);
      setRatings((prev) => prev.filter((item) => item.movie_id !== movieId));
      onRatingsCountChange(res.ratingsCount);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to remove rating.'
      );
    } finally {
      setBusyId(null);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20">
        <p className="font-mono-tabular text-xs tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
          Personal Ledger
        </p>
        <h1 className="mt-3 font-editorial text-4xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          My Ratings
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[#5E5A53] dark:text-[#BFD2EA]">
          Sign in to review, revise, or withdraw your recorded cinema
          assessments. Your ledger directly shapes your personal recommendation
          index.
        </p>
        <div className="mt-8 flex gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="bg-[#161514] px-6 py-3 text-xs font-medium text-[#F7F4EE] dark:bg-[#F3F1EC] dark:text-[#102B54]"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/register')}
            className="border border-[#DDD7CC] px-6 py-3 text-xs font-medium text-[#161514] dark:border-[#2B518A] dark:text-[#F3F1EC]"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 lg:px-10">
      <header className="flex flex-col gap-4 border-b border-[#DDD7CC] pb-8 sm:flex-row sm:items-end sm:justify-between dark:border-[#2B518A]">
        <div>
          <p className="font-mono-tabular text-xs tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
            Personal Ledger · {ratings.length}{' '}
            {ratings.length === 1 ? 'Entry' : 'Entries'}
          </p>
          <h1 className="mt-2 font-editorial text-4xl font-medium text-[#161514] dark:text-[#F3F1EC]">
            My Ratings
          </h1>
        </div>

        {ratings.length > 1 && (
          <div>
            <label htmlFor="ratings-sort" className="sr-only">
              Sort your ratings
            </label>
            <select
              id="ratings-sort"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'recent' | 'highest' | 'lowest')
              }
              className="border border-[#DDD7CC] bg-[#EFECE5] px-4 py-2 text-xs text-[#161514] dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]"
            >
              <option value="recent">Most Recently Rated</option>
              <option value="highest">Highest Score First</option>
              <option value="lowest">Lowest Score First</option>
            </select>
          </div>
        )}
      </header>

      {error && (
        <div
          role="alert"
          className="mt-8 border border-[#A63A32]/40 bg-[#A63A32]/10 p-5 text-sm text-[#161514] dark:text-[#F3F1EC]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-10 space-y-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 bg-[#EFECE5] dark:bg-[#17386A]" />
          ))}
        </div>
      ) : sortedRatings.length === 0 ? (
        <div className="mt-12 border border-[#DDD7CC] bg-[#EFECE5] px-8 py-14 text-center dark:border-[#2B518A] dark:bg-[#17386A]">
          <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
            Your ledger holds no entries yet.
          </h2>
          <p className="mt-2 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
            Assess at least three films from the permanent catalogue to activate
            personalised Binary Search Tree recommendations.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="mt-6 bg-[#161514] px-6 py-3 text-xs font-medium text-[#F7F4EE] dark:bg-[#F3F1EC] dark:text-[#102B54]"
          >
            Browse Catalogue
          </button>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-[#DDD7CC] border-b border-[#DDD7CC] dark:divide-[#2B518A] dark:border-[#2B518A]">
          {sortedRatings.map((item) => (
            <li
              key={item.movie_id}
              className="flex flex-col gap-6 py-6 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-5">
                <a
                  href={`/movie/${item.movie.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectMovie(item.movie.id);
                  }}
                  className="w-16 shrink-0 border border-[#DDD7CC] dark:border-[#2B518A]"
                >
                  <FilmPoster movie={item.movie} size="card" />
                </a>
                <div>
                  <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
                    <a
                      href={`/movie/${item.movie.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onSelectMovie(item.movie.id);
                      }}
                      className="hover:text-[#8C6834] dark:hover:text-[#E6C690]"
                    >
                      {item.movie.title}
                    </a>
                  </h2>
                  <p className="mt-1 text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                    <span className="font-mono-tabular">
                      {item.movie.release_year}
                    </span>{' '}
                    · {item.movie.director} ·{' '}
                    {item.movie.genres.map((g) => g.name).join(', ')}
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                <StarRating
                  movieId={item.movie_id}
                  movieTitle={item.movie.title}
                  value={item.rating}
                  disabled={busyId === item.movie_id}
                  onChange={(r) => handleUpdate(item.movie_id, r)}
                  onRemove={() => handleRemove(item.movie_id)}
                  compact
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
