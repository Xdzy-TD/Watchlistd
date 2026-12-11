import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { ChatPageContext, MovieDetail, UserAccount } from '../types';
import { FilmPoster } from '../components/FilmPoster';
import { MovieCard } from '../components/MovieCard';
import { StarRating } from '../components/StarRating';
import { buildDirectorCataloguePath } from '../utils/directorFilter';

interface MovieDetailPageProps {
  movieId: number;
  user: UserAccount | null;
  onNavigate: (path: string) => void;
  onSelectMovie: (movieId: number) => void;
  onRatingsCountChange: (count: number) => void;
  onMovieContextChange?: (context: ChatPageContext | null) => void;
}

export function MovieDetailPage({
  movieId,
  user,
  onNavigate,
  onSelectMovie,
  onRatingsCountChange,
  onMovieContextChange,
}: MovieDetailPageProps) {
  const [movie, setMovie] = useState<MovieDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setFeedback(null);

    api
      .getMovie(movieId)
      .then((data) => {
        if (!cancelled) {
          setMovie(data);
          onMovieContextChange?.({
            movieTitle: data.title,
            director: data.director,
            releaseYear: data.release_year,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to retrieve this work from the archive.'
          );
          onMovieContextChange?.(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      onMovieContextChange?.(null);
    };
  }, [movieId, onMovieContextChange]);

  useEffect(() => {
    if (!movie) return;
    const scriptId = 'watchlistd-movie-jsonld';
    const existing = document.getElementById(scriptId);
    if (existing) existing.remove();

    const script = document.createElement('script');
    script.id = scriptId;
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Movie',
      name: movie.title,
      datePublished: String(movie.release_year),
      director: { '@type': 'Person', name: movie.director },
      genre: movie.genres.map((g) => g.name),
      description: movie.overview,
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: movie.vote_avg,
        ratingCount: movie.vote_count,
        bestRating: 10,
        worstRating: 0,
      },
    });
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [movie]);

  const handleRate = async (rating: number) => {
    if (!movie) return;
    if (!user) {
      onNavigate('/login');
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await api.rateMovie(movie.id, rating);
      setMovie((prev) => (prev ? { ...prev, user_rating: res.rating } : prev));
      onRatingsCountChange(res.ratingsCount);
      setFeedback(`Recorded ${rating} of 5 stars in your personal ledger.`);
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Unable to save your rating.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveRating = async () => {
    if (!movie || !user) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await api.deleteRating(movie.id);
      setMovie((prev) => (prev ? { ...prev, user_rating: null } : prev));
      onRatingsCountChange(res.ratingsCount);
      setFeedback('Rating withdrawn from your ledger.');
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : 'Unable to remove your rating.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-16 lg:px-10">
        <div className="grid gap-12 md:grid-cols-12 animate-pulse">
          <div className="md:col-span-5 aspect-[2/3] bg-[#EFECE5] dark:bg-[#17386A]" />
          <div className="md:col-span-7 space-y-4">
            <div className="h-10 w-2/3 bg-[#EFECE5] dark:bg-[#17386A]" />
            <div className="h-4 w-1/2 bg-[#EFECE5] dark:bg-[#17386A]" />
            <div className="h-28 w-full bg-[#EFECE5] dark:bg-[#17386A]" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !movie) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20 text-center">
        <h1 className="font-editorial text-3xl text-[#161514] dark:text-[#F3F1EC]">
          Archive record unavailable.
        </h1>
        <p className="mt-3 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
          {error || 'The requested film could not be located.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="mt-8 bg-[#161514] px-6 py-3 text-xs font-medium text-[#F7F4EE] dark:bg-[#F3F1EC] dark:text-[#102B54]"
        >
          Return to Catalogue
        </button>
      </div>
    );
  }

  return (
    <article className="mx-auto max-w-6xl px-6 py-12 lg:px-10">
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#5E5A53] transition-colors hover:text-[#161514] dark:text-[#BFD2EA] dark:hover:text-[#F3F1EC]"
      >
        <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
        <span>Back to Catalogue</span>
      </button>

      <div className="mt-8 grid gap-12 md:grid-cols-12">
        <div className="md:col-span-5">
          <figure className="border border-[#DDD7CC] bg-[#EFECE5] dark:border-[#2B518A] dark:bg-[#17386A]">
            <FilmPoster movie={movie} size="detail" />
          </figure>
          <p className="mt-3 font-editorial italic text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
            Fig. {String(movie.id).padStart(3, '0')} — {movie.visual_note}
          </p>
        </div>

        <div className="md:col-span-7">
          <p className="font-mono-tabular text-xs tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
            ACCESSION NO. {String(movie.id).padStart(3, '0')} ·{' '}
            {movie.release_year}
          </p>

          <h1
            className="mt-3 font-editorial text-4xl font-medium leading-tight text-[#161514] sm:text-5xl dark:text-[#F3F1EC]"
            style={{ textWrap: 'balance' }}
          >
            {movie.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
            <span>{movie.genres.map((g) => g.name).join(' · ')}</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono-tabular">{movie.runtime_min} min</span>
            <span aria-hidden="true">/</span>
            <span>{movie.country}</span>
          </div>

          <p className="mt-8 max-w-2xl text-base leading-relaxed text-[#161514]/90 first-letter:float-left first-letter:mr-3 first-letter:font-editorial first-letter:text-5xl first-letter:leading-none first-letter:font-medium dark:text-[#F3F1EC]/90">
            {movie.overview}
          </p>

          <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-5 border-y border-[#DDD7CC] py-6 text-sm sm:grid-cols-3 dark:border-[#2B518A]">
            <div>
              <dt className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                Director
              </dt>
              <dd className="mt-1 font-medium text-[#161514] dark:text-[#F3F1EC]">
                <a
                  href={buildDirectorCataloguePath(movie.director)}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(buildDirectorCataloguePath(movie.director));
                  }}
                  aria-label={`Browse all films directed by ${movie.director}`}
                  className="inline-flex items-center underline decoration-[#8C6834]/60 underline-offset-4 transition-colors hover:text-[#8C6834] hover:decoration-[#8C6834] dark:decoration-[#E6C690]/60 dark:hover:text-[#E6C690] dark:hover:decoration-[#E6C690]"
                >
                  {movie.director}
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                Archive Consensus
              </dt>
              <dd className="mt-1 font-mono-tabular font-medium text-[#161514] dark:text-[#F3F1EC]">
                {movie.vote_avg.toFixed(1)} / 10{' '}
                <span className="text-xs font-normal text-[#5E5A53] dark:text-[#BFD2EA]">
                  ({movie.vote_count.toLocaleString()})
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
                Member Ledger
              </dt>
              <dd className="mt-1 font-mono-tabular font-medium text-[#161514] dark:text-[#F3F1EC]">
                {movie.community_avg !== null
                  ? `${movie.community_avg.toFixed(1)} / 5 (${movie.community_count})`
                  : 'Awaiting entries'}
              </dd>
            </div>
          </dl>

          <section
            aria-labelledby="rating-section-heading"
            className="mt-8 bg-[#EFECE5] p-6 border border-[#DDD7CC] dark:bg-[#17386A] dark:border-[#2B518A]"
          >
            <h2
              id="rating-section-heading"
              className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]"
            >
              Your Assessment
            </h2>
            {user ? (
              <div className="mt-4">
                <StarRating
                  movieId={movie.id}
                  movieTitle={movie.title}
                  value={movie.user_rating ?? null}
                  disabled={saving}
                  onChange={handleRate}
                  onRemove={handleRemoveRating}
                />
                {feedback && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="mt-3 text-xs text-[#8C6834] dark:text-[#E6C690]"
                  >
                    {feedback}
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-3">
                <p className="text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
                  Sign in or establish an account to record your star rating and
                  calibrate your Binary Search Tree recommendations.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('/login')}
                    className="bg-[#161514] px-5 py-2.5 text-xs font-medium text-[#F7F4EE] hover:bg-[#2C2A28] dark:bg-[#F3F1EC] dark:text-[#102B54]"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/register')}
                    className="border border-[#DDD7CC] px-5 py-2.5 text-xs font-medium text-[#161514] hover:border-[#8C6834] dark:border-[#2B518A] dark:text-[#F3F1EC] dark:hover:border-[#E6C690]"
                  >
                    Create Account
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {movie.related.length > 0 && (
        <section
          aria-labelledby="related-heading"
          className="mt-20 border-t border-[#DDD7CC] pt-12 dark:border-[#2B518A]"
        >
          <h2
            id="related-heading"
            className="font-editorial text-3xl font-medium text-[#161514] dark:text-[#F3F1EC]"
          >
            Corresponding Works in the Archive
          </h2>
          <div
            className="mt-8 grid gap-x-6 gap-y-10"
            style={{
              gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
            }}
          >
            {movie.related.map((rel) => (
              <MovieCard
                key={rel.id}
                movie={rel}
                onSelect={onSelectMovie}
              />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
